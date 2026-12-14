// QR code scanning: Keykeep's own scanner on Android (ML Kit, built into the app) or the browser camera.
import { TIMINGS } from "../core/config.js";
import { $, esc, toast } from "../core/dom.js";
import { t } from "../core/i18n.js";
import { icon } from "../core/icons.js";
import { P } from "../core/platform.js";
import { pendingMigrationBatches } from "../core/state.js";
import { addFromUri } from "./accounts.js";
import { collectMigrationPart, parseMigration } from "./import-formats.js";
import { importAccounts } from "./transfer.js";
import { closeSheet } from "../ui/dialogs.js";

export let scanStream, scanTimer, scanBusy = false, lastScannedRaw = "", lastScanAt = 0;
let lastWrongAt = 0, overlay = null, scanHandle = null;
export async function startScan(root) {
  if (P.BarcodeScanner) return nativeScan();
  try {
    scanStream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: "environment" } });
  } catch { toast(t("scan.cameraUnavailable")); return; }
  root.innerHTML = `<h2>${esc(t("scan.title"))}</h2><p class="sub">${esc(t("scan.pointCamera"))}</p>
    <p class="scan-progress" id="scanProgress" aria-live="polite" hidden></p>
    <video class="scanner" playsinline muted autoplay></video>
    <div class="btns"><button class="btn" type="button" data-cancel>${esc(t("common.cancel"))}</button></div>`;
  root.querySelector("[data-cancel]").onclick = closeSheet;
  const video = root.querySelector("video");
  video.srcObject = scanStream;
  const detector = new BarcodeDetector({ formats: ["qr_code"] });
  scanBusy = false;
  lastScannedRaw = "";
  lastScanAt = lastWrongAt = 0;
  scanTimer = setInterval(async () => {
    if (scanBusy || !video.videoWidth) return;
    scanBusy = true;
    try {
      onCodes((await detector.detect(video)).map(b => b.rawValue), root);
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
        ? t("scan.partScanned", { received: result.partsReceived, total: result.batchSize })
        : t("scan.partAgain", { index: result.partIndex });
      if (result.isNew) {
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
    toast(error.message || t("scan.transferFailed"));
    return "done";
  }
}
export const scanAvailable = () => !!(P.BarcodeScanner || ("BarcodeDetector" in window && navigator.mediaDevices));

/** Handles the QR codes seen in one camera frame (both scanners). */
function onCodes(values, root) {
  const raw = values.find(v => v?.startsWith("otpauth"));
  const now = Date.now();
  if (!raw) {
    if (values.length && now - lastWrongAt > TIMINGS.scanRepeatCooldown) { lastWrongAt = now; toast(t("scan.notAuthenticator"), "info"); }
    return;
  }
  if (raw === lastScannedRaw && now - lastScanAt <= TIMINGS.scanRepeatCooldown) return;
  lastScannedRaw = raw;
  lastScanAt = now;
  if (handleScanned(raw, root) !== "pending") stopScan();
}

export const scanOpen = () => !!overlay;

/**
 * Android: Keykeep's own scanner. The ML Kit plugin shows the camera behind the (now transparent)
 * WebView, with Keykeep's frame and buttons on top. The barcode model is part of the app, so
 * nothing is downloaded and the camera image never leaves the phone.
 */
export async function nativeScan() {
  const B = P.BarcodeScanner;
  try {
    let { camera } = await B.checkPermissions();
    if (camera !== "granted") ({ camera } = await B.requestPermissions());
    if (camera !== "granted") { toast(t("scan.cameraDenied")); return; }
  } catch { toast(t("scan.openFailed")); return; }
  closeSheet();
  overlay = document.createElement("div");
  overlay.className = "scan-overlay";
  overlay.setAttribute("role", "dialog");
  overlay.setAttribute("aria-label", t("scan.title"));
  overlay.innerHTML = `<div><h2>${esc(t("scan.title"))}</h2><p>${esc(t("scan.pointCamera"))}</p></div>
    <div class="scan-frame" aria-hidden="true"></div>
    <div class="scan-bottom"><p class="scan-progress" id="scanProgress" aria-live="polite" hidden></p>
    <div class="btns"><button class="btn" type="button" data-cancel>${esc(t("common.cancel"))}</button>
    <button class="btn" type="button" data-torch aria-pressed="false" hidden>${icon("torch")}${esc(t("scan.torch"))}</button></div></div>`;
  document.body.append(overlay);
  document.body.classList.add("scan-active");
  const mine = overlay;
  overlay.querySelector("[data-cancel]").onclick = stopScan;
  lastScannedRaw = "";
  lastScanAt = lastWrongAt = 0;
  try {
    scanHandle = await B.addListener("barcodesScanned", ({ barcodes }) => onCodes((barcodes || []).map(b => b.rawValue), mine));
    await B.startScan({ formats: ["QR_CODE"], lensFacing: "BACK" });
    if (overlay !== mine) return B.stopScan(); // cancelled while the camera was starting
    if ((await B.isTorchAvailable()).available) {
      const torch = mine.querySelector("[data-torch]");
      torch.hidden = false;
      torch.onclick = async () => {
        await B.toggleTorch();
        torch.setAttribute("aria-pressed", String((await B.isTorchEnabled()).enabled));
      };
    }
  } catch (error) {
    console.error("Could not start the scanner.", error);
    if (overlay === mine) { stopScan(); toast(t("scan.openFailed")); }
  }
}

/** Stops the browser camera, which lives in the sheet (closing the sheet calls this). */
export function stopWebScan() {
  clearInterval(scanTimer);
  scanStream?.getTracks().forEach(t => t.stop());
  scanStream = null;
}

/** Stops whichever scanner is open. */
export function stopScan() {
  stopWebScan();
  if (!overlay) return;
  overlay.remove();
  overlay = null;
  document.body.classList.remove("scan-active");
  scanHandle?.remove();
  scanHandle = null;
  P.BarcodeScanner?.stopScan().catch(() => {});
}
