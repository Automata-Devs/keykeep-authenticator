// Parsers for Google Authenticator transfer QR codes and other apps' exports.
import { $ } from "../core/dom.js";
import { base32, decodeBase32, parseUri, totp } from "../core/totp.js";

// Google Authenticator "Transfer accounts" QR: otpauth-migration://offline?data=<base64 protobuf>
export function parseMigration(uri) {
  const parsedUrl = new URL(uri);
  if (parsedUrl.protocol !== "otpauth-migration:" || parsedUrl.hostname !== "offline") {
    throw new Error("That isn't a Google Authenticator transfer QR.");
  }
  // URLSearchParams decodes %2B and treats unescaped '+' as a space in Base64.
  const encoded = (parsedUrl.searchParams.get("data") || "").replace(/ /g, "+").replace(/-/g, "+").replace(/_/g, "/");
  if (!encoded) throw new Error("The transfer QR does not contain any account data.");
  const data = encoded + "=".repeat((4 - encoded.length % 4) % 4);
  let buf;
  try {
    buf = Uint8Array.from(atob(data), character => character.charCodeAt(0));
  } catch {
    throw new Error("The transfer QR contains invalid Base64 data.");
  }
  const read = bytes => {
    const fields = [];
    let i = 0;
    const varint = () => {
      let value = 0n, count = 0, byte;
      do {
        if (i >= bytes.length || count >= 10) throw new Error("The transfer QR contains invalid account data.");
        byte = bytes[i++];
        value |= BigInt(byte & 127) << BigInt(count++ * 7);
      } while (byte & 128);
      return value <= BigInt(Number.MAX_SAFE_INTEGER) ? Number(value) : value;
    };
    while (i < bytes.length) {
      const tag = varint();
      if (typeof tag !== "number") throw new Error("The transfer QR contains invalid account data.");
      const no = tag >>> 3, wt = tag & 7;
      if (!no) throw new Error("The transfer QR contains invalid account data.");
      if (wt === 0) fields.push([no, varint()]);
      else if (wt === 2) {
        const len = varint();
        if (len > bytes.length - i) throw new Error("The transfer QR contains incomplete account data.");
        fields.push([no, bytes.slice(i, i + len)]);
        i += len;
      } else if (wt === 5) {
        if (bytes.length - i < 4) throw new Error("The transfer QR contains incomplete account data.");
        i += 4;
      } else if (wt === 1) {
        if (bytes.length - i < 8) throw new Error("The transfer QR contains incomplete account data.");
        i += 8;
      } else throw new Error("The transfer QR uses an unsupported data format.");
    }
    return fields;
  };
  const dec = new TextDecoder();
  const fields = read(buf);
  const payload = new Map(fields);
  // Field 5 (batch id) is a random int32; negative ids are encoded as 10-byte varints and
  // decode to a BigInt. That is valid, so only the version/size/index fields are checked here.
  if ([2, 3, 4].some(number => typeof payload.get(number) === "bigint")) {
    throw new Error("The Google Authenticator transfer QR has invalid batch information.");
  }
  const accounts = [];
  let unsupported = 0;
  for (const [, otp] of fields.filter(([number]) => number === 1)) {
    const accountFields = new Map(read(otp));
    const type = accountFields.get(6);
    const secret = accountFields.get(1);
    if (!secret || type === 1 || (type !== undefined && type !== 0 && type !== 2)) {
      unsupported++;
      continue;
    }
    try {
      const name = accountFields.get(2) ? dec.decode(accountFields.get(2)) : "";
      const issuer = accountFields.get(3) ? dec.decode(accountFields.get(3)) : "";
      const [labelIssuer, labelAccount] = name.includes(":") ? name.split(/:(.*)/) : ["", name];
      const account = {
        issuer: issuer || labelIssuer || labelAccount || "Account",
        account: issuer || labelIssuer ? labelAccount.trim() : "",
        secret: base32(secret),
        digits: accountFields.get(5) === 2 ? 8 : 6,
        period: 30
      };
      decodeBase32(account.secret);
      accounts.push(account);
    } catch (error) {
      unsupported++;
      console.warn("Skipping an unsupported account in the Google Authenticator transfer.", error);
    }
  }
  const batchSize = payload.get(3) || 1;
  const batchIndex = payload.get(4) || 0;
  if (batchSize < 1 || batchSize > 100 || batchIndex < 0 || batchIndex >= batchSize) {
    throw new Error("The Google Authenticator transfer QR has invalid batch information.");
  }
  return {
    accounts,
    unsupported,
    batchSize,
    batchIndex,
    batchId: String(payload.get(5) ?? 0)
  };
}

