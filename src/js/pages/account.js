// Keykeep account page: create an account, sign in (email or Google), sync status, sign out, delete.
import { esc, haptic, toast } from "../core/dom.js";
import { lang, t } from "../core/i18n.js";
import { icon } from "../core/icons.js";
import { P } from "../core/platform.js";
import { closeSheet, confirmSheet, openSheet } from "../ui/dialogs.js";
import {
  account, authMessage, createAccount, deleteAccount, hasRemoteVault, resetPassword,
  setSyncPassword, signIn, signInWithGoogle, signOut, syncNow
} from "../features/sync.js";
import { openPage, refreshPage } from "./router.js";

const T = (key, vars) => esc(t(key, vars));
let mode = "signin"; // or "create"

function ago(time) {
  if (!time) return t("sync.notSynced");
  const s = Math.round((Date.now() - time) / 1000);
  if (s < 10) return t("sync.justNow");
  if (s < 60) return t("sync.secondsAgo", { count: s });
  if (s < 3600) return t("sync.minutesAgo", { count: Math.round(s / 60) });
  return t("sync.at", { date: new Date(time).toLocaleString(lang) });
}

/** The row shown at the top of Settings. */
export function accountRowHtml() {
  const status = !account.configured ? t("sync.notAvailable")
    : !account.user ? t("sync.signInToSync")
    : account.needsPassword ? t("sync.finishSetup")
    : `${account.user.email} · ${ago(account.lastSynced)}`;
  return `<button class="setting-row link-row account-row${account.configured ? "" : " unavailable"}" type="button" data-action="account">
    ${icon("user")}<span><strong>${account.user ? T("sync.accountRow") : T("sync.signInOrCreate")}</strong><small>${esc(status)}</small></span>${icon("right")}</button>`;
}

export function accountPage(root) {
  if (!account.configured) {
    root.innerHTML = `<div class="account-hero">${icon("cloud")}<h2>${T("sync.accountsTitle")}</h2>
      <p>${T("sync.unavailableText")}</p></div>`;
    return;
  }
  if (!account.ready) { root.innerHTML = `<p class="page-intro">${T("common.loading")}</p>`; return; }
  if (!account.user) return signedOutView(root);
  if (account.needsPassword) return passwordView(root);
  signedInView(root);
}

function signedOutView(root) {
  const create = mode === "create";
  root.innerHTML = `
    <div class="account-hero">${icon("cloud")}<h2>${create ? T("sync.createTitle") : T("sync.signInTitle")}</h2>
      <p>${T("sync.intro")}</p></div>
    <div class="segmented account-tabs" role="tablist">
      <button type="button" role="tab" data-mode="signin" aria-checked="${!create}">${T("sync.tabSignIn")}</button>
      <button type="button" role="tab" data-mode="create" aria-checked="${create}">${T("sync.tabCreate")}</button>
    </div>
    <form id="authForm" class="account-form" novalidate>
      <label class="field"><span>${T("sync.email")}</span><input name="email" type="email" autocomplete="email" required placeholder="you@example.com" /></label>
      <label class="field"><span>${T("sync.password")}</span><input name="password" type="password" autocomplete="${create ? "new-password" : "current-password"}" required minlength="8" placeholder="${create ? T("sync.passwordHint") : ""}" /></label>
      ${create ? `<label class="field"><span>${T("sync.repeat")}</span><input name="repeat" type="password" autocomplete="new-password" required /></label>
        <p class="account-warning">${icon("alert")}<span>${T("sync.passwordWarning")}</span></p>` : ""}
      <p class="form-error" id="authError" hidden></p>
      <button class="btn primary wide" type="submit">${create ? T("sync.tabCreate") : T("sync.tabSignIn")}</button>
      ${create ? "" : `<button class="text-link" type="button" data-forgot>${T("sync.forgot")}</button>`}
    </form>
    <div class="or"><span>${T("common.or")}</span></div>
    <button class="btn wide google-btn" type="button" data-google>${googleLogo()}${T("sync.google")}</button>
    ${P.SocialLogin ? "" : `<p class="page-intro small center">${T("sync.googleAndroidOnly")}</p>`}
    <p class="consent">${consentHtml()}</p>`;
  root.querySelectorAll("[data-doc]").forEach(b => b.onclick = () => openPage(b.dataset.doc));

  root.querySelectorAll("[data-mode]").forEach(b => b.onclick = () => { mode = b.dataset.mode; haptic(); refreshPage(); });
  const form = root.querySelector("#authForm"), error = root.querySelector("#authError");
  const showError = message => { error.textContent = message; error.hidden = false; };
  form.onsubmit = async e => {
    e.preventDefault();
    error.hidden = true;
    const email = form.email.value.trim(), password = form.password.value;
    if (!/^\S+@\S+\.\S+$/.test(email)) return showError(t("sync.invalidEmail"));
    if (password.length < 8) return showError(t("sync.passwordTooShort"));
    if (create && password !== form.repeat.value) return showError(t("sync.passwordsDontMatch"));
    const button = form.querySelector("[type=submit]");
    button.disabled = true; button.textContent = t(create ? "sync.creating" : "sync.signingIn");
    try {
      const result = create ? await createAccount(email, password) : await signIn(email, password);
      if (result === "wrong") return passwordMismatchSheet(password);
      toast(t(create ? "sync.created" : "sync.signedIn"));
      refreshPage();
    } catch (err) {
      console.error(err);
      showError(authMessage(err));
    } finally {
      button.disabled = false; button.textContent = t(create ? "sync.tabCreate" : "sync.tabSignIn");
    }
  };
  root.querySelector("[data-forgot]")?.addEventListener("click", async () => {
    const email = form.email.value.trim();
    if (!/^\S+@\S+\.\S+$/.test(email)) return showError(t("sync.emailFirst"));
    try { await resetPassword(email); toast(t("sync.resetSent")); }
    catch (err) { showError(authMessage(err)); }
  });
  root.querySelector("[data-google]").onclick = async () => {
    try {
      const result = await signInWithGoogle();
      if (result === "ok") toast(t("sync.signedIn"));
      refreshPage();
    } catch (err) {
      if (err?.code !== "keykeep/cancelled") showError(authMessage(err));
    }
  };
}

