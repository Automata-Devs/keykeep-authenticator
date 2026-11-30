// App state, shared UI state and storage (encrypted on Android).
import { APP, CONFIG } from "./config.js";
import { toast } from "./dom.js";
import { t } from "./i18n.js";
import { P } from "./platform.js";
import { copy } from "../ui/list.js";

export const STORE = "keykeep-v3";
export const APP_VERSION = APP.version; // set in data/app.config.json
export const demo = {
  groups: [],
  accounts: []
};

// Settings for a new install (and after "Erase all data"); see "defaults" in data/app.config.json.
const d = CONFIG.defaults;
export const DEFAULTS = {
  accounts: [], groups: [], hidden: d.hideCodes, sort: d.sort, collapsed: [],
  autoHideOnBackground: d.hideCodesWhenLeaving, screenshotProtection: d.blockScreenshots, theme: d.theme, haptics: d.haptics,
  font: d.font, biometric: false, tombstones: {}
};
export const S = structuredClone(DEFAULTS);

// UI state shared between modules.
export const ui = {
  filter: "all", query: "", currentPage: null,
  awayMasked: false, locked: false, authenticating: false, backgroundedAt: 0
};
export const revealed = new Set();
export const pendingMigrationBatches = new Map();
/* ---------- storage ----------
   Android: the whole state is encrypted with an AES key held in the Android Keystore
   (via @aparajita/capacitor-secure-storage). Browser preview: localStorage. */
export const SECURE_KEY = "keykeep.state";
export const secure = () => P.SecureStorage;

export async function loadState() {
  if (secure()) {
    try {
      const { data } = await secure().internalGetItem({ prefixedKey: SECURE_KEY });
      if (data) return typeof data === "string" ? JSON.parse(data) : data;
    } catch (error) {
      console.error("Could not read encrypted storage.", error);
    }
  }
  return load(); // first run, or migrating unencrypted data from an older version
}

export function load() {
  try {
    const v3 = JSON.parse(localStorage.getItem(STORE));
    if (v3) return v3;
    // Migrate from earlier versions.
    const old = JSON.parse(localStorage.getItem("keykeep-accounts"));
    if (Array.isArray(old)) {
      return {
        groups: [],
        accounts: old.map(a => {
          const [issuer, ...rest] = String(a.name).split(":");
          return { id: a.id, issuer: issuer.trim(), account: (rest.join(":") || a.detail || "").trim(), secret: a.secret, group: null };
        })
      };
    }
  } catch {}
  return structuredClone(demo);
}
// Functions called after every save (used by sync to track changes and upload).
export const saveHooks = [];

export let saveChain = Promise.resolve();
export function save() {
  for (const hook of saveHooks) hook();
  const json = JSON.stringify(S);
  if (secure()) {
    // Serialise writes so an older state never overwrites a newer one.
    saveChain = saveChain.then(() => secure().internalSetItem({ prefixedKey: SECURE_KEY, data: json }))
      .then(() => localStorage.removeItem(STORE)) // drop any old unencrypted copy
      .catch(error => { console.error("Could not write encrypted storage.", error); toast(t("common.saveFailed")); });
    return;
  }
  try { localStorage.setItem(STORE, json); } catch { toast(t("common.saveFailed")); }
}
export async function eraseStorage() {
  localStorage.removeItem(STORE);
  localStorage.removeItem("keykeep-accounts");
  if (secure()) await secure().internalRemoveItem({ prefixedKey: SECURE_KEY }).catch(() => {});
}

export const byId = id => S.accounts.find(a => a.id === id);
