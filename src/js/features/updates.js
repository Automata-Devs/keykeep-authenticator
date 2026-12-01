// "Check for updates": compares this version with the latest GitHub release and, in the Android
// app, downloads and installs the new APK (checked against the SHA-256 that GitHub publishes).
// Settings: "updates" and features.updates in data/app.config.json.
import { APP, CONFIG, FEATURES } from "../core/config.js";
import { esc, toast } from "../core/dom.js";
import { t } from "../core/i18n.js";
import { icon } from "../core/icons.js";
import { P } from "../core/platform.js";
import { takeManualUpdateCheck, waitText } from "../core/ratelimit.js";
import { ui } from "../core/state.js";
import { modalOpen, openModal } from "../ui/modal.js";

const T = (key, vars) => esc(t(key, vars));
const CHECKED_AT = "keykeep.updateCheckedAt";
const FOUND = "keykeep.updateFound";     // the last release found, so it is known again after a restart
const SNOOZED = "keykeep.updateSnoozed"; // { version, until }: "Later" was tapped
const NOTIFIED = "keykeep.updateNotificationSent";
const PERMISSION_REQUESTED = "keykeep.updateNotificationPermissionRequested";
const UPDATE_NOTIFICATION_ID = 6622;

/** The newest release found by the last check, if it is newer than this app. */
export const update = { available: null };
const listeners = new Set();
export const onUpdateChange = fn => listeners.add(fn);
const notifyListeners = () => listeners.forEach(fn => { try { fn(); } catch {} });
const readJson = key => { try { return JSON.parse(localStorage.getItem(key)); } catch { return null; } };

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
  setAvailable(latest.version && compareVersions(latest.version, APP.version) > 0 ? latest : null);
  if (update.available) await sendUpdateNotification(update.available);
  return update.available;
}

async function sendUpdateNotification(release) {
  const notifications = P.LocalNotifications;
  if (!notifications || localStorage.getItem(NOTIFIED) === release.version) return;
  try {
    let permission = await notifications.checkPermissions();
    if (permission.display !== "granted" && localStorage.getItem(PERMISSION_REQUESTED) !== release.version) {
      permission = await notifications.requestPermissions();
      localStorage.setItem(PERMISSION_REQUESTED, release.version);
    }
    if (permission.display !== "granted") return;
    await notifications.schedule({
      notifications: [{
        id: UPDATE_NOTIFICATION_ID,
        title: t("update.available"),
        body: t("update.versionInfo", { version: release.version, current: APP.version }),
        schedule: { at: new Date(Date.now() + 1000) },
        isExactNotification: false,
        autoCancel: true,
        extra: { type: "update-available", version: release.version }
      }]
    });
    localStorage.setItem(NOTIFIED, release.version);
  } catch (error) {
    console.warn("Could not send update notification.", error);
  }
}

function setAvailable(release) {
  update.available = release;
  if (release) localStorage.setItem(FOUND, JSON.stringify(release));
  else {
    localStorage.removeItem(FOUND);
    clearUpdateNotification();
  }
  notifyListeners();
}

function clearUpdateNotification() {
  const notifications = P.LocalNotifications;
  if (!notifications) return;
  Promise.all([
    notifications.cancel({ notifications: [{ id: UPDATE_NOTIFICATION_ID }] }),
    notifications.removeDeliveredNotificationsById({ ids: [UPDATE_NOTIFICATION_ID] })
  ]).catch(error => console.warn("Could not clear the update notification.", error));
}

/** At startup: an update found earlier (and not installed yet) is still available. */
export function restoreFoundUpdate() {
  const saved = readJson(FOUND);
  if (saved?.version && compareVersions(saved.version, APP.version) > 0) setAvailable(saved);
  else if (saved || update.available) setAvailable(null); // installed meanwhile
}

/**
 * Automatic check: when the app opens, when you come back to it, and every updates.checkEveryMinutes
 * while it is open (GitHub is asked at most that often). When an update is available, the
 * "Update available" window opens — again after updates.remindAfterHours if you tapped Later.
 */
export async function autoCheckForUpdate() {
  if (!FEATURES.updates) return;
  const last = Number(localStorage.getItem(CHECKED_AT)) || 0;
  if (Date.now() - last >= CONFIG.updates.checkEveryMinutes * 60 * 1000) {
    try { await checkForUpdate(); }
    catch (error) { console.warn("Update check failed.", error); }
  }
  remindAboutUpdate();
}

function remindAboutUpdate() {
  const release = update.available;
  if (!release) return;
  const snoozed = readJson(SNOOZED);
  if (snoozed?.version === release.version && Date.now() < snoozed.until) return;
  if (modalOpen()) return; // don't replace a question that is open; the next check reminds again
  showUpdateModal(release);
}

