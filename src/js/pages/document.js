// Terms of Service and Privacy Policy pages. They show TERMS.md / PRIVACY.md (copied next to the app by
// tools/build-web.cjs), so the documents only need to be edited in one place.
import { CONFIG } from "../core/config.js";
import { esc } from "../core/dom.js";
import { lang, t } from "../core/i18n.js";
import { openPage } from "./router.js";

const FILES = { terms: "TERMS.md", privacy: "PRIVACY.md" };
const PAGE_FOR = { "TERMS.md": "terms", "PRIVACY.md": "privacy" };

// A small Markdown subset: headings, paragraphs, "- " lists, **bold**, `code` and [links](…).
function inline(text) {
  return esc(text)
    .replace(/\*\*(.+?)\*\*/g, "<strong>$1</strong>")
    .replace(/`(.+?)`/g, "<code>$1</code>")
    .replace(/\[(.+?)\]\((.+?)\)/g, (match, label, href) => PAGE_FOR[href]
      ? `<button type="button" class="text-link inline" data-doc="${PAGE_FOR[href]}">${label}</button>`
      : /^https:\/\//.test(href) ? `<a href="${href}" target="_blank" rel="noopener">${label}</a>` : label);
}
export function renderDocument(markdown) {
  let html = "", list = false;
  for (const block of markdown.replace(/\r\n/g, "\n").split(/\n{2,}/)) {
    const lines = block.split("\n").filter(Boolean);
    if (!lines.length) continue;
    if (lines.every(l => /^- /.test(l))) {
      html += `<ul>${lines.map(l => `<li>${inline(l.slice(2))}</li>`).join("")}</ul>`;
      continue;
    }
    const heading = lines[0].match(/^(#{1,3})\s+(.*)/);
    if (heading) {
      if (heading[1].length > 1) html += `<h3>${inline(heading[2])}</h3>`; // the # title is the page title
      if (lines.length > 1) html += `<p>${inline(lines.slice(1).join(" "))}</p>`;
      continue;
    }
    html += `<p>${inline(lines.join(" "))}</p>`;
  }
  return html;
}

function documentPage(name) {
  return async root => {
    const file = FILES[name];
    const online = `https://github.com/${CONFIG.updates.githubRepo}/blob/main/${file}`;
    root.innerHTML = `<p class="page-intro">${esc(t("common.loading"))}</p>`;
    try {
      const response = await fetch(file, { cache: "no-store" });
      if (!response.ok) throw new Error(`HTTP ${response.status}`);
      const note = lang !== "en" ? `<p class="page-intro small">${esc(t("legal.docEnglish"))}</p>` : "";
      root.innerHTML = `${note}<article class="legal-doc" lang="en" dir="ltr">${renderDocument(await response.text())}</article>`;
    } catch (error) {
      console.warn(`Could not load ${file}.`, error);
      root.innerHTML = `<p class="page-intro">${esc(t("legal.docUnavailable"))}</p>
        <a class="btn wide" href="${online}" target="_blank" rel="noopener">${esc(t("legal.readOnline"))}</a>`;
    }
    root.querySelectorAll("[data-doc]").forEach(b => b.onclick = () => openPage(b.dataset.doc));
  };
}

export const termsPage = documentPage("terms");
export const privacyPage = documentPage("privacy");
