// Settings page.
import { APP, FEATURES } from "../core/config.js";
import { $, esc, haptic, toast } from "../core/dom.js";
import { icon } from "../core/icons.js";
import { P } from "../core/platform.js";
import { APP_VERSION, DEFAULTS, S, eraseStorage, revealed, save, secure, ui } from "../core/state.js";
import { applyScreenshotProtection, authenticate, biometricAvailable, maskCodes, setScreenshotProtection } from "../features/security.js";
import { exportSheet, importSheet } from "../features/transfer.js";
import { iconChoiceName } from "./app-icons.js";
import { accountRowHtml } from "./account.js";
import { account, resetTracking, signOut } from "../features/sync.js";
import { linkRow, openPage, refreshPage, segmented, toggleRow } from "./router.js";
import { FONTS, applyAppearance } from "../ui/appearance.js";
import { confirmSheet, enhanceSelects, selectField } from "../ui/dialogs.js";
import { copy, render } from "../ui/list.js";

export function settingsPage(root) {
  const bio = biometricAvailable();
  // Rows for features turned off in data/app.config.json are left out.
  const show = (on, html) => on ? html : "";
  root.innerHTML = `
    ${show(FEATURES.sync, `<h3 class="settings-label">Account</h3>
    <div class="settings-group">${accountRowHtml()}</div>`)}

    <h3 class="settings-label">Security</h3>
    <div class="settings-group">
      ${show(FEATURES.biometricUnlock, toggleRow("biometric", "Biometric unlock", bio ? `Unlock ${esc(APP.name)} with your fingerprint, face or screen lock.` : "Available in the Android app.", { disabled: !bio }))}
      ${toggleRow("hidden", "Hide codes", "Show dots until you tap a code.")}
      ${toggleRow("autoHideOnBackground", "Hide codes when you leave", "Codes are hidden again when you switch apps.")}
      ${show(FEATURES.blockScreenshots, toggleRow("screenshotProtection", "Block screenshots", P.PrivacyScreen ? `Hide ${esc(APP.name)} in screenshots and the app switcher.` : "Available in the Android app.", { disabled: !P.PrivacyScreen }))}
      <div class="setting-row info-row">${icon("lock")}<span><strong>${secure() ? "Keys are encrypted" : "Encryption"}</strong>
        <small>${secure() ? "Stored with AES-256, using a key kept in your phone's secure hardware (Android Keystore)." : "In the Android app your keys are encrypted on the device. This browser preview stores them unencrypted."}</small></span></div>
    </div>

    <h3 class="settings-label">Appearance</h3>
    <div class="settings-group">
      <div class="setting-row stacked"><span><strong>Theme</strong></span>${segmented("theme", [["system", "System"], ["light", "Light"], ["dark", "Dark"]])}</div>
      <div class="setting-row stacked"><span><strong>Font</strong></span>
        ${selectField("font", Object.entries(FONTS).map(([value, f]) => ({ value, label: f.label, note: f.note })), S.font)}</div>
      ${show(FEATURES.appIcons, linkRow("icons", "grid", "App icon", iconChoiceName()))}
      ${toggleRow("haptics", "Haptic feedback", "Vibrate lightly when you copy or tap.")}
    </div>

    <h3 class="settings-label">Organize</h3>
    <div class="settings-group">
      ${linkRow("categories", "grid", "Categories", `${S.groups.length} categor${S.groups.length === 1 ? "y" : "ies"}`)}
      <div class="setting-row stacked"><span><strong>Sort accounts</strong></span>${segmented("sort", [["manual", "Order added"], ["az", "A–Z"]])}</div>
    </div>

    <h3 class="settings-label">Data</h3>
    <div class="settings-group">
      ${show(FEATURES.import, linkRow("import", "upload", "Import codes", "Google Authenticator, Aegis, files or links"))}
      ${show(FEATURES.export, linkRow("export", "download", "Export codes", "Backup file or links for other apps"))}
      ${linkRow("erase", "trash", "Erase all data", "", "danger")}
    </div>

    <div class="settings-group">${linkRow("about", "shield", "Privacy &amp; legal")}</div>
    <p class="version">${esc(APP.name)} ${esc(APP_VERSION)}</p>`;

  enhanceSelects(root, (key, value) => { S[key] = value; save(); applyAppearance(); });
  root.querySelectorAll("[data-seg]").forEach(b => b.addEventListener("click", () => {
    const key = b.dataset.seg;
    S[key] = b.dataset.value; save(); applyAppearance(); render(); haptic();
    root.querySelectorAll(`[data-seg="${key}"]`).forEach(x => x.setAttribute("aria-checked", x === b));
  }));
  root.querySelectorAll("[data-setting]").forEach(control => control.addEventListener("change", async () => {
    const key = control.dataset.setting, value = control.checked;
    if (key === "screenshotProtection") {
      try { await setScreenshotProtection(value); }
      catch (error) { control.checked = S[key]; toast("Couldn't change screenshot protection"); console.error(error); return; }
    }
    if (key === "biometric" && value) {
      // Prove it works before turning it on, so nobody locks themselves out.
      if (!(await authenticate("Turn on biometric unlock"))) { control.checked = false; return; }
    }
    S[key] = value;
    if (key === "hidden") revealed.clear();
    save(); render(); haptic();
    if (key === "autoHideOnBackground" && value && document.hidden) maskCodes();
  }));
  root.querySelectorAll("[data-action]").forEach(b => b.addEventListener("click", () => {
    const action = b.dataset.action;
    if (action === "account") openPage("account");
    if (action === "categories") openPage("categories");
    if (action === "icons") openPage("icons");
    if (action === "about") openPage("about");
    if (action === "import") importSheet();
    if (action === "export") exportSheet();
    if (action === "erase") confirmSheet("Erase all data?",
      "This permanently removes every account, category and setting from this device. You'll be signed out, and your synced copy (if any) is kept. Export a backup first if you need one.",
      async () => {
        if (account.user) await signOut(); // never sync an erase as deletions
        await eraseStorage();
        Object.assign(S, structuredClone(DEFAULTS));
        resetTracking();
        ui.filter = "all"; ui.query = ""; $("#search").value = "";
        applyAppearance(); applyScreenshotProtection();
        render(true); refreshPage(); toast("All data erased");
      }, "Erase");
  }));
}
