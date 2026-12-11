// Asks you to read and agree to TERMS.md and PRIVACY.md: on a new install, and again (with a
// notification) when a document gets a new "Last updated" date. The latest version comes from GitHub,
// so a change reaches you without an app update (the copy in the app is used when offline). While the
// app is closed, BackgroundCheckWorker.java checks the same documents.
// Afterwards, Keykeep asks once whether it may send notifications.
import { t } from "../core/i18n.js";
import { CONFIG } from "../core/config.js";
import { askNotifications, notify, rememberForBackground } from "../core/notify.js";
import { ui } from "../core/state.js";
import { renderDocument } from "../pages/document.js";
import { openModal } from "../ui/modal.js";

const ACCEPTED = "keykeep.legalAccepted"; // { terms: "30 November 2026", privacy: "…" }
const DOCS = [
  { name: "terms", file: "TERMS.md", page: "page.terms", title: "legal.termsUpdated", notification: 2 },
  { name: "privacy", file: "PRIVACY.md", page: "page.privacy", title: "legal.privacyUpdated", notification: 3 }
];
let pending = null; // found while the app was locked; asked after unlocking

export async function checkLegal() {
  let accepted;
  try { accepted = JSON.parse(localStorage.getItem(ACCEPTED)); } catch {}
  const docs = [];
  for (const doc of DOCS) {
    try {
      const markdown = await latest(doc.file);
      const date = markdown.match(/Last updated:\s*([^*\n]+)/)?.[1].trim();
      if (date) docs.push({ ...doc, markdown, date, isNew: !accepted?.[doc.name] });
    } catch (error) { console.warn(`Could not load ${doc.file}.`, error); }
  }
  rememberForBackground(accepted);
  const changed = docs.filter(d => accepted?.[d.name] !== d.date);
  for (const doc of changed) if (!doc.isNew) notify(doc.notification, t(doc.title), t("legal.updatedText"), `${doc.name}:${doc.date}`);
  if (ui.locked) pending = changed;
  else askToAgree(changed);
}

/** The document on GitHub, or the copy in the app when GitHub can't be reached. */
async function latest(file) {
  try {
    const response = await fetch(`https://raw.githubusercontent.com/${CONFIG.updates.githubRepo}/main/${file}`, { cache: "no-store" });
    if (response.ok) return await response.text();
  } catch {}
  return (await fetch(file, { cache: "no-store" })).text();
}

/** Called after unlocking (security.js). */
export function showPendingLegal() {
  if (pending) { const docs = pending; pending = null; askToAgree(docs); }
}

async function askToAgree(docs) {
  for (const doc of docs) {
    await openModal({
      icon: "guide", dismissible: false,
      title: t(doc.isNew ? doc.page : doc.title), text: t(doc.isNew ? "legal.agreeText" : "legal.updatedText"),
      html: `<div class="update-notes legal-doc" lang="en" dir="ltr">${renderDocument(doc.markdown)}</div>`,
      buttons: [{ label: t("legal.agree"), value: true, style: "primary" }]
    }).done;
    const accepted = JSON.parse(localStorage.getItem(ACCEPTED) || "{}");
    const agreed = { ...accepted, [doc.name]: doc.date };
    localStorage.setItem(ACCEPTED, JSON.stringify(agreed));
    rememberForBackground(agreed);
  }
  askNotifications();
}
