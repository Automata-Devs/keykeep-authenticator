# Keykeep privacy notice

**Last updated: 27 November 2026**

Keykeep is an independent, local-first authenticator. This build has no Keykeep account, analytics, advertising, or cloud-sync service.

## Data on your device

Account labels, category names, TOTP secret keys, and app preferences are stored only on your device. In the Android app they are encrypted with AES using a key held in the Android Keystore, so they cannot be read from a copy of the app's files. Anyone who can use your unlocked phone and open the app can still see your codes; turn on **Biometric unlock** to require your fingerprint, face or screen lock. The browser preview stores data unencrypted in local browser storage. Android cloud/device backup is disabled for this app, but that is not a substitute for a backup you control.

Codes are calculated on the device. When you choose to copy a code, the code is placed on the system clipboard, where other apps or the operating system may be able to access it. Export files and provisioning links contain the original secret keys in unencrypted form. Import files are read locally.

## Optional scanning and network

QR scanning starts only after you choose the scan action. Android uses Google's code-scanner module; the module may need to be downloaded from Google Play services. Scanned authenticator setup data is processed on-device. Keykeep does not send account names, secret keys, or generated codes to a Keykeep server.

The app's Android permission list includes internet access for the optional scanner module and its dependencies. The normal code-generation, grouping, search, import, and export functions do not require a Keykeep service.

## Purchases (Keykeep Plus)

If you buy Keykeep Plus, the purchase is processed by Google Play (for the Play Store version) or by Stripe (for the downloadable APK), and managed by RevenueCat. They receive a random customer ID created on your device and your purchase details, so your subscription can be checked and restored. They never receive your account names, secret keys or codes. Their own privacy policies apply to the payment data you give them.

## Privacy controls and deletion

You can mask codes, automatically mask them when the app is backgrounded, and (on Android) block screenshots and app-switcher previews. You can also require biometric unlock. These protections reduce exposure; they cannot protect a rooted or otherwise compromised device.

Use **Settings → Erase all data** to remove Keykeep's stored accounts, categories, and preferences. Uninstalling or clearing the app's storage also removes them. Export a backup first if you need to keep your keys.

## Distribution information

This notice describes the current offline app build, not a hosted service. Before public distribution, the publisher should add its legal identity and a privacy contact, check the notice against the actual release and jurisdictions where it is offered, and provide any privacy-policy URL required by an app store. This notice is not legal advice or a guarantee of regulatory compliance.
