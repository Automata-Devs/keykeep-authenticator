// Screenshot blocking, biometric lock and hiding codes when leaving the app.
import { FEATURES, TIMINGS } from "../core/config.js";
import { $, sheet, toast } from "../core/dom.js";
import { t } from "../core/i18n.js";
import { unlockLimit, waitText } from "../core/ratelimit.js";
import { P } from "../core/platform.js";
import { S, revealed, ui } from "../core/state.js";
import { applySeasonalIcon } from "../pages/app-icons.js";
import { render, tick } from "../ui/list.js";
import { account, syncNow } from "./sync.js";
import { autoCheckForUpdate, showPendingUpdate } from "./updates.js";
import { showPendingLegal } from "./legal.js";

/* ---------- security: screenshots + biometric lock ---------- */
export async function setScreenshotProtection(on) {
  if (!P.PrivacyScreen) return;
  await P.PrivacyScreen.setEnabled({ enabled: on });
}
export async function applyScreenshotProtection() {
  try { await setScreenshotProtection(FEATURES.blockScreenshots && S.screenshotProtection !== false); }
  catch (error) { console.error("Could not apply Android screenshot protection.", error); }
}

export async function authenticate(reason) {
  const B = P.BiometricAuthNative;
  if (!B) return false;
  // limits.unlockTriesBeforeWait failed attempts, then a growing wait (cancelling doesn't count).
  const limit = unlockLimit(), wait = limit.wait();
  if (wait) { toast(t("security.tooManyAttempts", { wait: waitText(wait) })); return false; }
  try {
    const status = await B.checkBiometry();
    if (!status.isAvailable && !status.deviceIsSecure) {
      toast(t("security.setUpLock"));
      return false;
    }
    ui.authenticating = true;
    // Android already shows the app icon and name above the title.
    await B.internalAuthenticate({ reason, androidTitle: t("security.verifyTitle"), allowDeviceCredential: true });
    limit.reset();
    return true;
  } catch (error) {
    if (!/cancel/i.test(error?.code || error?.message || "")) {
      const next = limit.fail();
      toast(next ? t("security.tooManyAttempts", { wait: waitText(next) }) : t("security.notVerified"));
    }
    return false;
  } finally {
    ui.authenticating = false;
  }
}

export const LOCK_AFTER_MS = TIMINGS.autoLockAfter;

/** Biometric unlock is offered (feature on in the config, and the phone supports it). */
export const biometricAvailable = () => FEATURES.biometricUnlock && !!P.BiometricAuthNative;
/** Biometric unlock is offered and the user turned it on. */
export const biometricActive = () => biometricAvailable() && !!S.biometric;

export function showLock() {
  ui.locked = true;
  $("#lock").hidden = false;
  document.body.classList.add("is-locked");
}
export async function unlock() {
  if (await authenticate(t("security.unlockReason"))) {
    ui.locked = false;
    $("#lock").classList.add("leaving");
    document.body.classList.remove("is-locked");
    render(true); // play the cards' entrance animation now that they're visible
    showPendingLegal();
    showPendingUpdate();
    setTimeout(() => { $("#lock").hidden = true; $("#lock").classList.remove("leaving"); }, 300);
  }
}

export function maskCodes() {
  revealed.clear();
  if (S.autoHideOnBackground) ui.awayMasked = true;
  tick();
}

export function onLeave() {
  ui.backgroundedAt = Date.now();
  revealed.clear();
  if (S.autoHideOnBackground) ui.awayMasked = true;
  tick();
}
export function onReturn() {
  // Re-lock after timings.autoLockAfterSeconds away (the fingerprint prompt, scanner and share sheet also pause the app briefly).
  if (biometricActive() && !ui.authenticating && !ui.locked && ui.backgroundedAt && Date.now() - ui.backgroundedAt > LOCK_AFTER_MS) {
    showLock(); unlock();
  }
  ui.backgroundedAt = 0;
  applySeasonalIcon();
  autoCheckForUpdate(); // asks GitHub at most every updates.checkEveryMinutes
  if (account.user && !account.needsPassword) syncNow();
  tick();
}

export function initSecurity() {
  $("#unlockBtn").addEventListener("click", unlock);
}
