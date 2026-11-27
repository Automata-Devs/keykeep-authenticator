// Keykeep account page: create an account, sign in (email or Google), sync status, sign out, delete.
import { esc, haptic, toast } from "../core/dom.js";
import { icon } from "../core/icons.js";
import { P } from "../core/platform.js";
import { closeSheet, confirmSheet, openSheet } from "../ui/dialogs.js";
import {
  account, authMessage, createAccount, deleteAccount, hasRemoteVault, resetPassword,
  setSyncPassword, signIn, signInWithGoogle, signOut, syncNow
} from "../features/sync.js";
import { refreshPage } from "./router.js";

let mode = "signin"; // or "create"

function ago(time) {
  if (!time) return "Not synced yet";
  const s = Math.round((Date.now() - time) / 1000);
  if (s < 10) return "Synced just now";
  if (s < 60) return `Synced ${s} seconds ago`;
  if (s < 3600) return `Synced ${Math.round(s / 60)} min ago`;
  return `Synced ${new Date(time).toLocaleString()}`;
}

/** The row shown at the top of Settings. */
export function accountRowHtml() {
  const status = !account.configured ? "Not available in this version"
    : !account.user ? "Sign in to sync your codes"
    : account.needsPassword ? "Enter your password to finish setting up sync"
    : `${account.user.email} · ${ago(account.lastSynced).toLowerCase()}`;
  return `<button class="setting-row link-row account-row${account.configured ? "" : " unavailable"}" type="button" data-action="account">
    ${icon("user")}<span><strong>${account.user ? "Keykeep account" : "Sign in or create account"}</strong><small>${esc(status)}</small></span>${icon("right")}</button>`;
}

export function accountPage(root) {
  if (!account.configured) {
    root.innerHTML = `<div class="account-hero">${icon("cloud")}<h2>Keykeep accounts</h2>
      <p>Syncing between devices isn't available in this version of Keykeep yet. Your codes are safe on this device.</p></div>`;
    return;
  }
  if (!account.ready) { root.innerHTML = `<p class="page-intro">Loading…</p>`; return; }
  if (!account.user) return signedOutView(root);
  if (account.needsPassword) return passwordView(root);
  signedInView(root);
}

