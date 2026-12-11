// Android system notifications, shown right away on Keykeep's own channel (NotifyPlugin.java). Skipped in the
// browser preview or when notifications aren't allowed.
import { t } from "./i18n.js";
import { P } from "./platform.js";
import { modalOpen, openModal } from "../ui/modal.js";

const ASKED = "keykeep.notificationsAsked";

/** `key` (such as "update:0.7.2") makes sure the same notification is shown only once, also by the background check. */
export async function notify(id, title, body, key) {
  const N = P.Notify;
  if (!N) return;
  try {
    if ((await N.checkPermissions()).display !== "granted") return;
    await N.show({ id, title, body, key });
  } catch (error) { console.warn("Notification failed.", error); }
}

/**
 * Gives the background check (BackgroundCheckWorker.java) the dates of the terms you agreed to and the
 * notification texts in your language, so it can notify you while Keykeep is closed.
 */
export function rememberForBackground(accepted) {
  P.Notify?.remember({
    accepted: accepted || {},
    texts: {
      channel: t("notify.channel"), update: t("update.available"), updateInfo: t("update.versionInfo"),
      terms: t("legal.termsUpdated"), privacy: t("legal.privacyUpdated"), legal: t("legal.updatedText")
    }
  }).catch(() => {});
}

/** Asks once (after agreeing to the terms) whether Keykeep may send notifications. */
export async function askNotifications() {
  const N = P.Notify;
  if (!N || localStorage.getItem(ASKED) || modalOpen()) return;
  try {
    if (!(await N.checkPermissions()).display.startsWith("prompt")) return; // already allowed or blocked
    localStorage.setItem(ASKED, "1");
    const allow = await openModal({
      icon: "bell", title: t("notify.title"), text: t("notify.text"),
      buttons: [{ label: t("update.later"), value: false }, { label: t("notify.allow"), value: true, style: "primary" }]
    }).done;
    if (allow) await N.requestPermissions();
  } catch (error) { console.warn("Couldn't ask for notifications.", error); }
}
