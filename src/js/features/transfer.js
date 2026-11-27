// Import and export of codes.
import { $, toast } from "../core/dom.js";
import { icon } from "../core/icons.js";
import { P } from "../core/platform.js";
import { S, save, ui } from "../core/state.js";
import { decodeBase32, toUri, totp } from "../core/totp.js";
import { parseImport } from "./import-formats.js";
import { scanAvailable, startScan } from "./scan.js";
import { closeSheet, openSheet } from "../ui/dialogs.js";
import { render } from "../ui/list.js";

// Export: "backup" = Keykeep JSON (keeps groups), "links" = otpauth:// list most authenticator apps can import.
export async function exportBackup(kind = "backup") {
  const date = new Date().toISOString().slice(0, 10);
  const [text, name, type] = kind === "links"
    ? [S.accounts.map(toUri).join("\n") + "\n", `keykeep-codes-${date}.txt`, "text/plain"]
    : [JSON.stringify({ app: "keykeep", version: 3, groups: S.groups, accounts: S.accounts }, null, 2), `keykeep-backup-${date}.json`, "application/json"];
  if (P.Filesystem && P.Share) {
    // Android: write to the app cache, then let the user pick where it goes (Drive, Files, …).
    try {
      const { uri } = await P.Filesystem.writeFile({ path: name, data: text, directory: "CACHE", encoding: "utf8" });
      await P.Share.share({ title: "Keykeep export", files: [uri] });
    } catch (err) {
      if (!/cancel/i.test(err?.message || "")) toast("Couldn't export");
    }
    return;
  }
  const link = Object.assign(document.createElement("a"), { href: URL.createObjectURL(new Blob([text], { type })), download: name });
  link.click(); URL.revokeObjectURL(link.href);
  toast("Exported — keep the file somewhere safe");
}
export function importAccounts({ accounts, groups = [], unsupported = 0 }) {
  const norm = s => String(s || "").toUpperCase().replace(/[\s=-]/g, "");
  const known = new Set(S.accounts.map(a => norm(a.secret)));
  for (const g of groups) if (!S.groups.some(x => x.id === g.id)) S.groups.push({ id: g.id, name: g.name });
  const target = S.groups.some(g => g.id === ui.filter) ? ui.filter : null;
  let duplicates = 0, invalid = 0;
  const fresh = accounts.filter(a => {
    const key = norm(a.secret);
    if (key && known.has(key)) {
      duplicates++;
      return false;
    }
    try { decodeBase32(key); } catch {
      invalid++;
      return false;
    }
    known.add(key);
    a.secret = key;
    return true;
  });
  S.accounts.push(...fresh.map(a => ({
    id: crypto.randomUUID(), issuer: a.issuer || "Account", account: a.account || "", secret: a.secret,
    digits: a.digits || 6, period: a.period || 30, fav: !!a.fav,
    group: a.group && S.groups.some(g => g.id === a.group) ? a.group : target
  })));
  save(); closeSheet(); render(true);
  const skipped = unsupported + invalid;
  toast(fresh.length
    ? `Imported ${fresh.length} account${fresh.length === 1 ? "" : "s"}${duplicates ? ` · ${duplicates} duplicates` : ""}${skipped ? ` · ${skipped} unsupported` : ""}`
    : duplicates && !skipped ? "Those accounts are already here"
      : skipped ? `No codes imported · ${duplicates ? `${duplicates} duplicates · ` : ""}${skipped} unsupported`
        : "No codes found");
}

export function importSheet() {
  openSheet(`<h2>Import codes</h2><p class="sub">From Keykeep, Google Authenticator, Aegis, 2FAS, Bitwarden and other apps.</p>
    <ul class="menu">
      ${scanAvailable() ? `<li><button data-i="scan">${icon("scan")}<span>Scan a QR code<small>Setup or transfer QR codes</small></span></button></li>` : ""}
      <li><button data-i="file">${icon("upload")}<span>Choose a file<small>Keykeep, Aegis, 2FAS, Bitwarden, andOTP or Ente export</small></span></button></li>
      <li><button data-i="paste">${icon("copy")}<span>Paste links<small>otpauth:// or otpauth-migration:// links</small></span></button></li>
    </ul>`, root => root.querySelectorAll("[data-i]").forEach(b => b.onclick = () => {
    const i = b.dataset.i;
    if (i === "scan") startScan(root);
    if (i === "file") $("#importFile").click();
    if (i === "paste") openSheet(`<h2>Paste links</h2><form id="pasteForm">
        <label class="field"><textarea name="t" rows="5" required placeholder="otpauth://totp/…"></textarea></label>
        <div class="btns"><button type="button" class="btn" data-cancel>Cancel</button><button class="btn primary">Import</button></div></form>`, r => {
      const f = r.querySelector("#pasteForm");
      r.querySelector("[data-cancel]").onclick = closeSheet;
      f.onsubmit = e => {
        e.preventDefault();
        try { importAccounts(parseImport(f.t.value)); }
        catch (error) { toast(error.message || "Couldn't import those codes"); }
      };
      setTimeout(() => f.t.focus(), 300);
    });
  }));
}

export function exportSheet() {
  if (!S.accounts.length) return toast("Nothing to export yet");
  openSheet(`<h2>Export codes</h2><p class="sub">Exported files contain your secret keys unencrypted. Store them safely.</p>
    <ul class="menu">
      <li><button data-e="backup">${icon("download")}<span>Keykeep backup (.json)<small>Everything, including groups and favorites</small></span></button></li>
      <li><button data-e="links">${icon("download")}<span>Links for other apps (.txt)<small>otpauth:// links for Aegis, 2FAS, Bitwarden…</small></span></button></li>
      <li><button data-e="copy">${icon("copy")}<span>Copy links<small>All otpauth:// links to the clipboard</small></span></button></li>
    </ul>`, root => root.querySelectorAll("[data-e]").forEach(b => b.onclick = async () => {
    const e = b.dataset.e;
    if (e !== "copy") return exportBackup(e);
    const text = S.accounts.map(toUri).join("\n");
    try {
      if (P.Clipboard) await P.Clipboard.write({ string: text }); else await navigator.clipboard.writeText(text);
      toast(`Copied ${S.accounts.length} link${S.accounts.length === 1 ? "" : "s"}`);
    } catch { toast("Couldn't copy"); }
    closeSheet();
  }));
}

export function initTransfer() {
  $("#importFile").addEventListener("change", async e => {
    const file = e.target.files[0];
    e.target.value = "";
    if (!file) return;
    try { importAccounts(parseImport(await file.text())); }
    catch (err) { toast(err.message || "Couldn't read that file"); }
  });
}
