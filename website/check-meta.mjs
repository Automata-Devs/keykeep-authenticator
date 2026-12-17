// Checks the link-preview tags (Open Graph, Twitter) on every page that has them: run `node check-meta.mjs`.
import { readFileSync, readdirSync } from "node:fs";
import assert from "node:assert/strict";

const SITE = "https://keykeepapp.com/";
const meta = (html, key) => html.match(new RegExp(`<meta (?:property|name)="${key}" content="([^"]*)"`))?.[1];
const png = readFileSync(new URL("assets/og-image.png", import.meta.url));
assert.equal(png.toString("ascii", 1, 4), "PNG", "og-image.png is not a PNG");
assert.deepEqual([png.readUInt32BE(16), png.readUInt32BE(20)], [1200, 630], "og-image.png must be 1200×630");
assert.ok(png.length < 5_000_000, "og-image.png must stay under 5 MB (X's limit)");

let pages = 0;
for (const file of readdirSync(new URL(".", import.meta.url)).filter(f => f.endsWith(".html"))) {
  const html = readFileSync(new URL(file, import.meta.url), "utf8");
  if (!html.includes('property="og:title"')) continue; // 404.html and admin.html have none on purpose
  pages++;
  for (const key of ["og:type", "og:site_name", "og:title", "og:description", "og:url", "og:image", "og:image:alt", "twitter:card"])
    assert.ok(meta(html, key), `${file}: ${key} missing`);
  for (const key of ["og:url", "og:image"]) assert.ok(meta(html, key).startsWith(SITE), `${file}: ${key} must be an absolute ${SITE} URL`);
  assert.equal(meta(html, "og:image"), `${SITE}assets/og-image.png`, `${file}: og:image`);
  assert.equal(meta(html, "twitter:card"), "summary_large_image", `${file}: twitter:card`);
  assert.ok(meta(html, "og:description").length <= 200, `${file}: og:description too long for previews`);
  const canonical = html.match(/<link rel="canonical" href="([^"]*)"/)?.[1];
  assert.equal(canonical, meta(html, "og:url"), `${file}: canonical and og:url differ`);
  const path = (canonical.slice(SITE.length) || "index") + ".html";
  assert.ok(readdirSync(new URL(".", import.meta.url)).includes(path), `${file}: og:url points to missing ${path}`);
}
assert.ok(pages >= 5, `only ${pages} pages have link previews`);
console.log(`Link previews OK on ${pages} pages.`);
