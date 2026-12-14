// The admin API behind website/admin.html (a Cloudflare Pages Function; GitHub Pages has no functions).
// Admin rights stay here on the server: the browser only sends the signed-in user's Firebase ID token,
// and every route checks the caller's role before it runs. Every change is written to the audit log.
// Set these in Cloudflare Pages → keykeep → Settings → Variables and secrets (as secrets):
//   FIREBASE_SERVICE_ACCOUNT  the JSON key of a Firebase service account (Firebase console → Project settings → Service accounts)
//   FIREBASE_API_KEY          the web API key (same as in src/data/firebase.config.json)
//   ADMIN_EMAILS              comma-separated owner emails: always owners, can't be removed from the console
// Firestore (written only here, closed to clients by firebase/firestore.rules):
//   admins/{email}  { role, addedBy, addedAt }   more admins, added by an owner in the console
//   auditLog/{id}   { at, actor, action, target, detail, ip }
//   moderation/{uid} { note, reason, suspendedUntil, by, at }  private admin note and why an account is disabled
//   public/announcement { text, url, id }        readable by everyone (app and website)
const REPO = "Automata-Devs/keykeep-authenticator";
const ROLES = { viewer: 0, support: 1, admin: 2, owner: 3 };
// The lowest role allowed to do each action.
const CAN = {
  read: "viewer",
  "users.disable": "support", "users.revoke": "support", "users.note": "support", "users.email": "support", "messages.delete": "support",
  "users.delete": "admin", "announcement.write": "admin",
  "admins.manage": "owner"
};
const allowed = (role, action) => role in ROLES && ROLES[role] >= ROLES[CAN[action]];

const json = (data, status = 200) => new Response(JSON.stringify(data), { status, headers: { "content-type": "application/json", "cache-control": "no-store" } });
const ID = /^[\w-]{1,128}$/; // Firebase uids and Firestore auto-ids
const EMAIL = /^[^@\s/]{1,64}@[^@\s/]{1,190}\.[^@\s/]{2,}$/;
const b64url = bytes => btoa(String.fromCharCode(...bytes)).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
const value = v => v && (v.stringValue ?? v.integerValue ?? v.doubleValue ?? v.timestampValue ?? v.booleanValue ?? null);
const fields = doc => Object.fromEntries(Object.entries(doc.fields || {}).map(([k, v]) => [k, value(v)]));
const strings = obj => ({ fields: Object.fromEntries(Object.entries(obj).map(([k, v]) => [k, { stringValue: String(v ?? "") }])) });
class HttpError extends Error { constructor(status, message) { super(message); this.status = status; } }
const lower = s => String(s || "").trim().toLowerCase();

/** The signed-in Firebase user. Google checks the ID token (signature, expiry, disabled accounts). */
async function signedInUser(request, env) {
  const idToken = request.headers.get("authorization")?.replace(/^Bearer /, "");
  if (!idToken) return null;
  const res = await fetch(`https://identitytoolkit.googleapis.com/v1/accounts:lookup?key=${env.FIREBASE_API_KEY}`, {
    method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ idToken })
  });
  const user = res.ok && (await res.json()).users?.[0];
  return user?.email && user.emailVerified && !user.disabled ? user : null;
}

/** A Google OAuth access token for the service account (signed JWT, no SDK needed). */
/** A JWT signed with the service account's private key. */
async function signJwt(sa, claims) {
  const now = Math.floor(Date.now() / 1000);
  const enc = o => b64url(new TextEncoder().encode(JSON.stringify(o)));
  const unsigned = `${enc({ alg: "RS256", typ: "JWT" })}.${enc({ iss: sa.client_email, iat: now, exp: now + 3600, ...claims })}`;
  const der = Uint8Array.from(atob(sa.private_key.replace(/-----[^-]+-----|\s/g, "")), c => c.charCodeAt(0));
  const key = await crypto.subtle.importKey("pkcs8", der, { name: "RSASSA-PKCS1-v1_5", hash: "SHA-256" }, false, ["sign"]);
  const sig = new Uint8Array(await crypto.subtle.sign("RSASSA-PKCS1-v1_5", key, new TextEncoder().encode(unsigned)));
  return `${unsigned}.${b64url(sig)}`;
}

