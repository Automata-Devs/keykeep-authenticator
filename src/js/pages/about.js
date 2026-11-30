// Privacy & legal page. The texts are in src/i18n/*.json (legal.*); they contain only <strong> and <code>.
import { FEATURES } from "../core/config.js";
import { esc } from "../core/dom.js";
import { lang, t } from "../core/i18n.js";
import { linkRow, openPage } from "./router.js";

export function aboutPage(root) {
  const keys = ["legal.independent", "legal.data", FEATURES.sync && "legal.sync", FEATURES.updates && "legal.updates", "legal.optional", "legal.warranty"].filter(Boolean);
  root.innerHTML = `<div class="settings-group">
      ${linkRow("terms", "guide", esc(t("page.terms")))}
      ${linkRow("privacy", "shield", esc(t("page.privacy")))}
    </div>`
    + keys.map(key => `<p class="legal-copy">${t(key)}</p>`).join("")
    + (lang !== "en" ? `<p class="legal-copy">${t("legal.englishApplies")}</p>` : "");
  root.querySelectorAll("[data-action]").forEach(b => b.onclick = () => openPage(b.dataset.action));
}
