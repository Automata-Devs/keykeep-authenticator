// App configuration, read once at startup from data/app.config.json.
// See "Configuration" in README.md for what every setting does.
//
// The values below are only used when the file is missing or a setting is left out or has
// the wrong type, so a broken config never stops the app from opening.
const FALLBACK = {
  app: { name: "Keykeep", id: "com.keykeep.authenticator", version: "unknown", versionCode: 0 },
  timings: {
    autoLockAfterSeconds: 10,
    revealCodeForSeconds: 15,
    toastSeconds: 2.6,
    syncUploadDelaySeconds: 1.5,
    forgetDeletionsAfterDays: 120,
    scanRepeatCooldownSeconds: 1.5
  },
  defaults: {
    theme: "system",
    font: "system",
    sort: "manual",
    haptics: true,
    hideCodes: false,
    hideCodesWhenLeaving: true,
    blockScreenshots: true,
    language: "system",
    appIcon: "default"
  },
  features: {
    sync: true,
    biometricUnlock: true,
    blockScreenshots: true,
    import: true,
    export: true,
    appIcons: true,
    updates: true,
    pullToRefresh: true
  },
  limits: {
    newAccountsPerMinute: 20,
    importsPerMinute: 5,
    maxAccountsPerImport: 500,
    passwordTriesBeforeWait: 5,
    passwordWaitSeconds: 30,
    passwordMaxWaitMinutes: 15,
    resetEmailsPerHour: 3,
    unlockTriesBeforeWait: 5,
    unlockWaitSeconds: 30,
    unlockMaxWaitMinutes: 5,
    syncsPerMinute: 6,
    manualUpdateChecksPerMinute: 3
  },
  updates: {
    githubRepo: "Automata-Devs/keykeep-authenticator",
    checkEveryMinutes: 30,
    remindAfterHours: 24
  }
};

// Settings that only accept one of a fixed list of values.
const CHOICES = {
  "defaults.theme": ["system", "light", "dark"],
  "defaults.sort": ["manual", "az"]
};

async function readFile() {
  try {
    const response = await fetch("data/app.config.json", { cache: "no-store" });
    if (!response.ok) throw new Error(`HTTP ${response.status}`);
    return await response.json();
  } catch (error) {
    console.warn("Could not read data/app.config.json, using built-in settings.", error);
    return {};
  }
}

function merge(file) {
  const result = structuredClone(FALLBACK);
  for (const [section, values] of Object.entries(FALLBACK)) {
    const given = file?.[section];
    if (!given || typeof given !== "object") continue;
    for (const [key, fallback] of Object.entries(values)) {
      const value = given[key], name = `${section}.${key}`;
      if (value === undefined) continue;
      const ok = typeof value === typeof fallback
        && (typeof value !== "number" || (Number.isFinite(value) && value >= 0))
        && (!CHOICES[name] || CHOICES[name].includes(value));
      if (ok) result[section][key] = value;
      else console.warn(`Ignoring invalid ${name} in app.config.json:`, value);
    }
  }
  return result;
}

export const CONFIG = merge(await readFile());
export const APP = CONFIG.app;
export const FEATURES = CONFIG.features;

// Timings converted to milliseconds, ready for setTimeout and Date.now() comparisons.
const t = CONFIG.timings;
export const TIMINGS = {
  autoLockAfter: t.autoLockAfterSeconds * 1000,
  revealCodeFor: t.revealCodeForSeconds * 1000,
  toast: t.toastSeconds * 1000,
  syncUploadDelay: t.syncUploadDelaySeconds * 1000,
  forgetDeletionsAfter: t.forgetDeletionsAfterDays * 24 * 60 * 60 * 1000,
  scanRepeatCooldown: t.scanRepeatCooldownSeconds * 1000
};