/** A Google OAuth access token for the service account (signed JWT, no SDK needed). */
async function accessToken(sa) {
  const assertion = await signJwt(sa, { scope: "https://www.googleapis.com/auth/cloud-platform", aud: "https://oauth2.googleapis.com/token" });
  const res = await fetch("https://oauth2.googleapis.com/token", {
    method: "POST", headers: { "content-type": "application/x-www-form-urlencoded" },
    body: `grant_type=${encodeURIComponent("urn:ietf:params:oauth:grant-type:jwt-bearer")}&assertion=${assertion}`
  });
  if (!res.ok) throw new Error(`Service account sign-in failed (${res.status}).`);
  return (await res.json()).access_token;
}

export async function onRequest({ request, env, params }) {
  try {
    if (!env.FIREBASE_SERVICE_ACCOUNT || !env.FIREBASE_API_KEY) return json({ error: "The admin API isn't set up on this server." }, 503);
    const user = await signedInUser(request, env);
    if (!user) return json({ error: "This account isn't an admin." }, 403);

    const sa = JSON.parse(env.FIREBASE_SERVICE_ACCOUNT);
    const token = await accessToken(sa);
    const call = async (url, method = "GET", body) => {
      const res = await fetch(url, { method, headers: { authorization: `Bearer ${token}`, "content-type": "application/json" }, body: body && JSON.stringify(body) });
      const data = await res.json().catch(() => ({}));
      if (res.status === 404 && method !== "POST") return null;
      if (!res.ok) throw new Error(data.error?.message || `HTTP ${res.status}`);
      return data;
    };
    const auth = `https://identitytoolkit.googleapis.com/v1/projects/${sa.project_id}`;
    const store = `https://firestore.googleapis.com/v1/projects/${sa.project_id}/databases/(default)/documents`;
    const owners = (env.ADMIN_EMAILS || "").split(",").map(lower).filter(Boolean);
    const email = lower(user.email);
    const ip = request.headers.get("cf-connecting-ip") || "";
    const audit = (action, target = "", detail = "", actor = email) =>
      call(`${store}/auditLog`, "POST", { fields: { ...strings({ actor, action, target, detail, ip }).fields, at: { timestampValue: new Date().toISOString() } } });

    const roleOf = async address => owners.includes(address) ? "owner" : fields(await call(`${store}/admins/${encodeURIComponent(address)}`) || {}).role || null;
    const role = await roleOf(email);
    if (!role) {
      // shortcut: any verified Keykeep account can add one log line per request here; add rate limiting if that gets abused
      await audit("access.denied", email, `${request.method} ${new URL(request.url).pathname}`);
      return json({ error: "This account isn't an admin." }, 403);
    }
    const need = action => { if (!allowed(role, action)) throw new HttpError(403, `Your role (${role}) can't do this.`); };

    // Data used by several routes.
    const saveModeration = (uid, mod) => call(`${store}/moderation/${uid}`, "PATCH", strings({ note: mod.note, reason: mod.reason, suspendedUntil: mod.suspendedUntil, by: email, at: new Date().toISOString() }));
    /** Ends a suspension whose end date has passed. shortcut: runs when an admin opens Users or the account (Pages has no cron); add a scheduled Worker to lift suspensions on time without that. */
    const liftIfExpired = async (uid, mod, mail) => {
      if (!mod?.suspendedUntil || Date.parse(mod.suspendedUntil) > Date.now()) return mod;
      await call(`${auth}/accounts:update`, "POST", { localId: uid, disableUser: false });
      const lifted = { ...mod, reason: "", suspendedUntil: "" };
      await saveModeration(uid, lifted);
      await audit("user.unsuspend", uid, `${mail} · suspension ended`, "system");
      return lifted;
    };
    const reasonOf = () => {
      const reason = typeof body.reason === "string" ? body.reason.trim() : "";
      if (reason.length < 3 || reason.length > 500) throw new HttpError(400, "Give a reason (3 to 500 characters).");
      return reason;
    };
    const listUsers = async () => {
      // shortcut: first 1000 accounts and vaults only, add paging when there are more
      const [list, vaults, mods] = await Promise.all([
        call(`${auth}/accounts:batchGet?maxResults=1000`),
        call(`${store}/vaults?pageSize=1000&mask.fieldPaths=updatedAt`),
        call(`${store}/moderation?pageSize=1000`)
      ]);
      const moderation = new Map((mods?.documents || []).map(d => [d.name.split("/").pop(), fields(d)]));
      for (const u of list?.users || []) {
        const mod = moderation.get(u.localId);
        if (u.disabled && mod?.suspendedUntil && Date.parse(mod.suspendedUntil) <= Date.now()) { moderation.set(u.localId, await liftIfExpired(u.localId, mod, u.email || "")); u.disabled = false; }
      }
      const synced = new Map((vaults?.documents || []).map(d => [d.name.split("/").pop(), Number(value(d.fields?.updatedAt)) || Date.parse(d.updateTime)]));
      return (list?.users || []).map(u => ({
        uid: u.localId, email: u.email || "", verified: !!u.emailVerified, disabled: !!u.disabled,
        providers: (u.providerUserInfo || []).map(p => p.providerId),
        created: Number(u.createdAt) || null, lastSignIn: Number(u.lastLoginAt) || null,
        lastActive: Math.max(Number(u.lastLoginAt) || 0, Date.parse(u.lastRefreshAt) || 0) || null,
        signedOutBefore: Number(u.validSince) * 1000 || null,
        vault: synced.has(u.localId), vaultUpdated: synced.get(u.localId) || null,
        suspendedUntil: moderation.get(u.localId)?.suspendedUntil || null, hasNote: !!moderation.get(u.localId)?.note
      }));
    };
    const listAudit = async () => {
      // shortcut: newest 500 entries only, add paging when the log is searched further back
      const list = await call(`${store}/auditLog?pageSize=500&orderBy=at%20desc`);
      return (list?.documents || []).map(d => ({ id: d.name.split("/").pop(), ...fields(d) }));
    };
    const listMessages = async () => {
      const list = await call(`${store}/messages?pageSize=200&orderBy=createdAt%20desc`);
      return (list?.documents || []).map(d => ({ id: d.name.split("/").pop(), ...fields(d) }));
    };
    const listAdmins = async () => {
      const list = await call(`${store}/admins?pageSize=200`);
      const added = (list?.documents || []).map(d => ({ email: decodeURIComponent(d.name.split("/").pop()), ...fields(d), fixed: false }));
      return [...owners.map(e => ({ email: e, role: "owner", fixed: true })), ...added.filter(a => !owners.includes(a.email))];
    };
    /** Actions on another admin's account need the owner role, and nobody acts on their own account here. */
    const guardTarget = async target => {
      if (lower(target.email) === email) throw new HttpError(400, "Use the account page for your own account.");
      if (target.email && await roleOf(lower(target.email))) need("admins.manage");
    };
    const getUser = async uid => {
      const u = (await call(`${auth}/accounts:lookup`, "POST", { localId: [uid] }))?.users?.[0];
      if (!u) throw new HttpError(404, "No such user.");
      return u;
    };

    const [section, id, action] = (params.path || []).map(decodeURIComponent);
    if (id && !(section === "admins" ? EMAIL.test(id) : ID.test(id))) return json({ error: "Bad id." }, 400);
    const route = `${request.method} ${section || ""}${id ? "/:id" : ""}${action ? "/" + action : ""}`;
    const body = ["PUT", "POST", "DELETE"].includes(request.method) ? await request.json().catch(() => ({})) : {};

    switch (route) {
      case "GET me":
        return json({ email, role, permissions: Object.keys(CAN).filter(a => allowed(role, a)) });

      case "GET overview": {
        need("read");
        const [users, log, messages] = await Promise.all([listUsers(), listAudit(), listMessages()]);
        const now = Date.now(), day = 864e5, within = (t, days) => t && t > now - days * day;
        const signups = Array.from({ length: 30 }, (_, i) => {
          const start = new Date(now - (29 - i) * day).setUTCHours(0, 0, 0, 0);
          return { day: new Date(start).toISOString().slice(0, 10), count: users.filter(u => u.created >= start && u.created < start + day).length };
        });
        return json({
          users: {
            total: users.length, verified: users.filter(u => u.verified).length, disabled: users.filter(u => u.disabled).length,
            google: users.filter(u => u.providers.includes("google.com")).length, password: users.filter(u => u.providers.includes("password")).length,
            synced: users.filter(u => u.vault).length,
            new7: users.filter(u => within(u.created, 7)).length, new30: users.filter(u => within(u.created, 30)).length,
            active7: users.filter(u => within(u.lastActive, 7)).length, active30: users.filter(u => within(u.lastActive, 30)).length
          },
          signups,
          messages: { total: messages.length, new7: messages.filter(m => within(Date.parse(m.createdAt), 7)).length },
          security: {
            unverified: users.filter(u => !u.verified).length,
            deniedAttempts7: log.filter(e => e.action === "access.denied" && within(Date.parse(e.at), 7)).length,
            recentDenied: log.filter(e => e.action === "access.denied").slice(0, 5)
          },
          activity: log.slice(0, 12),
          newestUsers: [...users].sort((a, b) => b.created - a.created).slice(0, 5).map(({ uid, email, created }) => ({ uid, email, created }))
        });
      }

      case "GET users":
        need("read");
        return json(await listUsers());
      case "GET users/:id": {
        need("read");
        const [u, vault, log, modDoc] = await Promise.all([getUser(id), call(`${store}/vaults/${id}?mask.fieldPaths=updatedAt`), listAudit(), call(`${store}/moderation/${id}`)]);
        let mod = modDoc && fields(modDoc);
        if (u.disabled && mod?.suspendedUntil && Date.parse(mod.suspendedUntil) <= Date.now()) { mod = await liftIfExpired(id, mod, u.email || ""); u.disabled = false; }
        return json({
          moderation: { note: mod?.note || "", reason: mod?.reason || "", suspendedUntil: mod?.suspendedUntil || "", by: mod?.by || "", at: mod?.at || "" },
          uid: u.localId, email: u.email || "", verified: !!u.emailVerified, disabled: !!u.disabled,
          providers: (u.providerUserInfo || []).map(p => ({ id: p.providerId, email: p.email || "" })),
          created: Number(u.createdAt) || null, lastSignIn: Number(u.lastLoginAt) || null,
          lastActive: Date.parse(u.lastRefreshAt) || null, signedOutBefore: Number(u.validSince) * 1000 || null,
          vault: vault ? { created: vault.createTime, updated: Number(value(vault.fields?.updatedAt)) || vault.updateTime } : null,
          history: log.filter(e => e.target === u.localId || lower(e.target) === lower(u.email)).slice(0, 50)
        });
      }
      case "POST users/:id/disable":
      case "POST users/:id/suspend":
      case "POST users/:id/enable": {
        need("users.disable");
        const target = await getUser(id);
        await guardTarget(target);
        const reason = action === "enable" ? "" : reasonOf();
        let until = "";
        if (action === "suspend") {
          const end = Date.parse(body.until);
          if (!(end > Date.now() + 36e5 && end < Date.now() + 366 * 864e5)) return json({ error: "The end date must be between 1 hour and 1 year from now." }, 400);
          until = new Date(end).toISOString();
        }
        await call(`${auth}/accounts:update`, "POST", { localId: id, disableUser: action !== "enable" });
        const mod = fields(await call(`${store}/moderation/${id}`) || {});
        await saveModeration(id, { note: mod.note, reason, suspendedUntil: until });
        await audit(`user.${action}`, id, [target.email || "", reason, until && `until ${until}`].filter(Boolean).join(" · "));
        return json({ ok: true });
      }
      case "PUT users/:id/note": {
        need("users.note");
        const note = typeof body.note === "string" ? body.note.trim() : "";
        if (note.length > 2000) return json({ error: "Notes are up to 2000 characters." }, 400);
        const target = await getUser(id);
        const mod = fields(await call(`${store}/moderation/${id}`) || {});
        await saveModeration(id, { ...mod, note });
        await audit("user.note", id, target.email || "");
        return json({ ok: true });
      }
      case "POST users/:id/email": { // Firebase sends its own email template (Authentication → Templates)
        need("users.email");
        const target = await getUser(id);
        await guardTarget(target);
        const type = { reset: "PASSWORD_RESET", verify: "VERIFY_EMAIL" }[body.type];
        if (!type || !target.email) return json({ error: "Unknown email type, or the account has no email." }, 400);
        if (type === "PASSWORD_RESET" && !(target.providerUserInfo || []).some(p => p.providerId === "password")) return json({ error: "This account signs in with Google only: it has no password to reset." }, 400);
        if (type === "VERIFY_EMAIL" && target.emailVerified) return json({ error: "This email is already verified." }, 400);
        if (type === "VERIFY_EMAIL") {
          // Firebase only sends a verification email with the user's own ID token (admin calls get INVALID_ID_TOKEN),
          // so sign in as them with a custom token first. This adds one sign-in to their account's history.
          const key = `key=${env.FIREBASE_API_KEY}`, gitk = "https://identitytoolkit.googleapis.com/v1/accounts";
          const post = async (url, body) => {
            const res = await fetch(url, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) });
            const data = await res.json().catch(() => ({}));
            if (!res.ok) throw new Error(data.error?.message || `HTTP ${res.status}`);
            return data;
          };
          const token = await signJwt(sa, { sub: sa.client_email, uid: id, aud: "https://identitytoolkit.googleapis.com/google.identity.identitytoolkit.v1.IdentityToolkit" });
          const { idToken } = await post(`${gitk}:signInWithCustomToken?${key}`, { token, returnSecureToken: true });
          await post(`${gitk}:sendOobCode?${key}`, { requestType: type, idToken });
        } else await call(`${auth}/accounts:sendOobCode`, "POST", { requestType: type, email: target.email });
        await audit(`user.email.${body.type}`, id, target.email);
        return json({ ok: true });
      }
      case "POST users/:id/verify": {
        need("users.email");
        const target = await getUser(id);
        await guardTarget(target);
        await call(`${auth}/accounts:update`, "POST", { localId: id, emailVerified: true });
        await audit("user.markVerified", id, target.email || "");
        return json({ ok: true });
      }
      case "POST users/:id/revoke": { // signs the account out on every device: refresh tokens issued before now stop working
        need("users.revoke");
        const target = await getUser(id);
        await guardTarget(target);
        await call(`${auth}/accounts:update`, "POST", { localId: id, validSince: String(Math.floor(Date.now() / 1000)) });
        await audit("user.revokeSessions", id, target.email || "");
        return json({ ok: true });
      }
      case "DELETE users/:id": { // the synced vault first, then the sign-in (same order as the account page)
        need("users.delete");
        const target = await getUser(id);
        await guardTarget(target);
        const reason = reasonOf();
        await call(`${store}/vaults/${id}`, "DELETE");
        await call(`${auth}/accounts:delete`, "POST", { localId: id });
        await call(`${store}/moderation/${id}`, "DELETE");
        await audit("user.delete", id, `${target.email || ""} · ${reason}`);
        return json({ ok: true });
      }

      case "GET messages":
        need("read");
        return json(await listMessages());
      case "DELETE messages/:id": {
        need("messages.delete");
        const doc = await call(`${store}/messages/${id}`);
        await call(`${store}/messages/${id}`, "DELETE");
        await audit("message.delete", id, doc ? `${fields(doc).topic} from ${fields(doc).email}` : "");
        return json({ ok: true });
      }

      case "GET announcement": {
        need("read");
        const doc = await call(`${store}/public/announcement`);
        return json(doc ? fields(doc) : null);
      }
      case "PUT announcement": {
        need("announcement.write");
        const { text = "", url = "" } = body;
        if (typeof text !== "string" || text.length > 1000 || typeof url !== "string" || (url && !/^https:\/\/\S{1,300}$/.test(url))) return json({ error: "Text up to 1000 characters; link must start with https://." }, 400);
        if (!text.trim()) { await call(`${store}/public/announcement`, "DELETE"); await audit("announcement.remove"); return json(null); }
        // id changes on every save, so apps and the website show an edited announcement again
        const doc = await call(`${store}/public/announcement`, "PATCH", strings({ text: text.trim(), url, id: Date.now() }));
        await audit("announcement.publish", "", text.trim().slice(0, 200));
        return json(fields(doc));
      }

      case "GET audit":
        need("read");
        return json(await listAudit());

      case "GET admins":
        need("read");
        return json({ admins: await listAdmins(), roles: Object.keys(ROLES), can: CAN });
      case "PUT admins/:id": {
        need("admins.manage");
        const target = lower(id), newRole = body.role;
        if (!["viewer", "support", "admin"].includes(newRole)) return json({ error: "Role must be viewer, support or admin. Owners are set in ADMIN_EMAILS." }, 400);
        if (owners.includes(target)) return json({ error: "Owners are set in ADMIN_EMAILS on Cloudflare." }, 400);
        await call(`${store}/admins/${encodeURIComponent(target)}`, "PATCH", strings({ role: newRole, addedBy: email, addedAt: new Date().toISOString() }));
        await audit("admin.setRole", target, newRole);
        return json({ ok: true });
      }
      case "DELETE admins/:id": {
        need("admins.manage");
        const target = lower(id);
        if (owners.includes(target)) return json({ error: "Owners are set in ADMIN_EMAILS on Cloudflare." }, 400);
        await call(`${store}/admins/${encodeURIComponent(target)}`, "DELETE");
        await audit("admin.remove", target);
        return json({ ok: true });
      }

      case "GET health": {
        need("read");
        const probe = async (name, fn) => {
          const start = Date.now();
          try { return { name, ok: true, detail: await fn(), ms: Date.now() - start }; }
          catch (error) { return { name, ok: false, detail: error.message, ms: Date.now() - start }; }
        };
        return json(await Promise.all([
          probe("Firebase Authentication", async () => { await call(`${auth}/accounts:batchGet?maxResults=1`); return "Reachable"; }),
          probe("Firestore", async () => { await call(`${store}/vaults?pageSize=1&mask.fieldPaths=updatedAt`); return "Reachable"; }),
          probe("Firestore rules published", async () => {
            // Without a token, as the app reads it: 200 or 404 means public/* is open to read, 403 means old rules.
            const res = await fetch(`${store}/public/announcement?key=${env.FIREBASE_API_KEY}`);
            if (res.status === 403) throw new Error("public/announcement isn't readable: publish firebase/firestore.rules.");
            return "public/announcement is readable";
          }),
          probe("GitHub releases", async () => {
            // Not api.github.com: its limit without a token is per IP, and Cloudflare shares IPs, so it answered 403.
            // github.com/…/releases/latest redirects to the newest release's tag instead.
            const res = await fetch(`https://github.com/${REPO}/releases/latest`, { redirect: "manual", headers: { "user-agent": "keykeep-admin" } });
            const tag = (res.headers.get("location") || "").split("/tag/")[1];
            if (!tag) throw new Error(`GitHub ${res.status}`);
            return `Latest: ${decodeURIComponent(tag)}`;
          }),
          probe("Admin settings", async () => {
            if (!owners.length) throw new Error("ADMIN_EMAILS is empty.");
            return `${owners.length} owner(s); service account ${sa.client_email}`;
          })
        ]));
      }

      default:
        return json({ error: "Not found." }, 404);
    }
  } catch (error) {
    return json({ error: error.message }, error.status || 500);
  }
}
