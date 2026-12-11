// Android system notifications, shown right away on Keykeep's own channel (NotifyPlugin.java). Skipped in the
// browser preview or when notifications aren't allowed.
import { t } from "./i18n.js";
import { P } from "./platform.js";
import { modalOpen, openModal } from "../ui/modal.js";

const ASKED = "keykeep.notificationsAsked";

export async function notify(id, title, body) {
  const N = P.Notify;
  if (!N) return;
  try {
    if ((await N.checkPermissions()).display !== "granted") return;
    await N.show({ id, title, body, channel: t("notify.channel") });
  } catch (error) { console.warn("Notification failed.", error); }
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
