// Entry point: wires up events and starts the app.
import { TIMINGS } from "./core/config.js";
import { $, drawer, haptic, page, sheet, toast } from "./core/dom.js";
import { icon } from "./core/icons.js";
import { P, isNative } from "./core/platform.js";
import { DEFAULTS, S, STORE, byId, loadState, revealed, save, secure, ui } from "./core/state.js";
import { accountSheet, actionSheet, groupSheet } from "./features/accounts.js";
import { applyScreenshotProtection, biometricActive, initSecurity, onLeave, onReturn, showLock, unlock } from "./features/security.js";
import { initTransfer } from "./features/transfer.js";
import { checkAnnouncement } from "./features/announcement.js";
import { checkLegal } from "./features/legal.js";
import { checkForUpdate, onUpdateChange, restoreFoundUpdate, showUpdateModal, startUpdateChecks, update } from "./features/updates.js";
import { t } from "./core/i18n.js";
import { FEATURES } from "./core/config.js";
import { takeManualUpdateCheck } from "./core/ratelimit.js";
import { initPullToRefresh } from "./ui/pull.js";
import { initOverscroll } from "./ui/overscroll.js";
import { loadAppIcons } from "./pages/app-icons.js";
import { closePage, initPages, openPage, refreshPage } from "./pages/router.js";
import { account, initSync, onAccountChange, syncNow } from "./features/sync.js";
import { FONTS, applyAppearance } from "./ui/appearance.js";
import { closeDrawer, closeSheet, initDialogs } from "./ui/dialogs.js";
import { scanOpen, stopScan } from "./features/scan.js";
import { openDrawer } from "./ui/drawer.js";
import { closeModal, modalOpen } from "./ui/modal.js";
import { animateBars, copy, render, tick } from "./ui/list.js";

/* ---------- events ---------- */

export async function init() {
  Object.assign(S, DEFAULTS, await loadState());
  if (!FONTS[S.font]) S.font = "system";
  applyAppearance();
  loadAppIcons();
  const locked = biometricActive();
  if (locked) showLock();
  render(!locked); // when locked, the cards' entrance animation plays after unlocking instead (see unlock())
  applyScreenshotProtection();
  setInterval(tick, 1000);
  requestAnimationFrame(animateBars);
  document.body.classList.add("ready");
  if (secure() && localStorage.getItem(STORE)) save(); // move old unencrypted data into encrypted storage
  if (ui.locked) unlock();
  // New install: show the quick guide once (people who already have accounts just get it marked as seen).
  if (!S.guideSeen) {
    S.guideSeen = true; save();
    if (!S.accounts.length) openPage("guide");
  }
  // Accounts & sync: re-render when synced data arrives; keep open account/settings pages current.
  await initSync({ onChange: () => render() });
  onAccountChange(() => { if (ui.currentPage === "account" || ui.currentPage === "settings") refreshPage(); });
  // A dot on the menu button while an update is waiting.
  const showUpdateDot = () => $("#menuBtn").classList.toggle("has-update", !!update.available);
  onUpdateChange(() => { showUpdateDot(); if (ui.currentPage === "settings") refreshPage(); });
  await checkLegal(); // before update checks, so an update window doesn't replace it
  await checkAnnouncement();
  restoreFoundUpdate();
  startUpdateChecks();
}

export function initEvents() {
  $("#list").addEventListener("click", e => {
    const head = e.target.closest(".folder-head");
    if (head) {
      // Toggle in place (no re-render) so the fold animates smoothly.
      const folder = head.parentElement, id = folder.dataset.folder;
      const open = folder.classList.toggle("open");
      head.setAttribute("aria-expanded", open);
      S.collapsed = open ? S.collapsed.filter(x => x !== id) : [...S.collapsed, id];
      save(); haptic();
      return;
    }
    const li = e.target.closest(".card");
    if (!li) return;
    const a = byId(li.dataset.id);
    if (e.target.closest("[data-more]")) return actionSheet(a);
    if (ui.awayMasked && !S.hidden) { ui.awayMasked = false; tick(); return; } // codes were hidden because you left the app
    if (S.hidden && !revealed.has(a.id)) { revealed.add(a.id); tick(); setTimeout(() => { revealed.delete(a.id); tick(); }, TIMINGS.revealCodeFor); return; }
    copy(a);
  });
  $("#list").addEventListener("contextmenu", e => {
    const li = e.target.closest(".card");
    if (li) { e.preventDefault(); actionSheet(byId(li.dataset.id)); }
  });
  $("#chips").addEventListener("click", e => {
    if (e.target.closest("#newGroup")) return groupSheet();
    const chip = e.target.closest("[data-filter]");
    if (!chip) return;
    ui.filter = chip.dataset.filter; haptic(); render(true);
  });
  $("#search").addEventListener("input", e => { ui.query = e.target.value; render(); });
  $("#fab").addEventListener("click", () => accountSheet());
  $("#menuBtn").addEventListener("click", openDrawer);
  $("#searchBar").addEventListener("click", e => { if (!e.target.closest("button")) $("#search").focus(); });
  // Leaving the app also closes the scanner, so it never stays open over the lock screen.
  document.addEventListener("visibilitychange", () => document.hidden ? (stopScan(), onLeave()) : onReturn());

  // Android back button: close dialog → page → search/filter → leave app.
  P.App?.addListener("backButton", () => {
    if (ui.locked) return P.App.minimizeApp();
    if (scanOpen()) return stopScan();
    if (modalOpen()) return closeModal();
    if (sheet.open) return closeSheet();
    if (drawer.open) return closeDrawer();
    if (ui.currentPage) return closePage();
    if (ui.query) { ui.query = $("#search").value = ""; return render(true); }
    if (ui.filter !== "all") { ui.filter = "all"; return render(true); }
    P.App.minimizeApp();
  });
}

/* ---------- pull to refresh ---------- */
// New codes, a sync (when signed in) and an update check (within limits.manualUpdateChecksPerMinute).
// Silent, unless the sync fails or a new version turns up.
async function refresh() {
  render();
  await tick();
  if (account.user && !account.needsPassword) {
    await syncNow();
    if (account.error) toast(t("sync.couldntSync"), "error");
  }
  if (FEATURES.updates && !takeManualUpdateCheck()) {
    try {
      const found = await checkForUpdate();
      if (found) showUpdateModal(found);
    } catch (error) { console.warn("Update check failed.", error); }
  }
}

// ---------- start ----------
document.querySelectorAll("[data-icon]").forEach(el => (el.outerHTML = icon(el.dataset.icon)));
initDialogs();
initPages();
initSecurity();
initTransfer();
initEvents();
initPullToRefresh(refresh);
initOverscroll({ skipList: () => ui.locked || !!ui.currentPage || sheet.open || drawer.open || modalOpen() });
init();

if (!isNative && "serviceWorker" in navigator && location.protocol !== "file:") navigator.serviceWorker.register("sw.js").catch(() => {});
