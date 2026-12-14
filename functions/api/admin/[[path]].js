// The admin API behind website/admin.html (a Cloudflare Pages Function; GitHub Pages has no functions).
// Admin rights stay here on the server: the browser only sends the signed-in user's Firebase ID token.
// Set these in Cloudflare Pages → keykeep → Settings → Variables and secrets (as secrets):
//   FIREBASE_SERVICE_ACCOUNT  the JSON key of a Firebase service account (Firebase console → Project settings → Service accounts)
//   FIREBASE_API_KEY          the web API key (same as in src/data/firebase.config.json)
//   ADMIN_EMAILS              comma-separated emails that may use the console, e.g. "me@example.com,you@example.com"
const json = (data, status = 200) => new Response(JSON.stringify(data), { status, headers: { "content-type": "application/json", "cache-control": "no-store" } });
const ID = /^[\w-]{1,128}$/; // Firebase uids and Firestore auto-ids
const b64url = bytes => btoa(String.fromCharCode(...bytes)).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
const value = v => v && (v.stringValue ?? v.integerValue ?? v.doubleValue ?? v.timestampValue ?? v.booleanValue ?? null);
const fields = doc => Object.fromEntries(Object.entries(doc.fields || {}).map(([k, v]) => [k, value(v)]));

/** The signed-in user if their verified email is in ADMIN_EMAILS. Google checks the ID token (signature, expiry). */
async function checkAdmin(request, env) {
  const idToken = request.headers.get("authorization")?.replace(/^Bearer /, "");
  if (!idToken) return null;
  const res = await fetch(`https://identitytoolkit.googleapis.com/v1/accounts:lookup?key=${env.FIREBASE_API_KEY}`, {
    method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ idToken })
  });
  const user = res.ok && (await res.json()).users?.[0];
  const admins = (env.ADMIN_EMAILS || "").split(",").map(s => s.trim().toLowerCase()).filter(Boolean);
  return user?.emailVerified && !user.disabled && admins.includes(user.email?.toLowerCase()) ? user : null;
}

/** A Google OAuth access token for the service account (signed JWT, no SDK needed). */
async function accessToken(sa) {
  const now = Math.floor(Date.now() / 1000);
  const enc = o => b64url(new TextEncoder().encode(JSON.stringify(o)));
  const unsigned = `${enc({ alg: "RS256", typ: "JWT" })}.${enc({ iss: sa.client_email, scope: "https://www.googleapis.com/auth/cloud-platform", aud: "https://oauth2.googleapis.com/token", iat: now, exp: now + 3600 })}`;
  const der = Uint8Array.from(atob(sa.private_key.replace(/-----[^-]+-----|\s/g, "")), c => c.charCodeAt(0));
  const key = await crypto.subtle.importKey("pkcs8", der, { name: "RSASSA-PKCS1-v1_5", hash: "SHA-256" }, false, ["sign"]);
  const sig = new Uint8Array(await crypto.subtle.sign("RSASSA-PKCS1-v1_5", key, new TextEncoder().encode(unsigned)));
  const res = await fetch("https://oauth2.googleapis.com/token", {
    method: "POST", headers: { "content-type": "application/x-www-form-urlencoded" },
    body: `grant_type=${encodeURIComponent("urn:ietf:params:oauth:grant-type:jwt-bearer")}&assertion=${unsigned}.${b64url(sig)}`
  });
  if (!res.ok) throw new Error(`Service account sign-in failed (${res.status}).`);
  return (await res.json()).access_token;
}

export async function onRequest({ request, env, params }) {
  try {
    if (!env.FIREBASE_SERVICE_ACCOUNT || !env.FIREBASE_API_KEY) return json({ error: "The admin API isn't set up on this server." }, 503);
    const admin = await checkAdmin(request, env);
    if (!admin) return json({ error: "This account isn't an admin." }, 403);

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
    const [section, id, action] = params.path || [];
    if (id && !ID.test(id)) return json({ error: "Bad id." }, 400);
    const route = `${request.method} ${section || ""}${id ? "/:id" : ""}${action ? "/" + action : ""}`;

    switch (route) {
      case "GET users": {
        // shortcut: first 1000 accounts and vaults only, add paging when there are more
        const [list, vaults] = await Promise.all([
          call(`${auth}/accounts:batchGet?maxResults=1000`),
          call(`${store}/vaults?pageSize=1000&mask.fieldPaths=updatedAt`)
        ]);
        const synced = new Map((vaults?.documents || []).map(d => [d.name.split("/").pop(), value(d.fields?.updatedAt) || d.updateTime]));
        return json((list?.users || []).map(u => ({
          uid: u.localId, email: u.email || "", verified: !!u.emailVerified, disabled: !!u.disabled,
          providers: (u.providerUserInfo || []).map(p => p.providerId),
          created: Number(u.createdAt) || null, lastSignIn: Number(u.lastLoginAt) || null,
          vault: synced.has(u.localId), vaultUpdated: synced.get(u.localId) || null
        })));
      }
      case "POST users/:id/disable":
      case "POST users/:id/enable":
        await call(`${auth}/accounts:update`, "POST", { localId: id, disableUser: action === "disable" });
        return json({ ok: true });
      case "DELETE users/:id": // the synced vault first, then the sign-in (same order as the account page)
        await call(`${store}/vaults/${id}`, "DELETE");
        await call(`${auth}/accounts:delete`, "POST", { localId: id });
        return json({ ok: true });
      case "GET messages": {
        const list = await call(`${store}/messages?pageSize=200&orderBy=createdAt%20desc`);
        return json((list?.documents || []).map(d => ({ id: d.name.split("/").pop(), ...fields(d) })));
      }
      case "DELETE messages/:id":
        await call(`${store}/messages/${id}`, "DELETE");
        return json({ ok: true });
      case "GET announcement": {
        const doc = await call(`${store}/public/announcement`);
        return json(doc ? fields(doc) : null);
      }
      case "PUT announcement": {
        const { text = "", url = "" } = await request.json();
        if (typeof text !== "string" || text.length > 1000 || typeof url !== "string" || (url && !/^https:\/\/\S{1,300}$/.test(url))) return json({ error: "Text up to 1000 characters; link must start with https://." }, 400);
        if (!text.trim()) { await call(`${store}/public/announcement`, "DELETE"); return json(null); }
        // id changes on every save, so apps and the website show an edited announcement again
        const doc = await call(`${store}/public/announcement`, "PATCH", { fields: { text: { stringValue: text.trim() }, url: { stringValue: url }, id: { stringValue: String(Date.now()) } } });
        return json(fields(doc));
      }
      default:
        return json({ error: "Not found." }, 404);
    }
  } catch (error) {
    return json({ error: error.message }, 500);
  }
}
