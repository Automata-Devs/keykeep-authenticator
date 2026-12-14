// The admin dashboard: overview, users (details, sign out everywhere, disable, delete), announcement,
// terms and privacy, releases, contact messages, audit log, admins and roles, and system health.
// Every admin action goes through /api/admin (functions/api/admin), which checks the caller's role
// server-side and writes the audit log. This page holds no admin rights itself: it only hides buttons
// the server would refuse anyway.
import { loadFirebase } from "./firebase.js";

const REPO = "Automata-Devs/keykeep-authenticator";
const $ = (s, root = document) => root.querySelector(s);
const show = (el, on = true) => (typeof el === "string" ? $(el) : el).classList.toggle("hidden", !on);
const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
const time = v => { const d = new Date(typeof v === "string" && !/^\d+$/.test(v) ? v : Number(v)); return v && !isNaN(d) ? d : null; };
const date = v => time(v)?.toLocaleString() ?? "—";
const ago = v => {
  const d = time(v); if (!d) return "never";
  const s = (Date.now() - d) / 1000;
  return s < 60 ? "just now" : s < 3600 ? `${Math.floor(s / 60)} min ago` : s < 86400 ? `${Math.floor(s / 3600)} h ago` : s < 30 * 86400 ? `${Math.floor(s / 86400)} d ago` : d.toLocaleDateString();
};
const BTN = "rounded-xl px-3 py-1.5 text-sm font-semibold disabled:opacity-50";
const button = (label, attrs, tone = "bg-soft hover:bg-line") => `<button type="button" class="${BTN} ${tone}" ${attrs}>${label}</button>`;
const DANGER = "bg-red-50 text-red-700 hover:bg-red-100";
const card = (inner, extra = "") => `<div class="rounded-3xl bg-card p-6 shadow-sm ${extra}">${inner}</div>`;
const badge = (text, tone = "bg-soft text-ink") => `<span class="inline-block rounded-full px-2 py-0.5 text-xs font-semibold ${tone}">${esc(text)}</span>`;
const localInput = t => { const d = new Date(t); d.setMinutes(d.getMinutes() - d.getTimezoneOffset()); return d.toISOString().slice(0, 16); }; // for datetime-local
const empty = text => `<p class="rounded-3xl bg-card p-6 text-sm text-muted shadow-sm">${esc(text)}</p>`;

let fb, me, page = 0;
const can = action => me?.permissions.includes(action);

/* ---------- API, toast, dialog ---------- */
async function api(path, method = "GET", body) {
  const res = await fetch(`/api/admin/${path}`, {
    method, body: body && JSON.stringify(body),
    headers: { authorization: `Bearer ${await fb.auth.currentUser.getIdToken()}`, "content-type": "application/json" }
  });
  const data = await res.json().catch(() => ({ error: `The admin API answered ${res.status}.` }));
  if (!res.ok) throw Object.assign(new Error(data.error), { status: res.status });
  return data;
}

let toastTimer;
function toast(text) {
  const el = $("#toast");
  el.textContent = text; el.style.opacity = 1;
  clearTimeout(toastTimer); toastTimer = setTimeout(() => (el.style.opacity = 0), 3000);
}

/** A confirmation dialog. With `word`, the confirm button stays off until that word is typed.
 *  Resolves to false, or to the values of the named fields in `html` (an object, so truthy). */
function confirmDialog({ title, html, confirm = "Confirm", danger = false, word = "" }) {
  const dialog = $("#dialog"), input = $("#dialog-confirm");
  $("#dialog-title").textContent = title;
  $("#dialog-body").innerHTML = html;
  show("#dialog-confirm-row", !!word);
  $("#dialog-confirm-label").textContent = `Type ${word} to confirm`;
  input.value = "";
  $("#dialog-buttons").innerHTML = `
    <button value="" formnovalidate class="rounded-2xl bg-soft px-5 py-3 text-sm font-semibold hover:bg-line">Cancel</button>
    <button value="yes" id="dialog-ok" class="rounded-2xl px-5 py-3 text-sm font-bold text-white disabled:opacity-50 ${danger ? "bg-red-600 hover:bg-red-700" : "bg-accent"}">${esc(confirm)}</button>`;
  const ok = $("#dialog-ok");
  ok.disabled = !!word;
  input.oninput = () => (ok.disabled = input.value !== word);
  dialog.returnValue = "";
  dialog.showModal();
  (word ? input : ok).focus();
  return new Promise(resolve => dialog.addEventListener("close", () => resolve(dialog.returnValue === "yes" && Object.fromEntries(new FormData($("#dialog-form")))), { once: true }));
}

/** Runs an action from a button: disables it, reports the result, then re-renders the page. */
async function run(btn, fn, done, next) {
  btn.disabled = true;
  try { await fn(); toast(done); if (next) location.hash = next; else await route(); }
  catch (error) { toast(error.message); btn.disabled = false; }
}

/* ---------- pages ---------- */
const LABELS = {
  "user.disable": "disabled", "user.enable": "enabled", "user.delete": "deleted", "user.revokeSessions": "signed out everywhere",
  "user.suspend": "suspended", "user.unsuspend": "ended the suspension of", "user.note": "edited the note on", "user.markVerified": "marked as verified",
  "user.email.reset": "sent a password reset to", "user.email.verify": "sent a verification email to",
  "message.delete": "deleted a contact message", "announcement.publish": "published an announcement", "announcement.remove": "removed the announcement",
  "admin.setRole": "set an admin role", "admin.remove": "removed an admin", "access.denied": "was refused admin access"
};
const activityItem = e => `
  <li class="flex gap-3 border-t border-line py-3 first:border-0">
    <span class="mt-1.5 size-2 shrink-0 rounded-full ${e.action === "access.denied" ? "bg-red-500" : "bg-accent"}"></span>
    <span class="min-w-0 flex-1"><b>${esc(e.actor)}</b> ${esc(LABELS[e.action] || e.action)}
      ${e.target && e.action !== "access.denied" ? `<span class="break-all">${userLink(e.target, e.detail.split(" · ")[0])}</span>` : ""}
      ${(e.action.startsWith("user.") ? e.detail.split(" · ").slice(1).join(" · ") : e.detail) ? `<span class="block truncate text-muted">${esc(e.action.startsWith("user.") ? e.detail.split(" · ").slice(1).join(" · ") : e.detail)}</span>` : ""}</span>
    <time class="shrink-0 text-xs text-muted" datetime="${esc(e.at)}" title="${esc(date(e.at))}">${ago(e.at)}</time>
  </li>`;
