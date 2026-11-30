<p align="center">
  <img src="https://github.com/Automata-Devs/keykeep-authenticator/blob/main/src/assets/app-icons/default.png" width="96" height="96" alt="Keykeep logo" />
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
- **Optional Keykeep account** to sync your codes between devices — end-to-end encrypted with your password, so only you can read them. No account needed to use the app.
- **No ads, no tracking.**
- Light and dark mode, a choice of 9 fonts, and **illustrated app icons** — the Keykeep icon changes with the seasons, and you can pick Holo, Chrome, Aurora and more.

<p align="center"><img src="docs/app-icons.png" width="720" alt="Keykeep app icons" /></p>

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

Set `android/local.properties` to your SDK path (`sdk.dir=...`) first. The APK is written to `build/keykeep-<version>.apk`. For every new build, raise `app.version` and `app.versionCode` in `src/data/app.config.json` (see [Configuration](#configuration)).

| Command | What it does |
| --- | --- |
| `npm run config` | Copies name, ID and version from `src/data/app.config.json` into `package.json`, Android and Capacitor (also runs automatically with `web`, `sync` and `apk`) |
| `npm run preview` | Serves the app from `src/` at http://localhost:5173 for testing in a browser |
| `npm run web` | Builds `www/` (the folder Capacitor packages) from `src/` |
| `npm run sync` | `web` + copies it into the Android project |
| `npm run apk` | `sync` + builds the APK into `build/` |
| `npm run fonts` | Regenerates `src/assets/fonts/fonts.css` from the font folders |
| `npm run ui-icons` | Regenerates `src/js/core/icons.js` from Font Awesome Free, using the icon list in `design/ui-icons.json` |
| `npm run vendor` | Re-bundles the Firebase SDK into `src/vendor/firebase.js` |
| `npm run icons` | Regenerates the launcher icons, splash screens and icon previews from `design/` |

## Project structure

```
src/                    The app (plain HTML, CSS and JavaScript modules — no bundler)
  index.html
  manifest.webmanifest
  sw.js                 Offline cache for the browser version
  js/
    main.js             Entry point: wires up events and starts the app
    core/               state & storage, TOTP, icons, DOM helpers, platform (Capacitor plugins)
    ui/                 account list, dialogs & dropdowns, side menu, appearance
    pages/              full-screen pages: settings, categories, app icons, privacy
    features/           accounts, QR scanning, import/export, import formats, security
  css/
    main.css            Imports the component stylesheets in order
    base.css · header.css · list.css · overlays.css · pages.css · lock.css
  assets/               logo, app-icon previews, fonts (one folder per family)
  data/app.config.json  App name, ID, version, timings, default settings and feature switches (see Configuration)
  data/app-icons.json   App icons, incl. the seasonal schedule ("months")
  data/firebase.config.json  Firebase project settings for accounts & sync (see docs/FIREBASE-SETUP.md)
  vendor/firebase.js    Bundled Firebase SDK (npm run vendor)
firebase/               Firestore security rules
design/                 Source artwork for the launcher icons and splash screens, and ui-icons.json (which Font Awesome icon the app uses where)
tools/                  Build scripts (web, fonts, icons, APK packaging)
android/                Native Android project (Capacitor), incl. the icon & screenshot plugins
docs/                   Images for this README
```

The app is wrapped with [Capacitor](https://capacitorjs.com/). Generated folders — `www/`, `build/` and `node_modules/` — are not committed.

## Configuration

Everything below lives in **`src/data/app.config.json`**. Change a value, then run `npm run apk` (or reload `npm run preview` in the browser). A missing or invalid value never breaks the app: it falls back to the built-in default and logs a warning in the console.

### `app` — name, ID and version

| Key | What it does |
| --- | --- |
| `name` | App name on the home screen, in the fingerprint prompt and in Settings |
| `id` | Android application ID. **Changing it installs as a separate app** (existing users won't get it as an update), and Google sign-in needs the new ID registered in Firebase |
| `version` | Version shown to users, e.g. `0.5.2`. Also names the APK file |
| `versionCode` | Whole number Android uses to recognise updates. **Raise it by 1 for every release** |

These are copied into `package.json`, `package-lock.json`, `capacitor.config.json`, `android/app/build.gradle`, `strings.xml`, `index.html` and `manifest.webmanifest` automatically. Don't edit them there.

### `timings`

| Key | Default | What it does |
| --- | --- | --- |
| `autoLockAfterSeconds` | `10` | With biometric unlock on, lock the app after it has been in the background this long |
| `revealCodeForSeconds` | `15` | With "Hide codes" on, how long a tapped code stays visible |
| `toastSeconds` | `2.6` | How long notifications stay on screen |
| `syncUploadDelaySeconds` | `1.5` | Wait this long after a change before uploading it (groups quick edits into one upload) |
| `forgetDeletionsAfterDays` | `120` | How long synced deletions are remembered. A device that stays offline longer than this can bring deleted accounts back, so don't set it too low |
| `scanRepeatCooldownSeconds` | `1.5` | Ignore the same QR code for this long after scanning it |

### `defaults` — settings for new installs

Used for new installs and after **Erase all data**. Existing users keep their own choices.

| Key | Values |
| --- | --- |
| `theme` | `"system"`, `"light"` or `"dark"` |
| `font` | `"system"` or a font ID from `src/js/ui/appearance.js` |
| `sort` | `"manual"` (order added) or `"az"` |
| `haptics` | `true` / `false` |
| `hideCodes` | `true` / `false` — show dots until a code is tapped |
| `hideCodesWhenLeaving` | `true` / `false` |
| `blockScreenshots` | `true` / `false` |

Biometric unlock always starts off, because it must be confirmed with a fingerprint before it can be turned on.

### `features` — turn parts of the app on or off

Set to `false` to remove a feature completely, including its buttons in the menu and Settings.

| Key | What turns off |
| --- | --- |
| `sync` | Keykeep accounts and syncing (the Account section disappears) |
| `biometricUnlock` | Biometric unlock and the lock screen |
| `blockScreenshots` | Screenshot blocking (screenshots are always allowed) |
| `import` | Import codes (menu, Settings and the empty-screen button). Adding accounts with + still works |
| `export` | Export codes |
| `appIcons` | The app icon picker; the classic icon is always used |

### Interface icons

All interface icons come from [Font Awesome Free](https://fontawesome.com/search?ic=free) (Solid style). To change one, edit **`design/ui-icons.json`**: the left side is the name the app uses, the right side is the Font Awesome icon name (as shown on fontawesome.com). Use `"regular:star"` or `"brands:github"` to take one icon from another free style. Then run `npm run ui-icons`. An unknown name stops the script with a list of what's wrong.

## Privacy

See [PRIVACY.md](PRIVACY.md). In short: codes are generated on your phone. Without an account your keys never leave it; with an account they are synced end-to-end encrypted. Account setup for developers: [docs/FIREBASE-SETUP.md](docs/FIREBASE-SETUP.md).

## License

**Copyright © 2026 Automata Devs. All rights reserved.**

This is **not** open-source software. The code is published so people can see how it works. You may not copy, modify, redistribute or publish it (including on app stores), or reuse the Keykeep name, logo or icons, without written permission. See [LICENSE](LICENSE) for the full terms.

Third-party fonts, icons and libraries keep their own licences — see [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md).

Keykeep is an independent app and is not affiliated with Google or Microsoft.
