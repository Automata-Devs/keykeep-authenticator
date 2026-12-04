// When TERMS.md or PRIVACY.md gets a new "Last updated" date (in an app update), Keykeep sends a
// notification and asks you to read and agree to it before you continue.
import { t } from "../core/i18n.js";
import { notify } from "../core/notify.js";
import { ui } from "../core/state.js";
import { renderDocument } from "../pages/document.js";
import { openModal } from "../ui/modal.js";

const ACCEPTED = "keykeep.legalAccepted"; // { terms: "30 November 2026", privacy: "…" }
const DOCS = [
  { name: "terms", file: "TERMS.md", title: "legal.termsUpdated", notification: 2 },
  { name: "privacy", file: "PRIVACY.md", title: "legal.privacyUpdated", notification: 3 }
];
let pending = null; // found while the app was locked; asked after unlocking

export async function checkLegal() {
  let accepted;
  try { accepted = JSON.parse(localStorage.getItem(ACCEPTED)); } catch {}
  const docs = [];
  for (const doc of DOCS) {
    try {
      const markdown = await (await fetch(doc.file, { cache: "no-store" })).text();
      const date = markdown.match(/Last updated:\s*([^*\n]+)/)?.[1].trim();
      if (date) docs.push({ ...doc, markdown, date });
    } catch (error) { console.warn(`Could not load ${doc.file}.`, error); }
  }
  // First run: installing the app means agreeing to the current documents (see TERMS.md).
  if (!docs.length) return; // documents not bundled (e.g. preview from src/)
  if (!accepted) {
    localStorage.setItem(ACCEPTED, JSON.stringify(Object.fromEntries(docs.map(d => [d.name, d.date]))));
    return;
  }
  const changed = docs.filter(d => accepted[d.name] !== d.date);
  for (const doc of changed) notify(doc.notification, t(doc.title), t("legal.updatedText"));
  if (ui.locked) pending = changed;
  else askToAgree(changed);
}

/** Called after unlocking (security.js). */
export function showPendingLegal() {
  if (pending) { const docs = pending; pending = null; askToAgree(docs); }
}

async function askToAgree(docs) {
  for (const doc of docs) {
    await openModal({
      icon: "guide", title: t(doc.title), text: t("legal.updatedText"), dismissible: false,
      html: `<div class="update-notes legal-doc" lang="en" dir="ltr">${renderDocument(doc.markdown)}</div>`,
      buttons: [{ label: t("legal.agree"), value: true, style: "primary" }]
    }).done;
    const accepted = JSON.parse(localStorage.getItem(ACCEPTED) || "{}");
    localStorage.setItem(ACCEPTED, JSON.stringify({ ...accepted, [doc.name]: doc.date }));
  }
}
