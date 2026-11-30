// "Check for updates": compares this version with the latest GitHub release and, in the Android
// app, downloads and installs the new APK (checked against the SHA-256 that GitHub publishes).
// Settings: "updates" and features.updates in data/app.config.json.
import { APP, CONFIG, FEATURES } from "../core/config.js";
import { esc, toast } from "../core/dom.js";
import { t } from "../core/i18n.js";
import { icon } from "../core/icons.js";
import { P } from "../core/platform.js";
import { takeManualUpdateCheck, waitText } from "../core/ratelimit.js";
import { closeSheet, openSheet } from "../ui/dialogs.js";

const T = (key, vars) => esc(t(key, vars));
const CHECKED_AT = "keykeep.updateCheckedAt";
const NOTIFIED = "keykeep.updateNotified";

/** The newest release found by the last check, if it is newer than this app. */
export const update = { available: null };
const listeners = new Set();
export const onUpdateChange = fn => listeners.add(fn);

/** -1, 0 or 1, comparing "1.2.3" style versions (a leading "v" is ignored). */
export function compareVersions(a, b) {
  const parts = v => String(v).replace(/^v/i, "").split("-")[0].split(".").map(n => parseInt(n, 10) || 0);
  const x = parts(a), y = parts(b);
  for (let i = 0; i < Math.max(x.length, y.length); i++) {
    if ((x[i] || 0) !== (y[i] || 0)) return (x[i] || 0) > (y[i] || 0) ? 1 : -1;
  }
  return 0;
}

/** Asks GitHub for the latest release. Returns { version, url, sha256, size, page, notes } or null. */
async function latestRelease() {
  const response = await fetch(`https://api.github.com/repos/${CONFIG.updates.githubRepo}/releases/latest`, {
    headers: { Accept: "application/vnd.github+json" }, cache: "no-store"
  });
  if (!response.ok) throw new Error(`GitHub answered ${response.status}`);
  const release = await response.json();
  const apk = (release.assets || []).find(a => /\.apk$/i.test(a.name));
  // GitHub publishes a SHA-256 per file; older releases only have it in the notes ("SHA-256: `…`").
  const sha256 = (apk?.digest || "").replace(/^sha256:/i, "") || release.body?.match(/SHA-256:\s*`([0-9a-f]{64})`/i)?.[1] || null;
  return {
    version: String(release.tag_name || "").replace(/^v/i, ""),
    url: apk?.browser_download_url || null,
    fileName: apk?.name || null,
    size: apk?.size || 0,
    sha256,
    page: release.html_url,
    notes: release.body || ""
  };
}

/** Checks for an update. Updates `update.available` and returns it (or null when up to date). */
export async function checkForUpdate() {
  const latest = await latestRelease();
  localStorage.setItem(CHECKED_AT, String(Date.now()));
  update.available = latest.version && compareVersions(latest.version, APP.version) > 0 ? latest : null;
  listeners.forEach(fn => { try { fn(); } catch {} });
  return update.available;
}

/** Quietly checks at most every updates.checkEveryHours; shows a short notice once per new version. */
export async function autoCheckForUpdate() {
  if (!FEATURES.updates) return;
  const last = Number(localStorage.getItem(CHECKED_AT)) || 0;
  if (Date.now() - last < CONFIG.updates.checkEveryHours * 3600 * 1000) return;
  try {
    const found = await checkForUpdate();
    if (found && localStorage.getItem(NOTIFIED) !== found.version) {
      localStorage.setItem(NOTIFIED, found.version);
      toast(t("update.availableToast", { version: found.version }), "info");
    }
  } catch (error) { console.warn("Update check failed.", error); }
}