const userLink = (target, label) => /^[\w-]{20,128}$/.test(target) ? `<a href="#users/${esc(target)}" class="font-semibold text-accent hover:underline">${esc(label || target)}</a>` : `<b>${esc(target)}</b>`;
const stat = (label, value, hint = "") => card(`<p class="text-sm text-muted">${esc(label)}</p><p class="mt-1 text-3xl font-extrabold tracking-tight">${esc(value)}</p>${hint ? `<p class="mt-1 text-xs text-muted">${esc(hint)}</p>` : ""}`, "p-5");

const PAGES = {
  async overview() {
    const [o, rel] = await Promise.all([api("overview"), releases().catch(() => null)]);
    const u = o.users, max = Math.max(1, ...o.signups.map(s => s.count));
    const latest = rel?.find(r => !r.draft && !r.prerelease);
    return `
      <div class="grid grid-cols-2 gap-4 xl:grid-cols-4">
        ${stat("Accounts", u.total, `${u.new7} new this week · ${u.new30} this month`)}
        ${stat("Active users", u.active7, `last 7 days · ${u.active30} in 30 days`)}
        ${stat("Synced vaults", u.synced, `${u.total ? Math.round(u.synced / u.total * 100) : 0}% of accounts`)}
        ${stat("App downloads", rel ? rel.reduce((n, r) => n + apkDownloads(r), 0) : "—", latest ? `latest ${latest.tag_name}` : "GitHub unavailable")}
      </div>
      <div class="mt-4 grid gap-4 xl:grid-cols-3">
        ${card(`<h2 class="font-bold">New accounts, last 30 days</h2>
          <div class="mt-4 flex h-32 items-end gap-1" role="img" aria-label="${o.signups.map(s => `${s.day}: ${s.count}`).join(", ")}">
            ${o.signups.map(s => `<div title="${s.day}: ${s.count}" class="flex-1 rounded-t bg-accent ${s.count ? "" : "opacity-20"}" style="height:${Math.max(4, s.count / max * 100)}%"></div>`).join("")}
          </div>
          <div class="mt-2 flex justify-between text-xs text-muted"><span>${o.signups[0].day}</span><span>today</span></div>
          <dl class="mt-6 grid grid-cols-2 gap-3 text-sm sm:grid-cols-4">
            <div><dt class="text-muted">Email sign-in</dt><dd class="font-bold">${u.password}</dd></div>
            <div><dt class="text-muted">Google sign-in</dt><dd class="font-bold">${u.google}</dd></div>
            <div><dt class="text-muted">Verified</dt><dd class="font-bold">${u.verified}</dd></div>
            <div><dt class="text-muted">Disabled</dt><dd class="font-bold">${u.disabled}</dd></div>
          </dl>`, "xl:col-span-2")}
        ${card(`<h2 class="font-bold">Security</h2>
          <ul class="mt-3 space-y-2 text-sm">
            <li class="flex justify-between"><span>Refused admin sign-ins (7 days)</span><b class="${o.security.deniedAttempts7 ? "text-red-700" : ""}">${o.security.deniedAttempts7}</b></li>
            <li class="flex justify-between"><span>Unverified accounts</span><b>${o.security.unverified}</b></li>
            <li class="flex justify-between"><span>Disabled accounts</span><b>${u.disabled}</b></li>
            <li class="flex justify-between"><span>Contact messages this week</span><b>${o.messages.new7}</b></li>
          </ul>
          ${o.security.recentDenied.length ? `<h3 class="mt-5 text-sm font-semibold">Last refused</h3><ul class="mt-1 text-sm">${o.security.recentDenied.map(e => `<li class="flex justify-between gap-2 py-1"><span class="truncate">${esc(e.target)}</span><span class="shrink-0 text-muted">${ago(e.at)}</span></li>`).join("")}</ul>` : ""}
          <a href="#audit" class="mt-4 inline-block text-sm font-semibold text-accent hover:underline">Open the audit log</a>`)}
      </div>
      <div class="mt-4 grid gap-4 xl:grid-cols-3">
        ${card(`<h2 class="font-bold">Recent admin activity</h2>${o.activity.length ? `<ul class="mt-2 text-sm">${o.activity.map(activityItem).join("")}</ul>` : `<p class="mt-2 text-sm text-muted">No admin activity yet.</p>`}`, "xl:col-span-2")}
        ${card(`<h2 class="font-bold">Newest accounts</h2>${o.newestUsers.length ? `<ul class="mt-2 text-sm">${o.newestUsers.map(n => `<li class="flex justify-between gap-2 border-t border-line py-3 first:border-0">${userLink(n.uid, n.email || n.uid)}<span class="shrink-0 text-muted">${ago(n.created)}</span></li>`).join("")}</ul>` : `<p class="mt-2 text-sm text-muted">No accounts yet.</p>`}`)}
      </div>`;
  },

  async users() {
    const users = await api("users");
    return {
      html: `
        <div class="flex flex-wrap gap-3">
          <label class="min-w-48 flex-1"><span class="sr-only">Search</span>
            <input id="q" type="search" placeholder="Search email or uid" class="w-full rounded-2xl border border-line bg-card px-4 py-2.5 text-sm outline-none focus:border-accent" /></label>
          <label><span class="sr-only">Filter</span>
            <select id="filter" class="rounded-2xl border border-line bg-card px-4 py-2.5 text-sm">
              <option value="all">All accounts</option><option value="active">Active, last 30 days</option><option value="disabled">Disabled</option>
              <option value="unverified">Unverified</option><option value="novault">No synced vault</option><option value="google">Google sign-in</option><option value="password">Email sign-in</option>
            </select></label>
          <label><span class="sr-only">Sort</span>
            <select id="sort" class="rounded-2xl border border-line bg-card px-4 py-2.5 text-sm">
              <option value="created">Newest first</option><option value="lastActive">Recently active</option><option value="email">Email A–Z</option>
            </select></label>
        </div>
        <p id="count" class="mt-3 text-sm text-muted"></p>
        <div class="mt-2 overflow-x-auto rounded-3xl bg-card shadow-sm">
          <table class="w-full text-left text-sm">
            <thead class="text-muted"><tr><th class="p-3 font-semibold">Account</th><th class="p-3 font-semibold">Sign-in</th><th class="p-3 font-semibold">Created</th><th class="p-3 font-semibold">Last active</th><th class="p-3 font-semibold">Synced vault</th></tr></thead>
            <tbody id="rows"></tbody>
          </table>
        </div>`,
      mount(root) {
        const FILTERS = {
          all: () => true, active: u => u.lastActive > Date.now() - 30 * 864e5, disabled: u => u.disabled, unverified: u => !u.verified,
          novault: u => !u.vault, google: u => u.providers.includes("google.com"), password: u => u.providers.includes("password")
        };
        const draw = () => {
          const q = $("#q", root).value.trim().toLowerCase(), key = $("#sort", root).value;
          const list = users.filter(FILTERS[$("#filter", root).value]).filter(u => !q || u.email.toLowerCase().includes(q) || u.uid.toLowerCase().includes(q))
            .sort((a, b) => key === "email" ? a.email.localeCompare(b.email) : (b[key] || 0) - (a[key] || 0));
          $("#count", root).textContent = `${list.length} of ${users.length} accounts`;
          $("#rows", root).innerHTML = list.map(u => `
            <tr class="border-t border-line hover:bg-paper">
              <td class="p-3 break-all"><a href="#users/${esc(u.uid)}" class="font-semibold hover:text-accent">${esc(u.email || "(no email)")}</a>
                ${u.disabled ? badge(u.suspendedUntil ? "suspended" : "disabled", "bg-red-50 text-red-700") : ""} ${u.hasNote ? badge("note") : ""} ${u.verified ? "" : badge("unverified")}</td>
              <td class="p-3">${esc(u.providers.map(p => p.replace(".com", "")).join(", ") || "—")}</td>
              <td class="p-3 whitespace-nowrap" title="${esc(date(u.created))}">${ago(u.created)}</td>
              <td class="p-3 whitespace-nowrap" title="${esc(date(u.lastActive))}">${ago(u.lastActive)}</td>
              <td class="p-3 whitespace-nowrap">${u.vault ? ago(u.vaultUpdated) : `<span class="text-muted">none</span>`}</td>
            </tr>`).join("") || `<tr><td class="p-6 text-muted" colspan="5">No accounts match.</td></tr>`;
        };
        for (const id of ["#q", "#filter", "#sort"]) $(id, root).addEventListener("input", draw);
        draw();
      }
    };
  },

  async user(uid) {
    const u = await api(`users/${uid}`);
    const self = u.email.toLowerCase() === me.email, m = u.moderation;
    const password = u.providers.some(p => p.id === "password");
    return {
      title: u.email || u.uid,
      html: `
        <a href="#users" class="text-sm font-semibold text-accent hover:underline">← All users</a>
        <div class="mt-4 grid gap-4 xl:grid-cols-3">
          ${card(`<h2 class="font-bold">Account</h2>
            <dl class="mt-3 grid gap-3 text-sm sm:grid-cols-2">
              <div><dt class="text-muted">Email</dt><dd class="font-semibold break-all">${esc(u.email || "—")} ${u.verified ? badge("verified", "bg-accent-soft text-ink") : badge("unverified")}</dd></div>
              <div><dt class="text-muted">Status</dt><dd class="font-semibold">${u.disabled ? badge(m.suspendedUntil ? `suspended until ${date(m.suspendedUntil)}` : "disabled", "bg-red-50 text-red-700") : "Active"}${u.disabled && m.reason ? `<span class="block font-normal text-muted">${esc(m.reason)}</span>` : ""}</dd></div>
              <div><dt class="text-muted">User id</dt><dd class="font-mono text-xs break-all">${esc(u.uid)}</dd></div>
              <div><dt class="text-muted">Sign-in methods</dt><dd>${u.providers.map(p => esc(p.id.replace(".com", ""))).join(", ") || "—"}</dd></div>
              <div><dt class="text-muted">Created</dt><dd>${date(u.created)}</dd></div>
              <div><dt class="text-muted">Last sign-in</dt><dd>${date(u.lastSignIn)}</dd></div>
            </dl>`, "xl:col-span-2")}
          ${card(`<h2 class="font-bold">Sessions and devices</h2>
            <p class="mt-2 text-sm text-muted">Firebase doesn't list devices. A signed-in phone refreshes its session about once an hour while Keykeep is open.</p>
            <dl class="mt-3 space-y-2 text-sm">
              <div class="flex justify-between gap-2"><dt>Last session refresh</dt><dd class="font-semibold">${ago(u.lastActive)}</dd></div>
              <div class="flex justify-between gap-2"><dt>Signed out everywhere</dt><dd class="font-semibold">${u.signedOutBefore ? ago(u.signedOutBefore) : "never"}</dd></div>
              <div class="flex justify-between gap-2"><dt>Synced vault</dt><dd class="font-semibold">${u.vault ? `updated ${ago(u.vault.updated)}` : "none"}</dd></div>
            </dl>`)}
        </div>
        ${self ? `<p class="mt-4 rounded-2xl bg-accent-soft p-3 text-sm">This is your own account. Manage it on the <a href="account.html" class="font-semibold underline">account page</a>.</p>` : `
        <div class="mt-4 flex flex-wrap gap-3">
          ${can("users.revoke") ? button("Sign out everywhere", `data-do="revoke"`) : ""}
          ${can("users.disable") ? (u.disabled ? button("Enable account", `data-do="enable"`) : button("Suspend", `data-do="suspend"`) + button("Disable account", `data-do="disable"`)) : ""}
          ${can("users.email") && password ? button("Send password reset", `data-do="reset"`) : ""}
          ${can("users.email") && !u.verified ? button("Send verification email", `data-do="verifyMail"`) + button("Mark as verified", `data-do="markVerified"`) : ""}
          ${can("users.delete") ? button("Delete account", `data-do="delete"`, DANGER) : ""}
        </div>`}
        ${card(`<form id="note"><label class="block"><span class="font-bold">Private admin note</span>
            <span class="block text-sm text-muted">Only admins see this. ${m.note ? `Last changed ${ago(m.at)} by ${esc(m.by)}.` : ""}</span>
            <textarea name="note" rows="3" maxlength="2000" ${can("users.note") ? "" : "disabled"} class="mt-2 w-full rounded-2xl border border-line bg-paper px-4 py-3 text-sm outline-none focus:border-accent">${esc(m.note)}</textarea></label>
          ${can("users.note") ? `<button class="mt-2 rounded-2xl bg-accent px-5 py-2.5 text-sm font-bold text-white disabled:opacity-60">Save note</button>` : ""}</form>`, "mt-4")}
        <h2 class="mt-8 text-lg font-bold">Admin history for this account</h2>
        ${u.history.length ? card(`<ul class="text-sm">${u.history.map(activityItem).join("")}</ul>`, "mt-3") : `<div class="mt-3">${empty("No admin actions on this account.")}</div>`}`,
      mount(root) {
        const who = `<b class="text-ink">${esc(u.email || u.uid)}</b>`;
        const REASON = `<label class="mt-4 block"><span class="font-semibold text-ink">Reason (kept in the audit log)</span><input name="reason" required minlength="3" maxlength="500" class="mt-1.5 w-full rounded-2xl border border-line bg-paper px-4 py-3 text-ink" /></label>`;
        $("#note", root).addEventListener("submit", e => {
          e.preventDefault();
          const f = e.currentTarget;
          if (f.querySelector("button")) run(f.querySelector("button"), () => api(`users/${uid}/note`, "PUT", { note: f.note.value }), "Note saved");
        });
        const ACTIONS = {
          revoke: { title: "Sign out everywhere?", html: `${who} is signed out on every phone and browser and has to sign in again. Their codes stay on their phones.`, confirm: "Sign out everywhere", path: `users/${uid}/revoke`, method: "POST", done: "Signed out everywhere" },
          suspend: { title: "Suspend this account?", html: `${who} can't sign in or sync until the end date. Codes on their phones keep working. The app shows its usual "account disabled" error.
            <label class="mt-4 block"><span class="font-semibold text-ink">Until</span><input name="until" type="datetime-local" required min="${localInput(Date.now() + 36e5)}" max="${localInput(Date.now() + 365 * 864e5)}" value="${localInput(Date.now() + 7 * 864e5)}" class="mt-1.5 w-full rounded-2xl border border-line bg-paper px-4 py-3 text-ink" /></label>${REASON}`,
            confirm: "Suspend", danger: true, path: `users/${uid}/suspend`, method: "POST", body: v => ({ until: new Date(v.until).toISOString(), reason: v.reason }), done: "Account suspended" },
          disable: { title: "Disable this account?", html: `${who} can't sign in or sync until you enable the account again. Codes on their phones keep working.${REASON}`, confirm: "Disable", danger: true, path: `users/${uid}/disable`, method: "POST", body: v => ({ reason: v.reason }), done: "Account disabled" },
          reset: { title: "Send a password reset?", html: `Firebase emails ${who} a link to choose a new password. Their synced vault needs the new password the next time they sign in on a phone.`, confirm: "Send email", path: `users/${uid}/email`, method: "POST", body: () => ({ type: "reset" }), done: "Password reset sent" },
          verifyMail: { title: "Send a verification email?", html: `Firebase emails ${who} a link to verify their address.`, confirm: "Send email", path: `users/${uid}/email`, method: "POST", body: () => ({ type: "verify" }), done: "Verification email sent" },
          markVerified: { title: "Mark this email as verified?", html: `Only do this if you know ${who} owns this address.`, confirm: "Mark as verified", path: `users/${uid}/verify`, method: "POST", done: "Marked as verified" },
          enable: { title: "Enable this account?", html: `${who} can sign in and sync again.${m.suspendedUntil ? " This ends the suspension early." : ""}`, confirm: "Enable", path: `users/${uid}/enable`, method: "POST", done: "Account enabled" },
          delete: { title: "Delete this account?", html: `Deletes ${who} and the encrypted vault synced to it. Codes on their phones stay there. This can't be undone.${REASON}`, confirm: "Delete account", danger: true, word: "DELETE", path: `users/${uid}`, method: "DELETE", body: v => ({ reason: v.reason }), done: "Account deleted" }
        };
        root.addEventListener("click", async e => {
          const b = e.target.closest("[data-do]"), a = b && ACTIONS[b.dataset.do];
          const values = a && await confirmDialog(a);
          if (!values) return;
          run(b, () => api(a.path, a.method, a.body?.(values)), a.done, b.dataset.do === "delete" ? "users" : "");
        });
      }
    };
  },

  async announcement() {
    const a = await api("announcement"), edit = can("announcement.write");
    return {
      html: `
        <p class="max-w-2xl text-sm text-muted">Shown once in the app (in a window, the next time it opens) and as a banner at the top of the website. Saving again shows it again to everyone.</p>
        <div class="mt-4 grid gap-4 xl:grid-cols-2">
          ${card(`<form id="form" class="space-y-3">
            <label class="block"><span class="text-sm font-semibold">Message</span>
              <textarea name="text" rows="5" maxlength="1000" ${edit ? "" : "disabled"} class="mt-1.5 w-full rounded-2xl border border-line bg-paper px-4 py-3 outline-none focus:border-accent">${esc(a?.text)}</textarea></label>
            <p class="text-right text-xs text-muted"><span id="chars">${(a?.text || "").length}</span> / 1000</p>
            <label class="block"><span class="text-sm font-semibold">Link (optional)</span>
              <input name="url" type="url" placeholder="https://…" value="${esc(a?.url)}" ${edit ? "" : "disabled"} class="mt-1.5 w-full rounded-2xl border border-line bg-paper px-4 py-3 outline-none focus:border-accent" /></label>
            ${edit ? `<div class="flex flex-wrap gap-3 pt-2">
              <button type="submit" class="rounded-2xl bg-accent px-5 py-3 text-sm font-bold text-white disabled:opacity-60">Publish</button>
              ${a ? `<button type="button" id="remove" class="rounded-2xl px-5 py-3 text-sm font-semibold ${DANGER}">Remove</button>` : ""}
            </div>` : `<p class="text-sm text-muted">Your role can't change the announcement.</p>`}
          </form>`)}
          ${card(`<h2 class="font-bold">Status</h2>
            <p class="mt-2 text-sm">${a ? `Live since ${date(Number(a.id))}` : "No announcement is live."}</p>
            <h3 class="mt-5 text-sm font-semibold">Website preview</h3>
            <p id="preview" class="mt-2 rounded-2xl bg-accent-soft px-5 py-3 text-center text-sm">${esc(a?.text || "Your message")}</p>`)}
        </div>`,
      mount(root) {
        const f = $("#form", root);
        f.text.addEventListener("input", () => { $("#chars", root).textContent = f.text.value.length; $("#preview", root).textContent = f.text.value || "Your message"; });
        f.addEventListener("submit", async e => {
          e.preventDefault();
          if (!f.text.value.trim()) return toast("Write a message first, or use Remove.");
          if (await confirmDialog({ title: "Publish to everyone?", html: "Every Keykeep user sees this message in the app, and every visitor on the website.", confirm: "Publish" }))
            run(f.querySelector("[type=submit]"), () => api("announcement", "PUT", { text: f.text.value, url: f.url.value.trim() }), "Announcement published");
        });
        $("#remove", root)?.addEventListener("click", async e => {
          const btn = e.currentTarget; // currentTarget is null again once the dialog has been awaited
          if (await confirmDialog({ title: "Remove the announcement?", html: "It disappears from the website. Apps that already showed it aren't affected.", confirm: "Remove", danger: true }))
            run(btn, () => api("announcement", "PUT", { text: "" }), "Announcement removed");
        });
      }
    };
  },

  async legal() {
    const docs = await Promise.all(["TERMS.md", "PRIVACY.md"].map(async file => {
      const res = await fetch(`https://raw.githubusercontent.com/${REPO}/main/${file}`, { cache: "no-store" });
      if (!res.ok) throw new Error(`Couldn't load ${file} from GitHub (${res.status}).`);
      return { file, updated: (await res.text()).match(/Last updated:\s*([^*\n]+)/)?.[1].trim() };
    }));
    return `
      <p class="max-w-2xl text-sm text-muted">The app asks everyone to read and agree again when the "Last updated" date in a document changes on GitHub, also while the app is closed. Change the date in the same edit as the text.</p>
      <div class="mt-4 grid gap-4 md:grid-cols-2">
        ${docs.map(d => card(`<h2 class="font-bold">${d.file === "TERMS.md" ? "Terms of Service" : "Privacy Policy"}</h2>
          <p class="mt-1 text-sm text-muted">${esc(d.file)}</p>
          <p class="mt-4 text-sm">Last updated</p><p class="text-2xl font-extrabold tracking-tight">${esc(d.updated || "no date found")}</p>
          <div class="mt-5 flex flex-wrap gap-3 text-sm font-semibold">
            <a href="legal.html?doc=${d.file === "TERMS.md" ? "terms" : "privacy"}" target="_blank" rel="noopener" class="rounded-xl bg-soft px-3 py-1.5 hover:bg-line">View</a>
            <a href="https://github.com/${REPO}/edit/main/${d.file}" target="_blank" rel="noopener" class="rounded-xl bg-soft px-3 py-1.5 hover:bg-line">Edit on GitHub</a>
            <a href="https://github.com/${REPO}/commits/main/${d.file}" target="_blank" rel="noopener" class="rounded-xl bg-soft px-3 py-1.5 hover:bg-line">History</a>
          </div>`)).join("")}
      </div>`;
  },

  async releases() {
    const list = await releases();
    return `
      <div class="flex flex-wrap items-center justify-between gap-3">
        <p class="text-sm text-muted">The app and its background check install the latest published release. ${list.reduce((n, r) => n + apkDownloads(r), 0)} APK downloads in total.</p>
        <a href="https://github.com/${REPO}/releases/new" target="_blank" rel="noopener" class="rounded-2xl bg-accent px-5 py-3 text-sm font-bold text-white">New release on GitHub</a>
      </div>
      ${list.length ? `<div class="mt-4 overflow-x-auto rounded-3xl bg-card shadow-sm"><table class="w-full text-left text-sm">
        <thead class="text-muted"><tr><th class="p-3 font-semibold">Version</th><th class="p-3 font-semibold">Published</th><th class="p-3 font-semibold">APK downloads</th><th class="p-3 font-semibold">APK size</th><th class="p-3"></th></tr></thead>
        <tbody>${list.map((r, i) => {
          const apk = r.assets.find(a => a.name.endsWith(".apk"));
          return `<tr class="border-t border-line"><td class="p-3 font-semibold">${esc(r.tag_name)} ${r.draft ? badge("draft") : r.prerelease ? badge("pre-release") : i === list.findIndex(x => !x.draft && !x.prerelease) ? badge("latest", "bg-accent-soft text-ink") : ""}</td>
            <td class="p-3 whitespace-nowrap">${date(r.published_at)}</td><td class="p-3">${apkDownloads(r)}</td>
            <td class="p-3">${apk ? `${(apk.size / 1048576).toFixed(1)} MB` : `<span class="text-red-700">no APK</span>`}</td>
            <td class="p-3 text-right"><a href="${esc(r.html_url)}" target="_blank" rel="noopener" class="font-semibold text-accent hover:underline">Open</a></td></tr>`;
        }).join("")}</tbody></table></div>` : `<div class="mt-4">${empty("No releases yet.")}</div>`}`;
  },

  async messages() {
    const list = await api("messages");
    const topics = [...new Set(list.map(m => m.topic))];
    return {
      html: `
        <div class="flex flex-wrap gap-3">
          <label class="min-w-48 flex-1"><span class="sr-only">Search</span>
            <input id="q" type="search" placeholder="Search name, email or text" class="w-full rounded-2xl border border-line bg-card px-4 py-2.5 text-sm outline-none focus:border-accent" /></label>
          <label><span class="sr-only">Topic</span>
            <select id="topic" class="rounded-2xl border border-line bg-card px-4 py-2.5 text-sm"><option value="">All topics</option>${topics.map(t => `<option>${esc(t)}</option>`).join("")}</select></label>
        </div>
        <ul id="list" class="mt-4 space-y-3"></ul>`,
      mount(root) {
        const draw = () => {
          const q = $("#q", root).value.trim().toLowerCase(), topic = $("#topic", root).value;
          const shown = list.filter(m => (!topic || m.topic === topic) && (!q || [m.name, m.email, m.message].some(s => String(s).toLowerCase().includes(q))));
          $("#list", root).innerHTML = shown.map(m => `
            <li>${card(`<div class="flex flex-wrap items-start justify-between gap-2">
                <div class="text-sm">${badge(m.topic, m.topic === "security" || m.topic === "bug" ? "bg-red-50 text-red-700" : "bg-soft text-ink")}
                  <b class="ml-1">${esc(m.name || "No name")}</b> · <a href="mailto:${esc(m.email)}" class="text-accent hover:underline">${esc(m.email)}</a>
                  <span class="block text-muted">app ${esc(m.version || "?")} · ${esc(date(m.createdAt))}</span></div>
                <div class="flex gap-2">${button("Reply", `data-reply="${esc(m.email)}"`)}${can("messages.delete") ? button("Delete", `data-delete="${esc(m.id)}"`, DANGER) : ""}</div>
              </div>
              <p class="mt-3 text-sm whitespace-pre-wrap">${esc(m.message)}</p>`, "p-5")}</li>`).join("") || `<li>${empty(list.length ? "No messages match." : "No contact messages.")}</li>`;
        };
        $("#q", root).addEventListener("input", draw);
        $("#topic", root).addEventListener("input", draw);
        root.addEventListener("click", async e => {
          const reply = e.target.closest("[data-reply]"), del = e.target.closest("[data-delete]");
          if (reply) location.href = `mailto:${reply.dataset.reply}?subject=${encodeURIComponent("Your message about Keykeep")}`;
          if (del && await confirmDialog({ title: "Delete this message?", html: "It's removed for every admin. This can't be undone.", confirm: "Delete", danger: true }))
            run(del, () => api(`messages/${del.dataset.delete}`, "DELETE"), "Message deleted");
        });
        draw();
      }
    };
  },

  async audit() {
    const log = await api("audit");
    const actions = [...new Set(log.map(e => e.action))].sort();
    return {
      html: `
        <p class="text-sm text-muted">Every change made in this console, and every refused sign-in, with the admin's IP address. Newest 500 entries.</p>
        <div class="mt-4 flex flex-wrap gap-3">
          <label class="min-w-48 flex-1"><span class="sr-only">Search</span>
            <input id="q" type="search" placeholder="Search admin, target or detail" class="w-full rounded-2xl border border-line bg-card px-4 py-2.5 text-sm outline-none focus:border-accent" /></label>
          <label><span class="sr-only">Action</span>
            <select id="action" class="rounded-2xl border border-line bg-card px-4 py-2.5 text-sm"><option value="">All actions</option>${actions.map(a => `<option value="${esc(a)}">${esc(LABELS[a] || a)}</option>`).join("")}</select></label>
        </div>
        <div class="mt-4 overflow-x-auto rounded-3xl bg-card shadow-sm"><table class="w-full text-left text-sm">
          <thead class="text-muted"><tr><th class="p-3 font-semibold">When</th><th class="p-3 font-semibold">Admin</th><th class="p-3 font-semibold">Action</th><th class="p-3 font-semibold">Target</th><th class="p-3 font-semibold">IP</th></tr></thead>
          <tbody id="rows"></tbody></table></div>`,
      mount(root) {
        const draw = () => {
          const q = $("#q", root).value.trim().toLowerCase(), action = $("#action", root).value;
          const shown = log.filter(e => (!action || e.action === action) && (!q || [e.actor, e.target, e.detail].some(s => String(s).toLowerCase().includes(q))));
          $("#rows", root).innerHTML = shown.map(e => `<tr class="border-t border-line align-top">
            <td class="p-3 whitespace-nowrap" title="${esc(date(e.at))}">${ago(e.at)}</td><td class="p-3 break-all">${esc(e.actor)}</td>
            <td class="p-3">${e.action === "access.denied" ? badge("refused", "bg-red-50 text-red-700") : badge(LABELS[e.action] || e.action)}</td>
            <td class="p-3 break-all">${e.target ? userLink(e.target, e.target) : ""}${e.detail ? `<span class="block text-muted">${esc(e.detail)}</span>` : ""}</td>
            <td class="p-3 font-mono text-xs">${esc(e.ip)}</td></tr>`).join("") || `<tr><td class="p-6 text-muted" colspan="5">${log.length ? "No entries match." : "The audit log is empty."}</td></tr>`;
        };
        $("#q", root).addEventListener("input", draw);
        $("#action", root).addEventListener("input", draw);
        draw();
      }
    };
  },

  async admins() {
    const { admins, can: rules } = await api("admins"), manage = can("admins.manage");
    const ROLE_TEXT = { owner: "Everything, and manages admins. Set in ADMIN_EMAILS on Cloudflare.", admin: "Deletes accounts and publishes announcements.", support: "Signs accounts out, disables them and deletes messages.", viewer: "Sees everything, changes nothing." };
    return {
      html: `
        <div class="grid gap-4 xl:grid-cols-3">
          <div class="xl:col-span-2">
            <div class="overflow-x-auto rounded-3xl bg-card shadow-sm"><table class="w-full text-left text-sm">
              <thead class="text-muted"><tr><th class="p-3 font-semibold">Admin</th><th class="p-3 font-semibold">Role</th><th class="p-3 font-semibold">Added</th><th class="p-3"></th></tr></thead>
              <tbody>${admins.map(a => `<tr class="border-t border-line">
                <td class="p-3 break-all font-semibold">${esc(a.email)} ${a.email === me.email ? badge("you") : ""}</td>
                <td class="p-3">${manage && !a.fixed ? `<label><span class="sr-only">Role for ${esc(a.email)}</span><select data-role="${esc(a.email)}" class="rounded-xl border border-line bg-paper px-2 py-1">${["viewer", "support", "admin"].map(r => `<option ${r === a.role ? "selected" : ""}>${r}</option>`).join("")}</select></label>` : badge(a.role, a.role === "owner" ? "bg-accent-soft text-ink" : "bg-soft text-ink")}</td>
                <td class="p-3 text-muted">${a.fixed ? "ADMIN_EMAILS" : `${ago(a.addedAt)} by ${esc(a.addedBy)}`}</td>
                <td class="p-3 text-right">${manage && !a.fixed ? button("Remove", `data-remove="${esc(a.email)}"`, DANGER) : ""}</td></tr>`).join("")}</tbody></table></div>
            ${manage ? card(`<form id="add" class="flex flex-wrap items-end gap-3">
              <label class="min-w-48 flex-1"><span class="text-sm font-semibold">Add an admin</span>
                <input name="email" type="email" required placeholder="Email of their Keykeep account" class="mt-1.5 w-full rounded-2xl border border-line bg-paper px-4 py-3 outline-none focus:border-accent" /></label>
              <label><span class="sr-only">Role</span><select name="role" class="rounded-2xl border border-line bg-paper px-4 py-3">${["viewer", "support", "admin"].map(r => `<option>${r}</option>`).join("")}</select></label>
              <button class="rounded-2xl bg-accent px-5 py-3 text-sm font-bold text-white disabled:opacity-60">Add</button>
            </form><p class="mt-2 text-xs text-muted">They sign in here with that Keykeep account; its email must be verified.</p>`, "mt-4") : ""}
          </div>
          ${card(`<h2 class="font-bold">Roles</h2><dl class="mt-3 space-y-3 text-sm">${Object.entries(ROLE_TEXT).map(([r, text]) => `<div><dt class="font-semibold">${r}</dt><dd class="text-muted">${text}</dd></div>`).join("")}</dl>
            <h3 class="mt-5 text-sm font-semibold">Lowest role per action</h3>
            <ul class="mt-1 text-sm">${Object.entries(rules).map(([a, r]) => `<li class="flex justify-between gap-2 py-0.5"><span class="text-muted">${esc(a)}</span><b>${esc(r)}</b></li>`).join("")}</ul>`)}
        </div>`,
      mount(root) {
        $("#add", root)?.addEventListener("submit", async e => {
          e.preventDefault();
          const f = e.currentTarget, email = f.email.value.trim().toLowerCase();
          if (!f.email.checkValidity() || !email) return toast("Enter a valid email address.");
          if (await confirmDialog({ title: "Add this admin?", html: `<b class="text-ink">${esc(email)}</b> gets the <b class="text-ink">${esc(f.role.value)}</b> role.`, confirm: "Add admin" }))
            run(f.querySelector("button"), () => api(`admins/${encodeURIComponent(email)}`, "PUT", { role: f.role.value }), "Admin added");
        });
        root.addEventListener("change", async e => {
          const s = e.target.closest("[data-role]");
          if (!s) return;
          if (await confirmDialog({ title: "Change this role?", html: `<b class="text-ink">${esc(s.dataset.role)}</b> becomes <b class="text-ink">${esc(s.value)}</b>.`, confirm: "Change role" }))
            run(s, () => api(`admins/${encodeURIComponent(s.dataset.role)}`, "PUT", { role: s.value }), "Role changed");
          else route();
        });
        root.addEventListener("click", async e => {
          const b = e.target.closest("[data-remove]");
          if (b && await confirmDialog({ title: "Remove this admin?", html: `<b class="text-ink">${esc(b.dataset.remove)}</b> loses access to this console right away.`, confirm: "Remove", danger: true }))
            run(b, () => api(`admins/${encodeURIComponent(b.dataset.remove)}`, "DELETE"), "Admin removed");
        });
      }
    };
  },

  async health() {
    const checks = await api("health");
    const bad = checks.filter(c => !c.ok).length;
    return `
      <p class="rounded-2xl p-3 text-sm font-semibold ${bad ? "bg-red-50 text-red-700" : "bg-accent-soft"}" role="status">${bad ? `${bad} check${bad > 1 ? "s" : ""} need attention.` : "All systems work."}</p>
      <ul class="mt-4 grid gap-4 md:grid-cols-2">${checks.map(c => `<li>${card(`
        <div class="flex items-center justify-between gap-3"><h2 class="font-bold">${esc(c.name)}</h2>${c.ok ? badge("OK", "bg-accent-soft text-ink") : badge("Problem", "bg-red-50 text-red-700")}</div>
        <p class="mt-2 text-sm ${c.ok ? "text-muted" : "text-red-700"}">${esc(c.detail)}</p><p class="mt-1 text-xs text-muted">${c.ms} ms</p>`, "p-5")}</li>`).join("")}</ul>
      <button id="recheck" type="button" class="mt-4 rounded-2xl bg-card px-5 py-3 text-sm font-semibold shadow-sm hover:bg-soft">Check again</button>`;
  }
};

