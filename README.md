<p align="center">
  <img src="icon.svg" width="96" height="96" alt="Keykeep logo" />
</p>

<h1 align="center">Keykeep Authenticator</h1>

<p align="center">
  All your two-factor codes — Google, Microsoft, GitHub and everything else — in one private, offline Android app.
</p>

<p align="center">
  <a href="../../releases/latest"><b>⬇ Download the latest APK</b></a>
</p>

---

## Features

- **Time-based codes (TOTP)** for any service that supports authenticator apps, with 6- or 8-digit codes and custom periods.
- **Categories** — group accounts into folders, collapse them, and create, rename, delete or reorder them in the category manager.
- **Favorites**, search, A–Z sorting and a smooth countdown bar with a preview of the next code.
- **Easy setup** — scan a QR code, paste an `otpauth://` link, or type the setup key.
- **Import from other apps** — Google Authenticator transfer QR codes (including multi-part transfers), and export files from Aegis, 2FAS, Bitwarden Authenticator, Ente Auth and andOTP.
- **Export** — a full Keykeep backup, or links that other authenticator apps can import.
- **Security**
  - Secret keys are encrypted on the device with an AES key held in the Android Keystore.
  - Optional biometric unlock (fingerprint, face or screen lock).
  - Screenshot and app-switcher blocking.
  - Hide codes until tapped, and automatically when you leave the app.
- **No account, no cloud, no ads, no tracking.** Everything stays on your phone.
- Light and dark mode, a choice of 9 fonts, and **12 illustrated app icons** — seasonal scenes, Holo, Chrome, Aurora and more.

<p align="center"><img src="docs/app-icons.png" width="720" alt="Keykeep app icons" /></p>

## Keykeep Plus

Keykeep is free for up to 50 codes and 100 categories. **Keykeep Plus** — €0.99/month with a 7-day free trial, or €4.99 once — unlocks unlimited codes and categories and 7 extra app icons. Payments run through RevenueCat (Google Play Billing on Play, Stripe for the APK). Setup: [docs/PLUS-SETUP.md](docs/PLUS-SETUP.md).

## Install

1. Download `keykeep-<version>.apk` from the [latest release](../../releases/latest) on your Android phone.
2. Open it and allow installing from your browser or file manager when Android asks.
3. Export a backup from **Menu → Export codes** and keep it somewhere safe.

> Current releases are debug-signed test builds. Android may show a Play Protect warning; choose **Install anyway**.

## Building from source

The source is public for transparency. Building it for your own testing is fine; redistributing it is not (see [License](#license)).

Requirements: Node.js 20+, JDK 21 and the Android SDK (platform 36).

```powershell
npm ci
npm run apk
```

Set `android/local.properties` to your SDK path (`sdk.dir=...`) first. The APK is written to `build/keykeep-<version>.apk`. Bump `version` in `package.json` and `versionCode` / `versionName` in `android/app/build.gradle` for every new build.

Other scripts:

| Command | What it does |
| --- | --- |
| `npm run web` | Copies the web app into `www/` |
| `npm run sync` | `web` + syncs it into the Android project |
| `npm run icons` | Regenerates the launcher icons and splash screens from `assets/keykeep-mark.svg` |

The app is plain HTML, CSS and JavaScript (`index.html`, `styles.css`, `app.js`) wrapped with [Capacitor](https://capacitorjs.com/). You can preview it in a browser by serving the folder, e.g. `npx http-server`.

## Privacy

See [PRIVACY.md](PRIVACY.md). In short: Keykeep has no servers. Codes are generated on your phone and your keys never leave it unless you export them yourself.

## License

**Copyright © 2026 Automata Devs. All rights reserved.**

This is **not** open-source software. The code is published so people can see how it works. You may not copy, modify, redistribute or publish it (including on app stores), or reuse the Keykeep name, logo or icons, without written permission. See [LICENSE](LICENSE) for the full terms.

Third-party fonts, icons and libraries keep their own licences — see [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md).

Keykeep is an independent app and is not affiliated with Google or Microsoft.
