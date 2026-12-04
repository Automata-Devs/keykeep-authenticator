// Android system notifications. Skipped in the browser preview or when notifications aren't allowed.
import { P } from "./platform.js";

let permission;
export async function notify(id, title, body) {
  const N = P.LocalNotifications;
  if (!N) return;
  try {
    permission ||= N.requestPermissions(); // asks once (Android 13+)
    if ((await permission).display !== "granted") return;
    await N.schedule({ notifications: [{ id, title, body, smallIcon: "ic_stat_keykeep" }] });
  } catch (error) { console.warn("Notification failed.", error); }
}
