// Terms of Service and Privacy Policy, read from the repository on GitHub (main branch) so the
// website always shows the current version. legal.html?doc=terms or legal.html?doc=privacy.
const REPO = "Automata-Devs/keykeep-authenticator";
const DOCS = {
  terms: { file: "TERMS.md", title: "Terms of Service" },
  privacy: { file: "PRIVACY.md", title: "Privacy Policy" },
};
const PAGE_FOR = { "TERMS.md": "terms", "PRIVACY.md": "privacy" };
const esc = s => String(s).replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);

// The same Markdown subset as the app (src/js/pages/document.js): headings, paragraphs,
// "- " lists, **bold**, `code` and [links](…). Everything else is escaped.
function inline(text) {
  return esc(text)
    .replace(/\*\*(.+?)\*\*/g, "<strong>$1</strong>")
    .replace(/`(.+?)`/g, "<code>$1</code>")
    .replace(/\[(.+?)\]\((.+?)\)/g, (m, label, href) => PAGE_FOR[href] ? `<a href="legal.html?doc=${PAGE_FOR[href]}">${label}</a>`
      : /^(https:\/\/|mailto:)/.test(href) ? `<a href="${href}" rel="noopener">${label}</a>` : label);
}
function render(markdown) {
  let html = "", title = "";
  for (const block of markdown.replace(/\r\n/g, "\n").split(/\n{2,}/)) {
    const lines = block.split("\n").filter(Boolean);
    if (!lines.length) continue;
    if (lines.every(l => /^- /.test(l))) { html += `<ul>${lines.map(l => `<li>${inline(l.slice(2))}</li>`).join("")}</ul>`; continue; }
    const heading = lines[0].match(/^(#{1,3})\s+(.*)/);
    if (heading) {
      if (heading[1].length === 1) title = heading[2]; else html += `<h2>${inline(heading[2])}</h2>`;
      if (lines.length > 1) html += `<p>${inline(lines.slice(1).join(" "))}</p>`;
      continue;
    }
    html += `<p>${inline(lines.join(" "))}</p>`;
  }
  return { title, html };
}

const name = new URLSearchParams(location.search).get("doc") in DOCS ? new URLSearchParams(location.search).get("doc") : "terms";
const doc = DOCS[name];
const online = `https://github.com/${REPO}/blob/main/${doc.file}`;
document.title = `${doc.title} · Keykeep`;
document.querySelectorAll("[data-doc-tab]").forEach(a => {
  const on = a.dataset.docTab === name;
  a.classList.toggle("bg-card", on); a.classList.toggle("shadow-sm", on); a.classList.toggle("text-muted", !on);
  if (on) a.setAttribute("aria-current", "page");
});
document.querySelector("#source").href = online;

const article = document.querySelector("#doc");
try {
  const res = await fetch(`https://raw.githubusercontent.com/${REPO}/main/${doc.file}`, { cache: "no-cache" });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  const { title, html } = render(await res.text());
  article.innerHTML = `<h1>${esc(title || doc.title)}</h1>${html}`;
} catch (error) {
  console.warn(`Could not load ${doc.file}.`, error);
  article.innerHTML = `<h1>${esc(doc.title)}</h1><p>The ${esc(doc.title)} couldn't be loaded. <a href="${online}">Read it on GitHub</a>.</p>`;
}
