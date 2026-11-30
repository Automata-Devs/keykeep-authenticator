// Screenshot blocking, biometric lock and hiding codes when leaving the app.
import { APP, FEATURES, TIMINGS } from "../core/config.js";
import { $, sheet, toast } from "../core/dom.js";
import { P } from "../core/platform.js";
import { S, revealed, ui } from "../core/state.js";
import { applySeasonalIcon } from "../pages/app-icons.js";
import { tick } from "../ui/list.js";
import { account, syncNow } from "./sync.js";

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
  try {
    const status = await B.checkBiometry();
    if (!status.isAvailable && !status.deviceIsSecure) {
      toast("Set up a fingerprint, face or screen lock on your phone first");
      return false;
    }
    ui.authenticating = true;
    await B.internalAuthenticate({ reason, androidTitle: APP.name, allowDeviceCredential: true });
    return true;
  } catch (error) {
    if (!/cancel/i.test(error?.code || error?.message || "")) toast("Couldn't verify it's you");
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
  if (await authenticate(`Unlock ${APP.name}`)) {
    ui.locked = false;
    $("#lock").classList.add("leaving");
    document.body.classList.remove("is-locked");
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
  if (account.user && !account.needsPassword) syncNow();
  tick();
}

export function initSecurity() {
  $("#unlockBtn").addEventListener("click", unlock);
}
