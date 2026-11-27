# Keykeep privacy notice

**Last updated: 27 November 2026**

Keykeep is an independent, local-first authenticator. This build has no Keykeep account, analytics, advertising, or cloud-sync service.

## Data on your device

Account labels, category names, TOTP secret keys, and app preferences are stored only on your device. In the Android app they are encrypted with AES using a key held in the Android Keystore, so they cannot be read from a copy of the app's files. Anyone who can use your unlocked phone and open the app can still see your codes; turn on **Biometric unlock** to require your fingerprint, face or screen lock. The browser preview stores data unencrypted in local browser storage. Android cloud/device backup is disabled for this app, but that is not a substitute for a backup you control.

Codes are calculated on the device. When you choose to copy a code, the code is placed on the system clipboard, where other apps or the operating system may be able to access it. Export files and provisioning links contain the original secret keys in unencrypted form. Import files are read locally.

## Optional scanning and network

QR scanning starts only after you choose the scan action. Android uses Google's code-scanner module; the module may need to be downloaded from Google Play services. Scanned authenticator setup data is processed on-device. Keykeep does not send account names, secret keys, or generated codes to a Keykeep server.

The app's Android permission list includes internet access for the optional scanner module and its dependencies. The normal code-generation, grouping, search, import, and export functions do not require a Keykeep service.

## Keykeep account (optional)

You can use Keykeep without an account. If you create one to sync between devices:

- Your **email address** and sign-in details are handled by Google Firebase Authentication. If you sign in with Google, Firebase receives your Google account's email and ID.
- Your codes and categories are **encrypted on your device** (AES-256-GCM, with a key derived from your password) before they are uploaded to Google Cloud Firestore. The server only stores this encrypted copy, so nobody else — including the app's publisher — can read your secret keys. App settings are not synced.
- If you forget your password, the encrypted copy can't be recovered; the codes on your devices are not affected.
- **Settings → Keykeep account → Delete account** permanently deletes your account and your synced data. Signing out keeps your codes on the device.

## Privacy controls and deletion

You can mask codes, automatically mask them when the app is backgrounded, and (on Android) block screenshots and app-switcher previews. You can also require biometric unlock. These protections reduce exposure; they cannot protect a rooted or otherwise compromised device.

Use **Settings → Erase all data** to remove Keykeep's stored accounts, categories, and preferences. Uninstalling or clearing the app's storage also removes them. Export a backup first if you need to keep your keys.

## Distribution information

This notice describes the current offline app build, not a hosted service. Before public distribution, the publisher should add its legal identity and a privacy contact, check the notice against the actual release and jurisdictions where it is offered, and provide any privacy-policy URL required by an app store. This notice is not legal advice or a guarantee of regulatory compliance.
