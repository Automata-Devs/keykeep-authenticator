# Changelog

## 0.7.3.1

- **Clearer unlock prompt:** the fingerprint and PIN prompt now says "Verify identity" and "Use your fingerprint or PIN to continue", instead of repeating "Keykeep".

## 0.7.3

- **Announcements:** Keykeep can now show a short message from the team, once per announcement. The website shows it as a banner on the home page.
- **Website:** a "Page not found" page, robots.txt and a sitemap, and an admin console for the team.

## 0.7.2.1

- **Fixed:** the QR scanner closed itself half a second after opening.
- **Update notifications arrive sooner:** Keykeep now checks for updates and changed terms about once an hour in the background (was every 6 hours), so you don't have to open the app to hear about a new version. Android may still delay this to save battery.

## 0.7.2

- **Keykeep's own QR scanner:** scanning now opens Keykeep's own camera screen with a frame, a flashlight button and Cancel, instead of Google's scanner. QR codes are read on your phone by a model built into the app, so nothing is downloaded from Google. Keykeep asks for camera access the first time you scan.
- **Faster transfers from Google Authenticator:** with several transfer QR codes, the camera stays open and shows your progress, so you can scan them one after another.
- **Fixed:** the Expand all / Collapse all icon in the menu now changes with its label.

## 0.7.1.2

- **Small maintenance update:** this release checks that the "Update available" notification arrives while Keykeep is closed. Nothing else changes.

## 0.7.1.1

- **Notifications while Keykeep is closed:** Keykeep now checks for updates and changed terms in the background (about every 6 hours, only with internet), so the notification arrives without opening the app. Each notification is shown once.
- **Terms stay current:** the Terms of Service and Privacy Policy are read from GitHub, so a change reaches you without an app update. Offline, the copy in the app is used.

## 0.7.1

- **Drag to reorder categories:** in Categories, hold a category and drag it to a new place. With a keyboard, focus its grip and use the arrow keys.
- **Proper notifications:** update and terms notifications now appear as normal notifications on their own "Updates and terms" channel, with the Keykeep shield as the icon. Keykeep no longer needs the "Alarms & reminders" access.

## 0.7.0

- **A cleaner look:** more space in the account cards, softer card edges and shadows, quieter section headers and rounder category chips. Same colours and layout.
- **Smoother animations:** cards, sheets and windows now open with a gentle spring (made with Motion).

## 0.6.3.1

- **Agree on first use:** a new install asks you to read and agree to the Terms of Service and Privacy Policy before you start.
- **Notifications question:** after that, Keykeep asks once whether it may send notifications (for updates and changed terms).

## 0.6.3

- **Notifications:** Keykeep sends a notification when an update is available, next to the Update available window.
- **Updated terms:** when the Terms of Service or Privacy Policy change, you get a notification and the new version opens in a window. Tap **I agree** to keep using Keykeep.

## 0.6.2.2

- The timer bar keeps its rounded ends all the way down to zero.

## 0.6.2.1

- **Nicer timer bar:** the countdown bar under each code is now a rounded bar on a subtle track, set slightly inside the card.

## 0.6.2

- **Never miss an update:** Keykeep checks for updates when it opens, when you return to it and every 30 minutes while it is open. When one is available, the Update available window opens; if you tap Later it reminds you again after a day, and a dot on the menu button shows that an update is waiting.

## 0.6.1.1

- **Smoother scrolling:** the stretch effect at the end of a list now only stretches the part that scrolls (your codes, a settings page or a sheet), instead of the whole screen including the search bar.

## 0.6.1

- **Pull to refresh:** drag the account list down and let go to refresh your codes, sync (when signed in) and check for updates.
- **One-tap updates:** when a new version is available, Keykeep shows it in a window with what's new; tap **Update** and it downloads and installs it right away.
- **Clearer dialogs:** confirmations (delete, erase, sign out), errors and updates now open as a window in the middle of the screen. Small notices like "code copied" still appear briefly at the top.
- **New installs start with the classic Keykeep icon**, and the shield on every app icon is a little smaller.
- The **Import codes** button on the empty screen no longer looks disabled.
- The Encryption note was removed from Settings.

## 0.6.0

- **Lucide icons are back**, with new icons for categories (layers), expand/collapse all, import (download) and export.
- The **App icon** row in Settings shows your current app icon.
- The **Erase all data** trash can is red, like its label.
- The button that clears the search is now a clean ✕ in the text colour.
- **12 languages:** English, Chinese, Hindi, Spanish, Arabic, Portuguese, Russian, Japanese, German, French, Turkish and Dutch. Keykeep follows your phone's language; change it in Settings → Appearance → Language.
- **Check for updates** in the menu and Settings. Keykeep can download a new version and install it, after checking it against the published SHA-256 checksum. It also checks quietly every few hours.
- **Quick guide** for new users (menu → Quick guide), shown once on a new install.
- **Terms of Service and Privacy Policy**, readable in the app. Signing in or creating a Keykeep account means agreeing to them.
- **Rate limits** on wrong passwords, failed unlocks, password-reset emails, imports, new accounts and update checks.
- Each font in the Font menu is shown in that font.
- Account cards no longer show a letter tile.
- With biometric unlock on, the cards' entrance animation plays after unlocking instead of behind the lock screen.

