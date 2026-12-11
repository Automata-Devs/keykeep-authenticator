# Keykeep Privacy Policy

**Last updated: 11 December 2026**

Keykeep is an independent, local-first authenticator made by Automata Devs ("we", "us"). This policy explains what data the Keykeep app and the optional Keykeep account and sync service handle, and why. In short: your codes stay on your phone, and if you choose to sync them, they are encrypted with your password before they leave it. The Keykeep app has no analytics, tracking or advertising. The website shows ads (see section 5).

**Who is responsible:** Automata Devs, based in the Netherlands, is the controller for the personal data described here. Automata Devs is a non-commercial project and is not registered with the Dutch Chamber of Commerce (KVK). You can reach us through the [contact form](https://automata-devs.github.io/keykeep-authenticator/contact.html).

## 1. Data on your device

Account labels, category names, TOTP secret keys, and app preferences are stored on your device. In the Android app they are encrypted with AES using a key held in the Android Keystore, so they cannot be read from a copy of the app's files. Anyone who can use your unlocked phone and open the app can still see your codes; turn on **Biometric unlock** to require your fingerprint, face or screen lock. The browser preview stores data unencrypted in local browser storage. Android cloud/device backup is disabled for this app, but that is not a substitute for a backup you control.

Codes are calculated on the device. When you copy a code, it is placed on the system clipboard, where other apps or the operating system may be able to access it. Export files and provisioning links contain the original secret keys in unencrypted form. Import files are read locally.

We do not receive any of this data unless you turn on sync (section 3).

## 2. QR scanning

QR scanning starts only after you choose the scan action. Keykeep asks for camera access the first time you scan, and uses the camera only while the scanner is open. The QR code is read on the device by a barcode model that is part of the app (Google ML Kit, running offline); the camera image and the scanned setup data are not sent to us or to Google.

## 3. Keykeep account and sync (optional)

You can use Keykeep without an account. If you create one to sync between devices:

- **Email address and sign-in.** Your email address and sign-in details are handled by Google Firebase Authentication. If you sign in with Google, Firebase receives your Google account's email address and ID.
- **Your synced codes are end-to-end encrypted.** Your accounts, categories and deletion markers are encrypted on your device (AES-256-GCM, with a key derived from your password using PBKDF2) before they are uploaded to Google Cloud Firestore. The server only stores this encrypted copy, so nobody else — including us and Google — can read your secret keys or account names. App settings are not synced.
- **Lost password.** If you forget your password, the encrypted copy can't be recovered; the codes on your devices are not affected.
- **Technical data.** Like any online service, Firebase processes technical data such as your IP address and device information to operate and secure the service.

**Legal basis:** we process this data to provide the sync service you asked for (performance of a contract, Article 6(1)(b) GDPR).

**Retention and deletion:** your account and encrypted copy are kept until you delete them. **Settings → Keykeep account → Delete account** permanently deletes your account and your synced data. Signing out keeps your codes on the device.

## 4. Update checks and terms

To find new versions, the app contacts the GitHub API (api.github.com) when you tap **Check for updates** and automatically at most every few hours, also while the app is closed. To check whether these terms or this policy changed, it reads them from GitHub (raw.githubusercontent.com) in the same way. No personal data is sent with these requests, but GitHub can see your IP address and device's user agent, as with any website. When you choose to update, the new APK is downloaded from GitHub and checked against the SHA-256 checksum GitHub publishes before Android installs it. GitHub's handling of this data is described in the [GitHub Privacy Statement](https://docs.github.com/site-policy/privacy-policies/github-general-privacy-statement).

**Legal basis:** our legitimate interest in keeping the app secure and up to date (Article 6(1)(f) GDPR).

## 5. Website and contact form

The Keykeep website is hosted on GitHub Pages and Cloudflare Pages and loads a few files from jsDelivr and Google (gstatic.com). Like any website, these services see your IP address and browser details. The website has no analytics.

**Ads:** the home page and the Terms and Privacy page show ads from Google AdSense. Google and its advertising partners may use cookies and similar technologies to show ads, measure them and, if you agree, personalise them based on your visits to this and other websites. In the EU, EEA, UK and Switzerland, Google's consent message asks for your permission before these cookies are used; without it, Google shows only limited, non-personalised ads. You can change your choice at any time with the "Privacy and cookie settings" link that Google shows on these pages, and manage personalised ads at [Google My Ad Center](https://myadcenter.google.com). How Google uses this data is described at [How Google uses information from sites that use its services](https://policies.google.com/technologies/partner-sites). The account and contact pages show no ads.

**Legal basis for ads:** your consent (Article 6(1)(a) GDPR), which you can withdraw at any time.

**Other storage:** apart from ads, the website only stores what it needs to work, in your browser: the account page keeps you signed in (Firebase Authentication, in your browser's storage), and the contact form remembers when you last sent a message, to limit spam. These are strictly necessary, which the Dutch Telecommunications Act (Article 11.7a) allows without consent. You can clear them at any time in your browser.

If you send a message with the contact form, we store your email address, the topic, your message and, if you give them, your name and app version in Google Cloud Firestore, with the time it was sent. We use this only to read and answer your message. Please don't include secret keys, codes or passwords.

**Legal basis:** our legitimate interest in answering your questions and reports (Article 6(1)(f) GDPR).

**Retention:** we delete messages within 12 months after we have handled them, or sooner if you ask.

## 6. Who processes data for us

- **Google (Firebase Authentication and Cloud Firestore)** — only if you create a Keykeep account or send a message with the contact form. Google may process data outside your country, including in the United States, under its standard contractual safeguards.
- **GitHub** — for update checks, downloads and hosting the website.
- **Cloudflare** — hosts a copy of the website (Cloudflare Pages).
- **Google AdSense** — shows ads on the website (not in the app). With your consent, Google and its advertising partners act as independent controllers for ad personalisation.
- **jsDelivr** — delivers some of the website's files.

We do not sell your data. Apart from the website ads described above, we don't share it with anyone else, and we don't use your app or account data for advertising or profiling.

## 7. Your rights

Depending on where you live (for example under the EU/UK GDPR), you can ask to access, correct, delete or export your personal data, object to or restrict its processing, and complain to your data protection authority (in the Netherlands: the [Autoriteit Persoonsgegevens](https://www.autoriteitpersoonsgegevens.nl)). Send requests through the contact form; we answer within one month. Most of this you can do yourself in the app: export your codes, erase all data, or delete your Keykeep account. Because synced data is end-to-end encrypted, we can't read it or hand it over in readable form.

## 8. Security controls

You can mask codes, automatically mask them when the app is backgrounded, and (on Android) block screenshots and app-switcher previews. You can also require biometric unlock. The app limits repeated password, unlock and import attempts. These protections reduce exposure; they cannot protect a rooted or otherwise compromised device.

Use **Settings → Erase all data** to remove Keykeep's stored accounts, categories, and preferences from the device. Uninstalling or clearing the app's storage also removes them. Export a backup first if you need to keep your keys.

## 9. Children

Keykeep is not directed at children. You need to be at least 16 (in the EU) or the age of digital consent where you live to create a Keykeep account.

## 10. Changes and contact

We may update this policy; the date at the top shows the latest version, and we will point out important changes in the app or on the GitHub repository.

Questions or privacy requests: use the [contact form](https://automata-devs.github.io/keykeep-authenticator/contact.html) on the website, or open an issue on the [Keykeep GitHub repository](https://github.com/Automata-Devs/keykeep-authenticator/issues). Please don't include secret keys or codes in an issue.

See also the [Terms of Service](TERMS.md).
