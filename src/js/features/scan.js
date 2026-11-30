// QR code scanning (Android scanner or the browser camera).
import { TIMINGS } from "../core/config.js";
import { $, esc, toast } from "../core/dom.js";
import { icon } from "../core/icons.js";
import { P } from "../core/platform.js";
import { pendingMigrationBatches } from "../core/state.js";
import { addFromUri } from "./accounts.js";
import { collectMigrationPart, parseMigration } from "./import-formats.js";
import { importAccounts } from "./transfer.js";
import { closeSheet, openSheet } from "../ui/dialogs.js";

export let scanStream, scanTimer, scanBusy = false, lastScannedRaw = "", lastScanAt = 0;
export async function startScan(root) {
  if (P.BarcodeScanner) return nativeScan(root);
  try {
    scanStream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: "environment" } });
  } catch { toast("Camera unavailable"); return; }
  root.innerHTML = `<h2>Scan QR code</h2><p class="sub">Point your camera at the setup QR code.</p>
    <p class="scan-progress" id="scanProgress" aria-live="polite" hidden></p>
    <video class="scanner" playsinline muted autoplay></video>
    <div class="btns"><button class="btn" type="button" data-cancel>Cancel</button></div>`;
  root.querySelector("[data-cancel]").onclick = closeSheet;
  const video = root.querySelector("video");
  video.srcObject = scanStream;
  const detector = new BarcodeDetector({ formats: ["qr_code"] });
  scanBusy = false;
  lastScannedRaw = "";
  lastScanAt = 0;
  scanTimer = setInterval(async () => {
    if (scanBusy || !video.videoWidth) return;
    scanBusy = true;
    try {
      const hits = await detector.detect(video);
      const hit = hits.find(barcode => barcode.rawValue?.startsWith("otpauth"));
      if (hit && (hit.rawValue !== lastScannedRaw || Date.now() - lastScanAt > TIMINGS.scanRepeatCooldown)) {
        lastScannedRaw = hit.rawValue;
        lastScanAt = Date.now();
        if (handleScanned(hit.rawValue, root) !== "pending") stopScan();
      }
    } catch (error) {
      console.error("Could not read the authenticator QR code.", error);
    } finally {
      scanBusy = false;
    }
  }, 300);
}
export function handleScanned(raw, root) {
  if (!raw.startsWith("otpauth-migration://")) {
    addFromUri(raw);
    return "done";
  }
  try {
    const result = collectMigrationPart(pendingMigrationBatches, parseMigration(raw));
    if (!result.complete) {
      const message = result.isNew
        ? `QR code ${result.partsReceived} of ${result.batchSize} scanned. In Google Authenticator, tap Next, then scan the next QR code.`
        : `You already scanned QR code ${result.partIndex}. In Google Authenticator, tap Next to show the next one.`;
      if (P.BarcodeScanner) {
        // Wait for the user instead of reopening the scanner straight away: reopening at once
        // kept re-reading the same QR code in a loop.
        openSheet(`<h2>Scan the next QR code</h2>
          <p class="scan-progress">${esc(message)}</p>
          <div class="btns"><button class="btn" type="button" data-cancel>Cancel</button>
          <button class="btn primary" type="button" data-scan-next>${icon("scan")}Scan next</button></div>`, r => {
          r.querySelector("[data-cancel]").onclick = () => { pendingMigrationBatches.clear(); closeSheet(); };
          r.querySelector("[data-scan-next]").onclick = () => nativeScan(r);
        });
      } else if (result.isNew) {
        toast(message);
        const progress = root?.querySelector("#scanProgress");
        if (progress) { progress.hidden = false; progress.textContent = message; }
      }
      return "pending";
    }
    importAccounts({ accounts: result.accounts, unsupported: result.unsupported });
    return "done";
  } catch (error) {
    console.error("Could not read the Google Authenticator transfer QR.", error);
    toast(error.message || "Couldn't read that transfer code");
    return "done";
  }
}
export const scanAvailable = () => !!(P.BarcodeScanner || ("BarcodeDetector" in window && navigator.mediaDevices));

// Android: Google's code scanner (no camera permission needed).
export async function nativeScan(root) {
  const B = P.BarcodeScanner;
  try {
    const { available } = await B.isGoogleBarcodeScannerModuleAvailable();
    if (!available) {
      toast("Preparing scanner… try again in a moment");
      await B.installGoogleBarcodeScannerModule();
      return;
    }
    const { barcodes } = await B.scan({ formats: ["QR_CODE"] });
    const hit = barcodes?.find(b => b.rawValue?.startsWith("otpauth"));
    if (hit) handleScanned(hit.rawValue, root);
    else if (barcodes?.length) toast("That QR code isn't an authenticator code");
  } catch (err) {
    if (!/cancel/i.test(err?.message || "")) toast("Couldn't open the scanner");
  }
}

export function stopScan() {
  clearInterval(scanTimer);
  scanStream?.getTracks().forEach(t => t.stop());
  scanStream = null;
}
