// Import and export of codes.
import { $, esc, toast } from "../core/dom.js";
import { t } from "../core/i18n.js";
import { icon } from "../core/icons.js";
import { P } from "../core/platform.js";
import { LIMITS, takeImport, waitText } from "../core/ratelimit.js";
import { S, save, ui } from "../core/state.js";
import { decodeBase32, toUri, totp } from "../core/totp.js";
import { parseImport } from "./import-formats.js";
import { scanAvailable, startScan } from "./scan.js";
import { closeSheet, openSheet } from "../ui/dialogs.js";
import { render } from "../ui/list.js";

const T = (key, vars) => esc(t(key, vars));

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
      await P.Share.share({ title: t("transfer.shareTitle"), files: [uri] });
    } catch (err) {
      if (!/cancel/i.test(err?.message || "")) toast(t("transfer.exportFailed"));
    }
    return;
  }
  const link = Object.assign(document.createElement("a"), { href: URL.createObjectURL(new Blob([text], { type })), download: name });
  link.click(); URL.revokeObjectURL(link.href);
  toast(t("transfer.exported"));
}
export function importAccounts({ accounts, groups = [], unsupported = 0 }) {
  // limits.importsPerMinute / limits.maxAccountsPerImport in app.config.json.
  const wait = takeImport();
  if (wait) { toast(t("transfer.tooMany", { wait: waitText(wait) })); return; }
  let capped = 0;
  if (accounts.length > LIMITS.maxAccountsPerImport) {
    capped = accounts.length - LIMITS.maxAccountsPerImport;
    accounts = accounts.slice(0, LIMITS.maxAccountsPerImport);
  }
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
    id: crypto.randomUUID(), issuer: a.issuer || t("accounts.defaultName"), account: a.account || "", secret: a.secret,
    digits: a.digits || 6, period: a.period || 30, fav: !!a.fav,
    group: a.group && S.groups.some(g => g.id === a.group) ? a.group : target
  })));
  save(); closeSheet(); render(true);
  const skipped = unsupported + invalid;
  const details = [
    duplicates && t("transfer.duplicates", { count: duplicates }),
    skipped && t("transfer.unsupported", { count: skipped }),
    capped && t("transfer.overLimit", { count: capped, max: LIMITS.maxAccountsPerImport })
  ].filter(Boolean);
  toast(fresh.length ? [t("transfer.imported", { count: fresh.length }), ...details].join(" · ")
    : duplicates && !skipped ? t("transfer.alreadyHere")
      : skipped ? [t("transfer.noneImported"), ...details].join(" · ")
        : t("transfer.noneFound"));
}

export function importSheet() {
  openSheet(`<h2>${T("transfer.importTitle")}</h2><p class="sub">${T("transfer.importIntro")}</p>
    <ul class="menu">
      ${scanAvailable() ? `<li><button data-i="scan">${icon("scan")}<span>${T("transfer.scan")}<small>${T("transfer.scanNote")}</small></span></button></li>` : ""}
      <li><button data-i="file">${icon("import")}<span>${T("transfer.file")}<small>${T("transfer.fileNote")}</small></span></button></li>
      <li><button data-i="paste">${icon("copy")}<span>${T("transfer.paste")}<small>${T("transfer.pasteNote")}</small></span></button></li>
    </ul>`, root => root.querySelectorAll("[data-i]").forEach(b => b.onclick = () => {
    const i = b.dataset.i;
    if (i === "scan") startScan(root);
    if (i === "file") $("#importFile").click();
    if (i === "paste") openSheet(`<h2>${T("transfer.paste")}</h2><form id="pasteForm">
        <label class="field"><textarea name="t" rows="5" required placeholder="otpauth://totp/…"></textarea></label>
        <div class="btns"><button type="button" class="btn" data-cancel>${T("common.cancel")}</button><button class="btn primary">${T("common.import")}</button></div></form>`, r => {
      const f = r.querySelector("#pasteForm");
      r.querySelector("[data-cancel]").onclick = closeSheet;
      f.onsubmit = e => {
        e.preventDefault();
        try { importAccounts(parseImport(f.t.value)); }
        catch (error) { toast(error.message || t("transfer.pasteFailed")); }
      };
      setTimeout(() => f.t.focus(), 300);
    });
  }));
}

export function exportSheet() {
  if (!S.accounts.length) return toast(t("transfer.nothingToExport"));
  openSheet(`<h2>${T("transfer.exportTitle")}</h2><p class="sub">${T("transfer.exportIntro")}</p>
    <ul class="menu">
      <li><button data-e="backup">${icon("export")}<span>${T("transfer.backup")}<small>${T("transfer.backupNote")}</small></span></button></li>
      <li><button data-e="links">${icon("export")}<span>${T("transfer.links")}<small>${T("transfer.linksNote")}</small></span></button></li>
      <li><button data-e="copy">${icon("copy")}<span>${T("transfer.copyLinks")}<small>${T("transfer.copyLinksNote")}</small></span></button></li>
    </ul>`, root => root.querySelectorAll("[data-e]").forEach(b => b.onclick = async () => {
    const e = b.dataset.e;
    if (e !== "copy") return exportBackup(e);
    const text = S.accounts.map(toUri).join("\n");
    try {
      if (P.Clipboard) await P.Clipboard.write({ string: text }); else await navigator.clipboard.writeText(text);
      toast(t("transfer.copiedLinks", { count: S.accounts.length }));
    } catch { toast(t("transfer.copyFailed")); }
    closeSheet();
  }));
}

export function initTransfer() {
  $("#importFile").addEventListener("change", async e => {
    const file = e.target.files[0];
    e.target.value = "";
    if (!file) return;
    try { importAccounts(parseImport(await file.text())); }
    catch (err) { toast(err.message || t("transfer.fileFailed")); }
  });
}