let timer = null;
/** Keeps checking while the app is open. */
export function startUpdateChecks() {
  if (!FEATURES.updates || timer) return;
  timer = setInterval(autoCheckForUpdate, CONFIG.updates.checkEveryMinutes * 60 * 1000);
  autoCheckForUpdate();
}

let notificationActionsReady = false;
export function initUpdateNotificationActions() {
  const notifications = P.LocalNotifications;
  if (!notifications || notificationActionsReady) return;
  notificationActionsReady = true;
  notifications.addListener("localNotificationActionPerformed", ({ notification }) => {
    if (notification.extra?.type !== "update-available") return;
    const version = notification.extra?.version;
    const release = update.available?.version === version ? update.available : readJson(FOUND);
    if (version && release?.version === version && !modalOpen()) showUpdateModal(release);
  }).catch(error => {
    notificationActionsReady = false;
    console.warn("Could not listen for update notification actions.", error);
  });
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

/* ---------- update modals ---------- */
const installableInApp = release => !!P.AppUpdate && !!release?.url && !!release?.sha256;
const sizeText = release => release.size ? ` · ${(release.size / 1048576).toFixed(1)} MB` : "";
let pending = null; // found while the app was locked; shown after unlocking

/** "Update available": what's new, with Later and Update. Update downloads and installs it right away. */
export function showUpdateModal(release) {
  if (ui.locked) { pending = release; return; }
  openModal({
    icon: "update", title: t("update.available"),
    text: t("update.versionInfo", { version: release.version, current: APP.version }) + sizeText(release),
    html: `<div class="update-notes">${notesHtml(release.notes) || `<p>${T("update.seeReleasePage")}</p>`}</div>`,
    buttons: [
      { label: t("update.later"), value: false },
      { label: installableInApp(release) ? t("update.action") : t("update.openPage"), value: true, style: "primary" }
    ]
  }).done.then(go => {
    if (go) startUpdate(release);
    // Later (or closing the window): remind again after updates.remindAfterHours.
    else localStorage.setItem(SNOOZED, JSON.stringify({ version: release.version, until: Date.now() + CONFIG.updates.remindAfterHours * 3600 * 1000 }));
  });
}

/** Called after unlocking (security.js): shows an update that was found while the app was locked. */
export function showPendingUpdate() {
  if (pending) { const release = pending; pending = null; showUpdateModal(release); }
}

/**
 * One tap: downloads the new version and opens Android's installer, with the progress in a modal.
 * Without the in-app installer (browser preview, or a release without a checksum) it opens the download page.
 */
export function startUpdate(release = update.available) {
  if (!release) return updateSheet();
  if (!installableInApp(release)) { window.open(release.page, "_blank"); return; }
  openModal({
    icon: "update", title: t("update.updating", { version: release.version }),
    html: `<p class="update-progress center" data-progress>${T("update.downloading")}</p>`,
    buttons: [
      { label: t("common.close"), value: null },
      { label: t("update.now"), style: "primary", data: "update", hidden: true, onClick: m => { install(release, m.el); return false; } }
    ],
    onOpen: el => install(release, el)
  });
}

/* ---------- "Check for updates" (menu and Settings) ---------- */
export async function updateSheet() {
  const wait = takeManualUpdateCheck();
  if (wait) { toast(t("update.waitBeforeCheck", { wait: waitText(wait) })); return; }
  openModal({ icon: "update", title: t("update.check"), text: t("update.checking"), buttons: [{ label: t("common.close"), value: null }] });
  let found;
  try { found = await checkForUpdate(); }
  catch (error) {
    console.warn("Update check failed.", error);
    openModal({ icon: "alert", tone: "danger", title: t("update.check"), text: t("update.offline") });
    return;
  }
  if (!found) {
    openModal({ icon: "check", title: t("update.upToDate"), text: t("update.latest", { version: APP.version }) });
    return;
  }
  showUpdateModal(found);
}

async function install(release, root) {
  const button = root.querySelector("[data-update]"), progress = root.querySelector("[data-progress]");
  const { allowed } = await P.AppUpdate.canInstall();
  if (!allowed) {
    progress.hidden = false;
    progress.textContent = t("update.needsPermission");
    button.hidden = false; // tap again after allowing it
    await P.AppUpdate.openInstallPermission();
    return;
  }
  button.disabled = true;
  button.hidden = true;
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
    button.hidden = false; // try again
  } finally {
    handle?.remove?.();
  }
}
