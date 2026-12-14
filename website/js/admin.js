// The admin console: users (disable, enable, delete), the announcement, terms and privacy dates,
// releases and contact messages. Every admin action goes through /api/admin (functions/api/admin),
// which checks the signed-in account against ADMIN_EMAILS; this page holds no admin rights itself.
import { loadFirebase } from "./firebase.js";

const REPO = "Automata-Devs/keykeep-authenticator";
const $ = s => document.querySelector(s);
const show = (id, on = true) => $(id).classList.toggle("hidden", !on);
const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
const date = v => v ? new Date(isNaN(v) ? v : Number(v)).toLocaleString() : "—";
const fail = error => { $("#error").textContent = error.message || String(error); show("#error"); };
let fb, users = [];

async function api(path, method = "GET", body) {
  const res = await fetch(`/api/admin/${path}`, {
    method, body: body && JSON.stringify(body),
    headers: { authorization: `Bearer ${await fb.auth.currentUser.getIdToken()}`, "content-type": "application/json" }
  });
  const data = await res.json().catch(() => ({ error: `The admin API answered ${res.status}.` }));
  if (!res.ok) throw new Error(data.error);
  return data;
}

/* ---------- users ---------- */
function renderUsers() {
  const q = $("#user-search").value.trim().toLowerCase();
  const list = users.filter(u => !q || u.email.toLowerCase().includes(q) || u.uid.toLowerCase().includes(q));
  $("#user-count").textContent = `(${users.length})`;
  $("#users").innerHTML = list.map(u => `
    <tr class="border-t border-line ${u.disabled ? "opacity-50" : ""}">
      <td class="p-3 break-all"><b>${esc(u.email || "(no email)")}</b>${u.verified ? "" : ` <span class="text-muted">unverified</span>`}${u.disabled ? ` <span class="text-red-700">disabled</span>` : ""}<br><span class="text-xs text-muted">${esc(u.uid)}</span></td>
      <td class="p-3">${esc(u.providers.map(p => p.replace(".com", "")).join(", "))}</td>
      <td class="p-3">${date(u.created)}</td>
      <td class="p-3">${date(u.lastSignIn)}</td>
      <td class="p-3">${u.vault ? date(u.vaultUpdated) : "none"}</td>
      <td class="p-3 whitespace-nowrap text-right">
        <button data-act="${u.disabled ? "enable" : "disable"}" data-uid="${esc(u.uid)}" class="rounded-xl bg-soft px-3 py-1.5 font-semibold">${u.disabled ? "Enable" : "Disable"}</button>
        <button data-act="delete" data-uid="${esc(u.uid)}" class="rounded-xl bg-red-50 px-3 py-1.5 font-semibold text-red-700">Delete</button>
      </td>
    </tr>`).join("") || `<tr><td class="p-3 text-muted" colspan="6">No users.</td></tr>`;
}
const loadUsers = async () => { users = await api("users"); renderUsers(); };

$("#users").addEventListener("click", async e => {
  const b = e.target.closest("button[data-act]");
  if (!b) return;
  const user = users.find(u => u.uid === b.dataset.uid), act = b.dataset.act;
  if (act === "delete" && prompt(`Delete ${user.email || user.uid} and their synced vault? This can't be undone. Type DELETE to confirm.`) !== "DELETE") return;
  if (act === "disable" && !confirm(`Disable ${user.email || user.uid}? They can't sign in or sync until you enable the account again.`)) return;
  b.disabled = true;
  try { await api(act === "delete" ? `users/${user.uid}` : `users/${user.uid}/${act}`, act === "delete" ? "DELETE" : "POST"); await loadUsers(); }
  catch (error) { fail(error); b.disabled = false; }
});
$("#user-search").addEventListener("input", renderUsers);

/* ---------- announcement ---------- */
async function loadAnnouncement() {
  const a = await api("announcement"), f = $("#announcement");
  f.text.value = a?.text || ""; f.url.value = a?.url || "";
  $("#announcement-status").textContent = a ? `Live since ${date(Number(a.id))}` : "No announcement";
}
$("#announcement").addEventListener("submit", async e => {
  e.preventDefault();
  const f = e.currentTarget, b = f.querySelector("button");
  b.disabled = true;
  try { await api("announcement", "PUT", { text: f.text.value, url: f.url.value.trim() }); await loadAnnouncement(); }
  catch (error) { fail(error); }
  finally { b.disabled = false; }
});