/* ---------- release notes: the "What's new" part, as simple HTML ---------- */
function notesHtml(markdown) {
  const section = markdown.split(/\r?\n## /).find(s => /^what'?s (new|changed)/i.test(s.replace(/^## /, "")));
  if (!section) return "";
  const inline = s => esc(s.replace(/\*\*(.+?)\*\*/g, "$1").replace(/\[(.+?)\]\(.+?\)/g, "$1").replace(/`(.+?)`/g, "$1"));
  const lines = section.split(/\r?\n/).slice(1).map(l => l.trim()).filter(Boolean);
  let html = "", inList = false;
  for (const line of lines) {
    const bullet = line.match(/^[-*]\s+(.*)/);
    if (bullet && !inList) { html += "<ul>"; inList = true; }
    if (!bullet && inList) { html += "</ul>"; inList = false; }
    if (bullet) html += `<li>${inline(bullet[1])}</li>`;
    else if (/^#{3,}\s/.test(line)) html += `<strong>${inline(line.replace(/^#+\s*/, ""))}</strong>`;
    else if (!/^!\[/.test(line)) html += `<p>${inline(line)}</p>`;
  }
  return html + (inList ? "</ul>" : "");
}

/* ---------- the "Check for updates" sheet ---------- */
export async function updateSheet() {
  const wait = takeManualUpdateCheck();
  if (wait) { toast(t("update.waitBeforeCheck", { wait: waitText(wait) })); return; }
  openSheet(`<h2>${T("update.check")}</h2><p class="sub">${T("update.checking")}</p>`);
  let found;
  try { found = await checkForUpdate(); }
  catch (error) {
    console.warn("Update check failed.", error);
    openSheet(`<h2>${T("update.check")}</h2><p class="sub">${T("update.offline")}</p>
      <div class="btns"><button class="btn" data-close>${T("common.close")}</button></div>`, root => root.querySelector("[data-close]").onclick = closeSheet);
    return;
  }
  if (!found) {
    openSheet(`<div class="update-hero">${icon("check")}<h2>${T("update.upToDate")}</h2><p class="sub">${T("update.latest", { version: APP.version })}</p></div>
      <div class="btns"><button class="btn primary" data-close>${T("common.ok")}</button></div>`, root => root.querySelector("[data-close]").onclick = closeSheet);
    return;
  }
  const inApp = !!P.AppUpdate && !!found.url && !!found.sha256;
  const sizeMb = found.size ? ` · ${(found.size / 1048576).toFixed(1)} MB` : "";
  openSheet(`<h2>${T("update.available")}</h2>
    <p class="sub">${T("update.versionInfo", { version: found.version, current: APP.version })}${sizeMb}</p>
    <div class="update-notes">${notesHtml(found.notes) || `<p>${T("update.seeReleasePage")}</p>`}</div>
    <p class="update-progress" data-progress hidden></p>
    <div class="btns"><button class="btn" data-later>${T("update.later")}</button>
      <button class="btn primary" data-update>${inApp ? T("update.now") : T("update.openPage")}</button></div>`, root => {
    root.querySelector("[data-later]").onclick = closeSheet;
    root.querySelector("[data-update]").onclick = () => inApp ? install(found, root) : window.open(found.page, "_blank");
  });
}

async function install(release, root) {
  const button = root.querySelector("[data-update]"), progress = root.querySelector("[data-progress]");
  const { allowed } = await P.AppUpdate.canInstall();
  if (!allowed) {
    progress.hidden = false;
    progress.textContent = t("update.needsPermission");
    await P.AppUpdate.openInstallPermission();
    return;
  }
  button.disabled = true;
  progress.hidden = false;
  progress.textContent = t("update.downloading");
  const handle = await P.AppUpdate.addListener("downloadProgress", ({ percent }) => {
    if (percent >= 0) progress.textContent = t("update.downloadingPercent", { percent });
  });
  try {
    await P.AppUpdate.downloadAndInstall({ url: release.url, sha256: release.sha256, fileName: release.fileName });
    progress.textContent = t("update.finishInstall");
  } catch (error) {
    progress.textContent = error?.code === "checksum-mismatch"
      ? t("update.checksumMismatch")
      : t("update.downloadFailed");
    button.disabled = false;
  } finally {
    handle?.remove?.();
  }
}
