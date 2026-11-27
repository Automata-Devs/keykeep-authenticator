# Changelog

## 1.2.0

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

## 1.1.0

- Import all QR parts in a Google Authenticator multi-QR transfer; indicate incomplete batches and collect the remaining parts during scanning.
- Preserve URL-safe and standard Base64 transfer data, including `+` padding/characters.
- Report unsupported transfer entries rather than silently dropping them.
- Add local privacy, settings, and third-party license notices.
- Assign Android version code 2 and emit versioned APK filenames.
