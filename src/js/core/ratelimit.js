// Rate limits. Counts are kept on the device (localStorage) so they survive restarting the app.
// The numbers come from "limits" in data/app.config.json.
import { CONFIG } from "./config.js";
import { t } from "./i18n.js";

export const LIMITS = CONFIG.limits;
const STORE = "keykeep.limits";
const read = () => { try { return JSON.parse(localStorage.getItem(STORE)) || {}; } catch { return {}; } };
const write = state => { try { localStorage.setItem(STORE, JSON.stringify(state)); } catch {} };

/**
 * At most `max` events per `windowMs`. Records the event and returns 0 when it's allowed;
 * otherwise records nothing and returns how many milliseconds to wait.
 */
export function take(name, max, windowMs) {
  const state = read(), now = Date.now();
  const times = (state[name] || []).filter(t => now - t < windowMs);
  if (times.length >= max) { state[name] = times; write(state); return times[0] + windowMs - now; }
  times.push(now);
  state[name] = times;
  write(state);
  return 0;
}

/**
 * Growing wait after repeated failures (wrong passwords, failed unlocks): the first `free` failures
 * cost nothing, then the wait is baseMs, 2 × baseMs, 4 × baseMs … up to maxMs. Success resets it.
 */
export function backoff(name, { free, baseMs, maxMs }) {
  const key = "backoff:" + name;
  return {
    /** Milliseconds until the next try is allowed (0 = now). */
    wait() { return Math.max(0, (read()[key]?.until || 0) - Date.now()); },
    /** Records a failure and returns the new wait. */
    fail() {
      const state = read(), entry = state[key] || { fails: 0, until: 0 };
      entry.fails++;
      if (entry.fails >= free) entry.until = Date.now() + Math.min(maxMs, baseMs * 2 ** (entry.fails - free));
      state[key] = entry;
      write(state);
      return Math.max(0, entry.until - Date.now());
    },
    reset() { const state = read(); delete state[key]; write(state); }
  };
}

/** "45 s" or "3 min", for messages. */
export function waitText(ms) {
  const s = Math.ceil(ms / 1000);
  return s < 60 ? t("time.seconds", { count: s }) : t("time.minutes", { count: Math.ceil(s / 60) });
}

const MIN = 60 * 1000;
export const passwordLimit = () => backoff("password", { free: LIMITS.passwordTriesBeforeWait, baseMs: LIMITS.passwordWaitSeconds * 1000, maxMs: LIMITS.passwordMaxWaitMinutes * MIN });
export const unlockLimit = () => backoff("unlock", { free: LIMITS.unlockTriesBeforeWait, baseMs: LIMITS.unlockWaitSeconds * 1000, maxMs: LIMITS.unlockMaxWaitMinutes * MIN });
export const takeNewAccount = () => take("new-account", LIMITS.newAccountsPerMinute, MIN);
export const takeImport = () => take("import", LIMITS.importsPerMinute, MIN);
export const takeSync = () => take("sync", LIMITS.syncsPerMinute, MIN);
export const takeResetEmail = () => take("reset-email", LIMITS.resetEmailsPerHour, 60 * MIN);
export const takeManualUpdateCheck = () => take("update-check", LIMITS.manualUpdateChecksPerMinute, MIN);