export function collectMigrationPart(batches, migration) {
  if (migration.batchSize === 1) {
    return { complete: true, accounts: migration.accounts, unsupported: migration.unsupported };
  }
  const key = `${migration.batchId}:${migration.batchSize}`;
  let batch = batches.get(key);
  if (!batch) {
    batch = { batchSize: migration.batchSize, parts: new Map(), unsupported: 0 };
    batches.set(key, batch);
  }
  const isNew = !batch.parts.has(migration.batchIndex);
  if (isNew) {
    batch.parts.set(migration.batchIndex, migration.accounts);
    batch.unsupported += migration.unsupported;
  }
  if (batch.parts.size < batch.batchSize) {
    return { complete: false, isNew, partIndex: migration.batchIndex + 1, partsReceived: batch.parts.size, batchSize: batch.batchSize };
  }
  batches.delete(key);
  return {
    complete: true,
    accounts: Array.from({ length: batch.batchSize }, (_, index) => batch.parts.get(index)).flat(),
    unsupported: batch.unsupported
  };
}

// Turns any supported text (Keykeep JSON, Aegis JSON, otpauth links, migration links) into accounts.
export function parseImport(text) {
  let data = null;
  try { data = JSON.parse(text); } catch {}
  if (data) {
    if (Array.isArray(data.accounts)) return { accounts: data.accounts, groups: data.groups || [] };
    if (Array.isArray(data.db?.entries)) {
      return { accounts: data.db.entries.filter(e => e.type === "totp").map(e => ({
        issuer: e.issuer || e.name, account: e.issuer ? e.name : "", secret: e.info.secret, digits: e.info.digits || 6, period: e.info.period || 30 })) };
    }
    if (typeof data.db === "string") throw new Error("This Aegis backup is encrypted. Export it again with encryption turned off.");
    const fromApp = parseAppExport(data);
    if (fromApp) return { accounts: fromApp };
  }
  const accounts = [];
  const batches = new Map();
  let unsupported = 0;
  for (const uri of text.match(/otpauth(-migration)?:\/\/[^\s"'<>,]+/g) || []) {
    if (!uri.startsWith("otpauth-migration")) {
      accounts.push(parseUri(uri));
      continue;
    }
    const result = collectMigrationPart(batches, parseMigration(uri));
    if (result.complete) {
      accounts.push(...result.accounts);
      unsupported += result.unsupported;
    }
  }
  if (batches.size) {
    const batch = batches.values().next().value;
    throw new Error(`This transfer has multiple QR codes. Scanned ${batch.parts.size} of ${batch.batchSize}; scan the remaining QR codes or paste all transfer links together.`);
  }
  return { accounts, unsupported };
}

// 2FAS (.2fas), Bitwarden Authenticator and andOTP JSON exports.
export function parseAppExport(data) {
  if (Array.isArray(data.services)) { // 2FAS
    if (data.servicesEncrypted) throw new Error("This 2FAS backup is password-protected. Export it again without a password.");
    return data.services.filter(s => s.secret && (s.otp?.tokenType || "TOTP").toUpperCase() === "TOTP").map(s => ({
      issuer: s.otp?.issuer || s.name, account: s.otp?.account || s.otp?.label || "",
      secret: s.secret, digits: s.otp?.digits || 6, period: s.otp?.period || 30
    }));
  }
  if (Array.isArray(data.items)) { // Bitwarden / Bitwarden Authenticator
    if (data.encrypted) throw new Error("This Bitwarden export is encrypted. Export it again as plain .json.");
    return data.items.filter(i => i.login?.totp).map(i => {
      const totp = String(i.login.totp);
      if (totp.startsWith("otpauth://")) { const p = parseUri(totp); return { ...p, issuer: p.issuer || i.name, account: p.account || i.login.username || "" }; }
      return { issuer: i.name, account: i.login.username || "", secret: totp, digits: 6, period: 30 };
    });
  }
  if (Array.isArray(data) && data.some(e => e && e.secret && ("label" in e || "issuer" in e))) { // andOTP
    return data.filter(e => e.secret && (e.type || "TOTP").toUpperCase() === "TOTP").map(e => ({
      issuer: e.issuer || e.label, account: e.issuer ? e.label || "" : "", secret: e.secret, digits: e.digits || 6, period: e.period || 30
    }));
  }
  return null;
}