function signedOutView(root) {
  const create = mode === "create";
  root.innerHTML = `
    <div class="account-hero">${icon("cloud")}<h2>${create ? "Create your Keykeep account" : "Sign in to Keykeep"}</h2>
      <p>Keep your codes in sync across your devices. They're encrypted on your phone with your password, so nobody else — not even us — can read them.</p></div>
    <div class="segmented account-tabs" role="tablist">
      <button type="button" role="tab" data-mode="signin" aria-checked="${!create}">Sign in</button>
      <button type="button" role="tab" data-mode="create" aria-checked="${create}">Create account</button>
    </div>
    <form id="authForm" class="account-form" novalidate>
      <label class="field"><span>Email</span><input name="email" type="email" autocomplete="email" required placeholder="you@example.com" /></label>
      <label class="field"><span>Password</span><input name="password" type="password" autocomplete="${create ? "new-password" : "current-password"}" required minlength="8" placeholder="${create ? "At least 8 characters" : ""}" /></label>
      ${create ? `<label class="field"><span>Repeat password</span><input name="repeat" type="password" autocomplete="new-password" required /></label>
        <p class="account-warning">${icon("alert")}<span>Your password also encrypts your synced codes. If you forget it, the synced copy can't be recovered — the codes on your devices stay safe.</span></p>` : ""}
      <p class="form-error" id="authError" hidden></p>
      <button class="btn primary wide" type="submit">${create ? "Create account" : "Sign in"}</button>
      ${create ? "" : `<button class="text-link" type="button" data-forgot>Forgot password?</button>`}
    </form>
    <div class="or"><span>or</span></div>
    <button class="btn wide google-btn" type="button" data-google>${googleLogo()}Continue with Google</button>
    ${P.SocialLogin ? "" : `<p class="page-intro small center">Google sign-in works in the Android app.</p>`}`;

  root.querySelectorAll("[data-mode]").forEach(b => b.onclick = () => { mode = b.dataset.mode; haptic(); refreshPage(); });
  const form = root.querySelector("#authForm"), error = root.querySelector("#authError");
  const showError = message => { error.textContent = message; error.hidden = false; };
  form.onsubmit = async e => {
    e.preventDefault();
    error.hidden = true;
    const email = form.email.value.trim(), password = form.password.value;
    if (!/^\S+@\S+\.\S+$/.test(email)) return showError("Enter a valid email address.");
    if (password.length < 8) return showError("Your password needs at least 8 characters.");
    if (create && password !== form.repeat.value) return showError("The passwords don't match.");
    const button = form.querySelector("[type=submit]");
    button.disabled = true; button.textContent = create ? "Creating account…" : "Signing in…";
    try {
      const result = create ? await createAccount(email, password) : await signIn(email, password);
      if (result === "wrong") return passwordMismatchSheet(password);
      toast(create ? "Account created · your codes are synced" : "Signed in · your codes are synced");
      refreshPage();
    } catch (err) {
      console.error(err);
      showError(authMessage(err));
    } finally {
      button.disabled = false; button.textContent = create ? "Create account" : "Sign in";
    }
  };
  root.querySelector("[data-forgot]")?.addEventListener("click", async () => {
    const email = form.email.value.trim();
    if (!/^\S+@\S+\.\S+$/.test(email)) return showError("Enter your email address first.");
    try { await resetPassword(email); toast("Check your email to reset your password"); }
    catch (err) { showError(authMessage(err)); }
  });
  root.querySelector("[data-google]").onclick = async () => {
    try {
      const result = await signInWithGoogle();
      if (result === "ok") toast("Signed in · your codes are synced");
      refreshPage();
    } catch (err) {
      if (err?.code !== "keykeep/cancelled") showError(authMessage(err));
    }
  };
}

// Google users (and anyone whose synced data uses another password) unlock or create the vault here.
async function passwordView(root) {
  root.innerHTML = `<p class="page-intro">Loading…</p>`;
  let exists = true;
  try { exists = await hasRemoteVault(); } catch {}
  root.innerHTML = `
    <div class="account-hero">${icon("lock")}<h2>${exists ? "Enter your sync password" : "Choose a sync password"}</h2>
      <p>${exists
        ? "Your synced codes are encrypted. Enter the password you used to encrypt them."
        : "Your codes are encrypted with this password before they leave your phone. You'll need it when you sign in on another device."}</p></div>
    <form id="pwForm" class="account-form">
      <p class="account-signed">${icon("user")}<span>${esc(account.user.email)}</span></p>
      <label class="field"><span>${exists ? "Sync password" : "New sync password"}</span><input name="password" type="password" autocomplete="${exists ? "current-password" : "new-password"}" required minlength="8" /></label>
      ${exists ? "" : `<label class="field"><span>Repeat password</span><input name="repeat" type="password" autocomplete="new-password" required /></label>`}
      <p class="form-error" id="pwError" hidden></p>
      <button class="btn primary wide" type="submit">${exists ? "Unlock" : "Turn on sync"}</button>
      ${exists ? `<button class="text-link" type="button" data-replace>Forgot it? Replace synced data with this device's codes</button>` : ""}
    </form>
    <button class="btn wide" type="button" data-signout>${icon("logout")}Sign out</button>`;
  const form = root.querySelector("#pwForm"), error = root.querySelector("#pwError");
  form.onsubmit = async e => {
    e.preventDefault();
    error.hidden = true;
    const password = form.password.value;
    if (password.length < 8) { error.textContent = "Use at least 8 characters."; error.hidden = false; return; }
    if (!exists && password !== form.repeat.value) { error.textContent = "The passwords don't match."; error.hidden = false; return; }
    try {
      const result = await setSyncPassword(password);
      if (result === "wrong") { error.textContent = "That's not the right password."; error.hidden = false; return; }
      toast("Sync is on · your codes are synced");
      refreshPage();
    } catch (err) { error.textContent = authMessage(err); error.hidden = false; }
  };
  root.querySelector("[data-replace]")?.addEventListener("click", () => {
    const password = form.password.value;
    if (password.length < 8) { error.textContent = "First type a new sync password (at least 8 characters)."; error.hidden = false; return; }
    replaceSheet(password);
  });
  root.querySelector("[data-signout]").onclick = () => doSignOut();
}

function passwordMismatchSheet(password) {
  // Signed in, but the synced data was encrypted with an older password (e.g. after a reset).
  replaceSheet(password, "Your synced codes were encrypted with your old password, so they can't be opened. Replace them with the codes on this device?");
}

function replaceSheet(password, text = "This replaces the synced codes with the codes on this device, encrypted with the password you typed. Codes that only exist in the old synced copy will be lost.") {
  confirmSheet("Replace synced codes?", text, async () => {
    try { await setSyncPassword(password, { replace: true }); toast("Synced codes replaced"); }
    catch (err) { toast(authMessage(err)); }
    refreshPage();
  }, "Replace");
}

function signedInView(root) {
  root.innerHTML = `
    <div class="account-hero">${icon("cloud")}<h2>Sync is on</h2>
      <p>${esc(account.user.email)}</p></div>
    <div class="settings-group">
      <div class="setting-row info-row">${icon(account.error ? "alert" : "sync")}<span><strong>${account.syncing ? "Syncing…" : esc(ago(account.lastSynced))}</strong>
        <small>${account.error === "network" ? "Couldn't reach the server. Keykeep tries again automatically." : "Your codes and categories are end-to-end encrypted. Settings stay on each device."}</small></span></div>
      <button class="setting-row link-row" type="button" data-sync>${icon("sync")}<span><strong>Sync now</strong></span>${icon("right")}</button>
    </div>
    <div class="settings-group">
      <button class="setting-row link-row" type="button" data-signout>${icon("logout")}<span><strong>Sign out</strong><small>Your codes stay on this device</small></span>${icon("right")}</button>
      <button class="setting-row link-row danger" type="button" data-delete>${icon("trash")}<span><strong>Delete account</strong><small>Removes your synced data and account</small></span>${icon("right")}</button>
    </div>`;
  root.querySelector("[data-sync]").onclick = async () => { haptic(); await syncNow(); toast(account.error ? "Couldn't sync right now" : "Synced"); refreshPage(); };
  root.querySelector("[data-signout]").onclick = () => doSignOut();
  root.querySelector("[data-delete]").onclick = () => deleteSheet();
}

function doSignOut() {
  confirmSheet("Sign out?", "Your codes stay on this device. Sign in again any time to sync.", async () => {
    await signOut(); toast("Signed out"); refreshPage();
  }, "Sign out");
}

function deleteSheet() {
  const google = account.user.google;
  openSheet(`<h2>Delete your Keykeep account?</h2>
    <p class="sub" style="margin-top:-8px">This permanently deletes your account and the synced copy of your codes. The codes on this device are kept. This can't be undone.</p>
    <form id="delForm">
      ${google ? "" : `<label class="field"><span>Confirm with your password</span><input name="password" type="password" autocomplete="current-password" required /></label>`}
      <p class="form-error" id="delError" hidden></p>
      <div class="btns"><button type="button" class="btn" data-cancel>Cancel</button><button class="btn primary danger-fill">Delete account</button></div>
    </form>`, root => {
    root.querySelector("[data-cancel]").onclick = closeSheet;
    const form = root.querySelector("#delForm"), error = root.querySelector("#delError");
    form.onsubmit = async e => {
      e.preventDefault();
      try {
        await deleteAccount({ password: google ? undefined : form.password.value });
        closeSheet(); toast("Account deleted"); refreshPage();
      } catch (err) { console.error(err); error.textContent = authMessage(err); error.hidden = false; }
    };
  });
}

const googleLogo = () => `<svg class="google-logo" viewBox="0 0 24 24" aria-hidden="true"><path fill="#4285F4" d="M22.6 12.3c0-.8-.1-1.5-.2-2.3H12v4.3h5.9a5 5 0 0 1-2.2 3.3v2.8h3.6c2.1-1.9 3.3-4.8 3.3-8.1Z"/><path fill="#34A853" d="M12 23c3 0 5.5-1 7.3-2.7l-3.6-2.8c-1 .7-2.2 1.1-3.7 1.1-2.9 0-5.3-1.9-6.2-4.5H2.1v2.9A11 11 0 0 0 12 23Z"/><path fill="#FBBC05" d="M5.8 14.1a6.6 6.6 0 0 1 0-4.2V7H2.1a11 11 0 0 0 0 10l3.7-2.9Z"/><path fill="#EA4335" d="M12 5.4c1.6 0 3.1.6 4.2 1.7l3.2-3.2A11 11 0 0 0 2.1 7l3.7 2.9C6.7 7.3 9.1 5.4 12 5.4Z"/></svg>`;