// Google users (and anyone whose synced data uses another password) unlock or create the vault here.
async function passwordView(root) {
  root.innerHTML = `<p class="page-intro">${T("common.loading")}</p>`;
  let exists = true;
  try { exists = await hasRemoteVault(); } catch {}
  root.innerHTML = `
    <div class="account-hero">${icon("lock")}<h2>${exists ? T("sync.enterSyncPassword") : T("sync.chooseSyncPassword")}</h2>
      <p>${exists ? T("sync.enterSyncPasswordText") : T("sync.chooseSyncPasswordText")}</p></div>
    <form id="pwForm" class="account-form">
      <p class="account-signed">${icon("user")}<span>${esc(account.user.email)}</span></p>
      <label class="field"><span>${exists ? T("sync.syncPassword") : T("sync.newSyncPassword")}</span><input name="password" type="password" autocomplete="${exists ? "current-password" : "new-password"}" required minlength="8" /></label>
      ${exists ? "" : `<label class="field"><span>${T("sync.repeat")}</span><input name="repeat" type="password" autocomplete="new-password" required /></label>`}
      <p class="form-error" id="pwError" hidden></p>
      <button class="btn primary wide" type="submit">${exists ? T("sync.unlock") : T("sync.turnOn")}</button>
      ${exists ? `<button class="text-link" type="button" data-replace>${T("sync.replaceLink")}</button>` : ""}
    </form>
    <button class="btn wide" type="button" data-signout>${icon("logout")}${T("sync.signOut")}</button>`;
  const form = root.querySelector("#pwForm"), error = root.querySelector("#pwError");
  const showError = message => { error.textContent = message; error.hidden = false; };
  form.onsubmit = async e => {
    e.preventDefault();
    error.hidden = true;
    const password = form.password.value;
    if (password.length < 8) return showError(t("sync.useEight"));
    if (!exists && password !== form.repeat.value) return showError(t("sync.passwordsDontMatch"));
    try {
      const result = await setSyncPassword(password);
      if (result === "wrong") return showError(t("sync.wrongPassword"));
      toast(t("sync.syncOn"));
      refreshPage();
    } catch (err) { showError(authMessage(err)); }
  };
  root.querySelector("[data-replace]")?.addEventListener("click", () => {
    const password = form.password.value;
    if (password.length < 8) return showError(t("sync.typeNewFirst"));
    replaceSheet(password);
  });
  root.querySelector("[data-signout]").onclick = () => doSignOut();
}

function passwordMismatchSheet(password) {
  // Signed in, but the synced data was encrypted with an older password (e.g. after a reset).
  replaceSheet(password, t("sync.oldPasswordText"));
}

function replaceSheet(password, text = t("sync.replaceText")) {
  confirmSheet(t("sync.replaceTitle"), text, async () => {
    try { await setSyncPassword(password, { replace: true }); toast(t("sync.replaced")); }
    catch (err) { toast(authMessage(err)); }
    refreshPage();
  }, t("sync.replace"));
}