/** GitHub releases, cached for 5 minutes: the unauthenticated API allows 60 requests an hour. */
let releaseCache;
async function releases() {
  if (releaseCache && Date.now() - releaseCache.at < 300e3) return releaseCache.list;
  const res = await fetch(`https://api.github.com/repos/${REPO}/releases?per_page=30`, { headers: { Accept: "application/vnd.github+json" } });
  if (!res.ok) throw new Error(`GitHub API ${res.status}`);
  releaseCache = { at: Date.now(), list: await res.json() };
  return releaseCache.list;
}
const apkDownloads = r => r.assets.filter(a => a.name.endsWith(".apk")).reduce((n, a) => n + a.download_count, 0);

/* ---------- navigation ---------- */
const NAV = [
  ["overview", "Overview"], ["users", "Users"], ["announcement", "Announcement"], ["legal", "Terms and privacy"],
  ["releases", "Releases"], ["messages", "Contact messages"], ["audit", "Audit log"], ["admins", "Admins and roles"], ["health", "System health"]
];
function drawNav(current) {
  $("#nav").innerHTML = NAV.map(([id, label]) => `<a href="#${id}" ${id === current ? `aria-current="page"` : ""}
    class="shrink-0 rounded-2xl px-4 py-2.5 whitespace-nowrap ${id === current ? "bg-card text-ink shadow-sm" : "text-muted hover:bg-soft hover:text-ink"}">${label}</a>`).join("")
    + `<button data-sign-out type="button" class="shrink-0 rounded-2xl px-4 py-2.5 text-muted hover:bg-soft lg:hidden">Sign out</button>`;
}

