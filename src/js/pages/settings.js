// Settings page.
import { APP, FEATURES } from "../core/config.js";
import { $, esc, haptic, toast } from "../core/dom.js";
import { LANGUAGES, languageChoice, setLanguage, systemLanguage, t } from "../core/i18n.js";
import { icon } from "../core/icons.js";
import { P } from "../core/platform.js";
import { APP_VERSION, DEFAULTS, S, eraseStorage, revealed, save, secure, ui } from "../core/state.js";
import { applyScreenshotProtection, authenticate, biometricAvailable, maskCodes, setScreenshotProtection } from "../features/security.js";
import { exportSheet, importSheet } from "../features/transfer.js";
import { update, updateSheet } from "../features/updates.js";
import { currentIconTile, iconChoiceName } from "./app-icons.js";
import { accountRowHtml } from "./account.js";
import { account, resetTracking, signOut } from "../features/sync.js";
import { linkRow, openPage, refreshPage, segmented, toggleRow } from "./router.js";
import { FONTS, applyAppearance, fontLabel } from "../ui/appearance.js";
import { confirmSheet, enhanceSelects, selectField } from "../ui/dialogs.js";
import { render } from "../ui/list.js";

const T = (key, vars) => esc(t(key, vars));

export function settingsPage(root) {
  const bio = biometricAvailable();
  // Rows for features turned off in data/app.config.json are left out.
  const show = (on, html) => on ? html : "";
  const languages = [
    { value: "system", label: t("settings.languageSystem", { name: LANGUAGES[systemLanguage()] }) },
    ...Object.entries(LANGUAGES).map(([value, label]) => ({ value, label }))
  ];
  root.innerHTML = `
    ${show(FEATURES.sync, `<h3 class="settings-label">${T("settings.account")}</h3>
    <div class="settings-group">${accountRowHtml()}</div>`)}

    <h3 class="settings-label">${T("settings.security")}</h3>
    <div class="settings-group">
      ${show(FEATURES.biometricUnlock, toggleRow("biometric", T("settings.biometric"), bio ? T("settings.biometricNote") : T("common.androidOnly"), { disabled: !bio }))}
      ${toggleRow("hidden", T("settings.hideCodes"), T("settings.hideCodesNote"))}
      ${toggleRow("autoHideOnBackground", T("settings.hideOnLeave"), T("settings.hideOnLeaveNote"))}
      ${show(FEATURES.blockScreenshots, toggleRow("screenshotProtection", T("settings.screenshots"), P.PrivacyScreen ? T("settings.screenshotsNote") : T("common.androidOnly"), { disabled: !P.PrivacyScreen }))}
      <div class="setting-row info-row">${icon("lock")}<span><strong>${secure() ? T("settings.encrypted") : T("settings.encryption")}</strong>
        <small>${secure() ? T("settings.encryptedNote") : T("settings.encryptionPreview")}</small></span></div>
    </div>

    <h3 class="settings-label">${T("settings.appearance")}</h3>
    <div class="settings-group">
      <div class="setting-row stacked"><span><strong>${T("settings.theme")}</strong></span>${segmented("theme", [["system", T("settings.themeSystem")], ["light", T("settings.themeLight")], ["dark", T("settings.themeDark")]])}</div>
      <div class="setting-row stacked"><span><strong>${T("settings.language")}</strong></span>
        ${selectField("language", languages, languageChoice())}</div>
      <div class="setting-row stacked"><span><strong>${T("settings.font")}</strong></span>
        ${selectField("font", Object.entries(FONTS).map(([value, f]) => ({ value, label: fontLabel(f), note: t(f.note), font: f.family })), S.font)}</div>
      ${show(FEATURES.appIcons, linkRow("icons", `<span class="i app-icon-preview">${currentIconTile()}</span>`, T("settings.appIcon"), esc(iconChoiceName())))}
      ${toggleRow("haptics", T("settings.haptics"), T("settings.hapticsNote"))}
    </div>

    <h3 class="settings-label">${T("settings.organize")}</h3>
    <div class="settings-group">
      ${linkRow("categories", "category", T("settings.categories"), T("settings.categoryCount", { count: S.groups.length }))}
      <div class="setting-row stacked"><span><strong>${T("settings.sort")}</strong></span>${segmented("sort", [["manual", T("settings.sortManual")], ["az", T("settings.sortAz")]])}</div>
    </div>

    <h3 class="settings-label">${T("settings.data")}</h3>
    <div class="settings-group">
      ${show(FEATURES.import, linkRow("import", "import", T("settings.import"), T("settings.importNote")))}
      ${show(FEATURES.export, linkRow("export", "export", T("settings.export"), T("settings.exportNote")))}
      ${linkRow("erase", "trash", T("settings.erase"), "", "danger")}
    </div>

    <div class="settings-group">
      ${linkRow("guide", "guide", T("settings.guide"), T("settings.guideNote"))}
      ${show(FEATURES.updates, linkRow("update", "update", update.available ? T("update.updateTo", { version: update.available.version }) : T("update.check"), T("update.youHave", { version: APP_VERSION })))}
      ${linkRow("about", "shield", T("settings.legal"))}
    </div>
    <p class="version">${esc(APP.name)} ${esc(APP_VERSION)}</p>`;

  enhanceSelects(root, async (key, value) => {
    if (key === "language") {
      await setLanguage(value);
      render(true); refreshPage(); haptic();
      return;
    }
    S[key] = value; save(); applyAppearance();
  });
  root.querySelectorAll("[data-seg]").forEach(b => b.addEventListener("click", () => {
    const key = b.dataset.seg;
    S[key] = b.dataset.value; save(); applyAppearance(); render(); haptic();
    root.querySelectorAll(`[data-seg="${key}"]`).forEach(x => x.setAttribute("aria-checked", x === b));
  }));
  root.querySelectorAll("[data-setting]").forEach(control => control.addEventListener("change", async () => {
    const key = control.dataset.setting, value = control.checked;
    if (key === "screenshotProtection") {
      try { await setScreenshotProtection(value); }
      catch (error) { control.checked = S[key]; toast(t("settings.screenshotsFailed")); console.error(error); return; }
    }
    if (key === "biometric" && value) {
      // Prove it works before turning it on, so nobody locks themselves out.
      if (!(await authenticate(t("settings.biometricReason")))) { control.checked = false; return; }
    }
    S[key] = value;
    if (key === "hidden") revealed.clear();
    save(); render(); haptic();
    if (key === "autoHideOnBackground" && value && document.hidden) maskCodes();
  }));
  root.querySelectorAll("[data-action]").forEach(b => b.addEventListener("click", () => {
    const action = b.dataset.action;
    if (["account", "categories", "icons", "about", "guide"].includes(action)) openPage(action);
    if (action === "update") updateSheet();
    if (action === "import") importSheet();
    if (action === "export") exportSheet();
    if (action === "erase") confirmSheet(t("settings.eraseTitle"), t("settings.eraseText"), async () => {
      if (account.user) await signOut(); // never sync an erase as deletions
      await eraseStorage();
      Object.assign(S, structuredClone(DEFAULTS));
      resetTracking();
      ui.filter = "all"; ui.query = ""; $("#search").value = "";
      applyAppearance(); applyScreenshotProtection();
      render(true); refreshPage(); toast(t("settings.erased"));
    }, t("settings.eraseButton"));
  }));
}