## 0.5.2

- **New version numbers:** Keykeep is still in development, so versions now start with 0 (1.5.1 became 0.5.1, and so on). Updates install normally over earlier versions.
- **New icons:** every icon in the app now comes from Font Awesome.
- **One config file:** the app name, version, timings, default settings and features are set in src/data/app.config.json. See "Configuration" in the README.

## 0.5.0

- **Keykeep accounts:** create an account (email + password, or Google) to sync your codes and categories between devices. Everything is end-to-end encrypted on the phone with your password before upload (AES-256-GCM, PBKDF2 key), so the server can't read it. Includes sign out, password reset and delete account. Requires a Firebase project; see docs/FIREBASE-SETUP.md.
- **App icon:** choose between **Seasonal** (changes with the seasons) and **Classic** (the orange icon all year), next to the extra icons.
- **Notifications** are redesigned: a themed card that slides down from the top, follows light and dark mode, stays visible above open sheets and no longer collides with Android/Samsung pop-ups at the bottom. Tap or swipe up to dismiss.

## 0.4.5

- Fix the fingerprint prompt showing its message twice.
- Fix a console error when a deleted account's card animates out.
- Reorganise the project: the app now lives in src/ as small JavaScript modules (core, ui, pages, features) and component stylesheets; build scripts are in tools/ and source artwork in design/. See "Project structure" in the README.

## 0.4.4

- Make the shield on the default Keykeep app icon as big as on the seasonal and other app icons.

## 0.4.3

- The Keykeep icon now changes with the seasons automatically: Winter (December–February), Spring (March–May) and Autumn (September–November); the classic icon the rest of the year.
- Seasonal icons can no longer be picked by hand. The schedule is set in app-icons.json ("months").
- Holo, Chrome, Aurora, Midnight, Ocean, Sunset and Rose Gold can still be chosen, and stay as chosen all year.

## 0.4.1

- Remove Keykeep Plus. Keykeep is completely free again: no limits on codes or categories, and all 12 app icons are available to everyone.
- Remove the RevenueCat billing plugins.

## 0.3.2

- Six more fonts in Settings → Appearance → Font: Manrope, DM Sans, Plus Jakarta Sans, Outfit, Nunito and IBM Plex Sans (all SIL Open Font License).
- Fonts are now stored one folder per family in fonts/, and fonts/fonts.css is generated from those folders (npm run fonts).

## 0.3.1

- Fix Google Authenticator transfer QR codes failing to import (about half of them were rejected because of how their batch number is stored).
- Fix the scanner reopening over and over during multi-part transfers. Keykeep now waits for you to tap Scan next, and tells you if you scanned the same QR code twice.
- Remove the "Import from an app" guides. Android doesn't let one app read another app's codes, so the feature couldn't import codes directly. Importing by QR code, file or pasted links is unchanged, including 2FAS, Bitwarden and andOTP export files.

## 0.3.0

- 12 illustrated app icons in Settings → Appearance → App icon, each with a glossy 3D shield: the classic Keykeep icon; seasonal scenes for Spring (blossoms), Summer (sun rays), Autumn (falling leaves) and Winter (snowflakes); and Holo, Chrome, Aurora, Midnight, Ocean, Sunset and Rose Gold.
- New "Import from an app" flow with step-by-step guides for Google Authenticator, Aegis, 2FAS, Bitwarden Authenticator, Ente Auth, andOTP, Microsoft Authenticator and Authy. Keykeep can open the source app for you, then scan or pick its export in one tap.
- Import 2FAS (.2fas), Bitwarden Authenticator and andOTP exports.
- The menu button now sits inside the search bar.

## 0.2.0

- Encrypt all account data on Android with an AES key kept in the Android Keystore; migrate existing unencrypted data automatically.
- Add optional biometric unlock (fingerprint, face or screen lock), re-locking after 10 seconds in the background.
- Make screenshot blocking work in the Android app.
- New full-screen Settings page; move "Hide codes" there.
- New category manager: create, rename, delete and reorder categories.
- Replace the menu pop-up with a drawer that slides in from the right.
- Centre the logo in the header, drop the title text, and make the add button icon-only without a glow.
- Swipe pop-ups down (and the drawer to the right) to close them; the blurred background now fades out as smoothly as it fades in.
- Custom dropdowns that match the app's style.
- Font choice: System default (new default), Inter or Geist.

## 0.1.1

- Import all QR parts in a Google Authenticator multi-QR transfer; indicate incomplete batches and collect the remaining parts during scanning.
- Preserve URL-safe and standard Base64 transfer data, including `+` padding/characters.
- Report unsupported transfer entries rather than silently dropping them.
- Add local privacy, settings, and third-party license notices.
- Assign Android version code 2 and emit versioned APK filenames.