async function route() {
  const [name, arg] = (location.hash.slice(1) || "overview").split("/");
  const key = name === "users" && arg ? "user" : PAGES[name] ? name : "overview";
  const label = NAV.find(([id]) => id === (key === "user" ? "users" : key))[1];
  const mine = ++page, el = $("#page");
  drawNav(key === "user" ? "users" : key);
  const header = title => `<h1 class="mb-6 text-3xl font-extrabold tracking-tight break-all">${esc(title)}</h1>`;
  if (!el.children.length || el.dataset.page !== location.hash) el.innerHTML = header(label) + `<p class="text-muted" role="status">Loading…</p>`;
  try {
    let result = await PAGES[key](arg);
    if (mine !== page) return; // the admin moved on while this loaded
    if (typeof result === "string") result = { html: result };
    const root = document.createElement("div");
    root.innerHTML = header(result.title || label) + result.html;
    el.replaceChildren(root);
    el.dataset.page = location.hash;
    result.mount?.(root);
    $("#recheck", root)?.addEventListener("click", route);
    document.title = `${result.title || label} · Keykeep admin`;
  } catch (error) {
    if (mine !== page) return;
    el.innerHTML = header(label) + `<div class="rounded-3xl bg-red-50 p-6 text-sm text-red-700" role="alert">
      <p class="font-semibold">${esc(error.status === 403 ? "Your role can't open this." : "This page couldn't load.")}</p><p class="mt-1">${esc(error.message)}</p>
      <button id="retry" type="button" class="mt-4 rounded-2xl bg-card px-4 py-2 font-semibold text-ink shadow-sm">Try again</button></div>`;
    $("#retry").addEventListener("click", route);
  }
}

