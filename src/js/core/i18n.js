// Languages. All on-screen text lives in src/i18n/<code>.json; en.json is the source and the fallback.
// t("key", { name: "GitHub" }) returns the text for the current language, with {name} filled in.
// A value can also be a plural object ({ "one": "…", "other": "…" }), picked with the "count" variable.
import { APP, CONFIG } from "./config.js";

/** Supported languages, each named in its own language. */
export const LANGUAGES = {
  en: "English",
  zh: "中文（简体）",
  hi: "हिन्दी",
  es: "Español",
  ar: "العربية",
  pt: "Português",
  ru: "Русский",
  ja: "日本語",
  de: "Deutsch",
  fr: "Français",
  tr: "Türkçe",
  nl: "Nederlands"
};
const RTL = new Set(["ar"]);
// Kept outside the encrypted app state so the right language is known before that state is loaded.
const CHOICE = "keykeep.language";

let english = {}, strings = {};
export let lang = "en";

async function load(code) {
  try {
    const response = await fetch(`i18n/${code}.json`);
    if (!response.ok) throw new Error(`HTTP ${response.status}`);
    return await response.json();
  } catch (error) {
    console.warn(`Could not load language "${code}".`, error);
    return {};
  }
}

/** The first of the phone's languages that Keykeep supports, or English. */
export function systemLanguage() {
  for (const tag of navigator.languages?.length ? navigator.languages : [navigator.language || "en"]) {
    const code = String(tag).toLowerCase().split("-")[0];
    if (LANGUAGES[code]) return code;
  }
  return "en";
}

/** "system" (follow the phone) or a language code. */
export const languageChoice = () => localStorage.getItem(CHOICE) || CONFIG.defaults.language || "system";

async function apply(choice) {
  lang = choice !== "system" && LANGUAGES[choice] ? choice : systemLanguage();
  if (!Object.keys(english).length) english = await load("en");
  strings = lang === "en" ? english : await load(lang);
  document.documentElement.lang = lang;
  document.documentElement.dir = RTL.has(lang) ? "rtl" : "ltr";
  translatePage();
}

/** Switches language (choice: "system" or a code). Re-render the screen afterwards. */
export async function setLanguage(choice) {
  if (choice === "system") localStorage.removeItem(CHOICE);
  else localStorage.setItem(CHOICE, choice);
  await apply(choice);
}

// Translated text → English text, so toast() can tell errors from successes in any language.
const englishOf = new Map();
export const toEnglish = text => englishOf.get(text) ?? text;

function pick(value, vars) {
  if (value && typeof value === "object") {
    let category = "other";
    try { category = new Intl.PluralRules(lang).select(Number(vars.count) || 0); } catch {}
    return value[category] ?? value.other ?? "";
  }
  return value;
}
const fill = (text, vars) => String(text).replace(/\{(\w+)\}/g, (match, name) => name in vars ? vars[name] : match);

export function t(key, vars = {}) {
  vars = { app: APP.name, ...vars };
  const local = strings[key] ?? english[key];
  if (local === undefined) { console.warn(`Missing text "${key}"`); return key; }
  const text = fill(pick(local, vars), vars);
  if (strings !== english && english[key] !== undefined) {
    if (englishOf.size > 300) englishOf.clear();
    const saved = lang;
    lang = "en";
    englishOf.set(text, fill(pick(english[key], vars), vars));
    lang = saved;
  }
  return text;
}

/** Fills elements in index.html marked with data-i18n (text) or data-i18n-attr="attribute:key,…". */
export function translatePage(root = document) {
  root.querySelectorAll("[data-i18n]").forEach(el => { el.textContent = t(el.dataset.i18n); });
  root.querySelectorAll("[data-i18n-attr]").forEach(el => {
    for (const pair of el.dataset.i18nAttr.split(",")) {
      const [attr, key] = pair.split(":").map(s => s.trim());
      el.setAttribute(attr, t(key));
    }
  });
}

await apply(languageChoice());