/* ---------- terms, privacy, releases: public data from GitHub ---------- */
async function loadLegal() {
  $("#legal").innerHTML = (await Promise.all(["TERMS.md", "PRIVACY.md"].map(async file => {
    const text = await (await fetch(`https://raw.githubusercontent.com/${REPO}/main/${file}`, { cache: "no-store" })).text();
    const updated = text.match(/Last updated:\s*([^*\n]+)/)?.[1].trim() || "no date found";
    return `<li class="flex flex-wrap items-center justify-between gap-2"><span><b>${file}</b> · last updated ${esc(updated)}</span>
      <a href="https://github.com/${REPO}/edit/main/${file}" target="_blank" rel="noopener" class="font-semibold text-accent hover:underline">Edit on GitHub</a></li>`;
  }))).join("");
}
async function loadReleases() {
  const res = await fetch(`https://api.github.com/repos/${REPO}/releases?per_page=20`, { headers: { Accept: "application/vnd.github+json" } });
  if (!res.ok) throw new Error(`GitHub API ${res.status}`);
  $("#releases").innerHTML = (await res.json()).map(r => {
    const downloads = r.assets.filter(a => a.name.endsWith(".apk")).reduce((n, a) => n + a.download_count, 0);
    return `<tr class="border-t border-line"><td class="p-3 font-semibold">${esc(r.tag_name)}${r.draft ? " (draft)" : r.prerelease ? " (pre-release)" : ""}</td>
      <td class="p-3">${date(r.published_at)}</td><td class="p-3">${downloads}</td>
      <td class="p-3 text-right"><a href="${esc(r.html_url)}" target="_blank" rel="noopener" class="font-semibold text-accent hover:underline">Open</a></td></tr>`;
  }).join("") + `<tr class="border-t border-line"><td class="p-3" colspan="4"><a href="https://github.com/${REPO}/releases/new" target="_blank" rel="noopener" class="font-semibold text-accent hover:underline">New release on GitHub</a></td></tr>`;
}

/* ---------- contact messages ---------- */
async function loadMessages() {
  const list = await api("messages");
  $("#messages").innerHTML = list.map(m => `
    <li class="rounded-3xl bg-card p-5 text-sm shadow-sm">
      <div class="flex flex-wrap items-center justify-between gap-2">
        <span><b>${esc(m.topic)}</b> · ${esc(m.name)} &lt;<a href="mailto:${esc(m.email)}" class="text-accent hover:underline">${esc(m.email)}</a>&gt; · ${esc(m.version)} · ${date(m.createdAt)}</span>
        <button data-id="${esc(m.id)}" class="rounded-xl bg-red-50 px-3 py-1.5 font-semibold text-red-700">Delete</button>
      </div>
      <p class="mt-2 whitespace-pre-wrap">${esc(m.message)}</p>
    </li>`).join("") || `<li class="text-sm text-muted">No messages.</li>`;
}
$("#messages").addEventListener("click", async e => {
  const b = e.target.closest("button[data-id]");
  if (!b || !confirm("Delete this message? This can't be undone.")) return;
  b.disabled = true;
  try { await api(`messages/${b.dataset.id}`, "DELETE"); await loadMessages(); } catch (error) { fail(error); b.disabled = false; }
});

/* ---------- sign-in ---------- */
fb = await loadFirebase();
show("#loading", false);
if (!fb) fail(new Error("Accounts can't be reached right now."));
else {
  $("#sign-in").addEventListener("submit", async e => {
    e.preventDefault();
    const f = e.currentTarget;
    try { await fb.signInWithEmailAndPassword(fb.auth, f.email.value.trim(), f.password.value); } catch (error) { fail(error); }
  });
  $("#google").addEventListener("click", () => fb.signInWithPopup(fb.auth, new fb.GoogleAuthProvider()).catch(fail));
  $("#sign-out").addEventListener("click", () => fb.signOut(fb.auth));
  fb.onAuthStateChanged(fb.auth, async user => {
    show("#error", false); show("#signed-out", !user); show("#sign-out", !!user); show("#console", false);
    if (!user) return;
    try { await loadUsers(); } // also the admin check: a 403 here means this account isn't an admin
    catch (error) { fail(error); return; }
    $("#who").textContent = user.email; show("#console");
    for (const load of [loadAnnouncement, loadLegal, loadReleases, loadMessages]) load().catch(fail);
  });
}