/* ---------- sign-in ---------- */
document.addEventListener("click", e => { if (e.target.closest("[data-sign-out]")) fb?.signOut(fb.auth); });
fb = await loadFirebase();
show("#loading", false);
if (!fb) { $("#denied-text").textContent = "Accounts can't be reached right now. Try again later."; show("#denied"); }
else {
  $("#sign-in").addEventListener("submit", async e => {
    e.preventDefault();
    const f = e.currentTarget, b = f.querySelector("[type=submit]");
    b.disabled = true;
    try { await fb.signInWithEmailAndPassword(fb.auth, f.email.value.trim(), f.password.value); }
    catch (error) { toast(error.code === "auth/invalid-credential" ? "Wrong email or password." : error.message); }
    finally { b.disabled = false; }
  });
  $("#google").addEventListener("click", () => fb.signInWithPopup(fb.auth, new fb.GoogleAuthProvider()).catch(error => toast(error.message)));
  fb.onAuthStateChanged(fb.auth, async user => {
    me = null;
    show("#app", false); show("#gate"); show("#denied", false); show("#signed-out", !user);
    if (!user) return;
    try { me = await api("me"); }
    catch (error) {
      $("#denied-text").textContent = error.status === 403 ? `${user.email} isn't an admin. Ask an owner to add this account.` : error.message;
      show("#denied"); show("#signed-out", false);
      return;
    }
    $("#who").textContent = me.email; $("#role").textContent = `Role: ${me.role}`;
    show("#gate", false); show("#app");
    $("#page").innerHTML = "";
    route();
  });
  window.addEventListener("hashchange", () => me && route());
}