function signedInView(root) {
  root.innerHTML = `
    <div class="account-hero">${icon("cloud")}<h2>${T("sync.isOn")}</h2>
      <p>${esc(account.user.email)}</p></div>
    <div class="settings-group">
      <div class="setting-row info-row">${icon(account.error ? "alert" : "sync")}<span><strong>${account.syncing ? T("sync.syncing") : esc(ago(account.lastSynced))}</strong>
        <small>${account.error === "network" ? T("sync.networkError") : T("sync.encryptedNote")}</small></span></div>
      <button class="setting-row link-row" type="button" data-sync>${icon("sync")}<span><strong>${T("sync.syncNow")}</strong></span>${icon("right")}</button>
    </div>
    <div class="settings-group">
      <button class="setting-row link-row" type="button" data-signout>${icon("logout")}<span><strong>${T("sync.signOut")}</strong><small>${T("sync.signOutNote")}</small></span>${icon("right")}</button>
      <button class="setting-row link-row danger" type="button" data-delete>${icon("trash")}<span><strong>${T("sync.deleteAccount")}</strong><small>${T("sync.deleteAccountNote")}</small></span>${icon("right")}</button>
    </div>`;
  root.querySelector("[data-sync]").onclick = async () => { haptic(); await syncNow(); toast(t(account.error ? "sync.couldntSync" : "sync.synced")); refreshPage(); };
  root.querySelector("[data-signout]").onclick = () => doSignOut();
  root.querySelector("[data-delete]").onclick = () => deleteSheet();
}

function doSignOut() {
  confirmSheet(t("sync.signOutTitle"), t("sync.signOutText"), async () => {
    await signOut(); toast(t("sync.signedOut")); refreshPage();
  }, t("sync.signOut"), { danger: false });
}

function deleteSheet() {
  const google = account.user.google;
  openSheet(`<h2>${T("sync.deleteTitle")}</h2>
    <p class="sub" style="margin-top:-8px">${T("sync.deleteText")}</p>
    <form id="delForm">
      ${google ? "" : `<label class="field"><span>${T("sync.confirmPassword")}</span><input name="password" type="password" autocomplete="current-password" required /></label>`}
      <p class="form-error" id="delError" hidden></p>
      <div class="btns"><button type="button" class="btn" data-cancel>${T("common.cancel")}</button><button class="btn primary danger-fill">${T("sync.deleteAccount")}</button></div>
    </form>`, root => {
    root.querySelector("[data-cancel]").onclick = closeSheet;
    const form = root.querySelector("#delForm"), error = root.querySelector("#delError");
    form.onsubmit = async e => {
      e.preventDefault();
      try {
        await deleteAccount({ password: google ? undefined : form.password.value });
        closeSheet(); toast(t("sync.accountDeleted")); refreshPage();
      } catch (err) { console.error(err); error.textContent = authMessage(err); error.hidden = false; }
    };
  });
}

// "By signing in or creating an account, you agree to the Terms of Service and the Privacy Policy."
function consentHtml() {
  const link = (doc, key) => `<button type="button" class="text-link inline" data-doc="${doc}">${T(key)}</button>`;
  return esc(t("sync.consent", { terms: "", privacy: "" }))
    .replace("", link("terms", "sync.termsLink"))
    .replace("", link("privacy", "sync.privacyLink"));
}

const googleLogo = () => `<svg class="google-logo" viewBox="0 0 24 24" aria-hidden="true"><path fill="#4285F4" d="M22.6 12.3c0-.8-.1-1.5-.2-2.3H12v4.3h5.9a5 5 0 0 1-2.2 3.3v2.8h3.6c2.1-1.9 3.3-4.8 3.3-8.1Z"/><path fill="#34A853" d="M12 23c3 0 5.5-1 7.3-2.7l-3.6-2.8c-1 .7-2.2 1.1-3.7 1.1-2.9 0-5.3-1.9-6.2-4.5H2.1v2.9A11 11 0 0 0 12 23Z"/><path fill="#FBBC05" d="M5.8 14.1a6.6 6.6 0 0 1 0-4.2V7H2.1a11 11 0 0 0 0 10l3.7-2.9Z"/><path fill="#EA4335" d="M12 5.4c1.6 0 3.1.6 4.2 1.7l3.2-3.2A11 11 0 0 0 2.1 7l3.7 2.9C6.7 7.3 9.1 5.4 12 5.4Z"/></svg>`;
