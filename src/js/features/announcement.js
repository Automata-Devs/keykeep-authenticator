// Shows the announcement set in the website's admin console (Firestore public/announcement, readable
// without signing in) once per announcement. Needs the Firebase settings in data/firebase.config.json.
import { t } from "../core/i18n.js";
import { ui } from "../core/state.js";
import { openModal } from "../ui/modal.js";

const SEEN = "keykeep.announcementSeen";

export async function checkAnnouncement() {
  if (ui.locked) return; // shown on a later start instead of over the lock screen
  try {
    const config = await (await fetch("data/firebase.config.json")).json();
    if (!config?.projectId) return;
    const res = await fetch(`https://firestore.googleapis.com/v1/projects/${config.projectId}/databases/(default)/documents/public/announcement?key=${config.apiKey}`, { cache: "no-store" });
    if (!res.ok) return; // 404: no announcement
    const { id, text, url } = Object.fromEntries(Object.entries((await res.json()).fields || {}).map(([k, v]) => [k, v.stringValue]));
    if (!text || localStorage.getItem(SEEN) === id) return;
    localStorage.setItem(SEEN, id);
    const link = /^https:\/\//.test(url || "") ? [{ label: t("announcement.open"), value: "open" }] : [];
    const choice = await openModal({ icon: "guide", title: t("announcement.title"), text, buttons: [...link, { label: t("common.ok"), value: true, style: "primary" }] }).done;
    if (choice === "open") window.open(url, "_blank");
  } catch (error) { console.warn("Could not check the announcement.", error); }
}
