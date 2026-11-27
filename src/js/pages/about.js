// Privacy & legal page.

export function aboutPage(root) {
  root.innerHTML = `
    <p class="legal-copy"><strong>Independent app.</strong> Keykeep is not affiliated with or endorsed by Google or Microsoft. Google Authenticator is a Google LLC product and trademark; support for its account-transfer QR format is an interoperability feature only.</p>
    <p class="legal-copy"><strong>Your data.</strong> Account names, categories and secret keys are stored only on this device. In the Android app they are encrypted with a key held in the Android Keystore. Keykeep has no account, analytics, ads or cloud sync.</p>
    <p class="legal-copy"><strong>Optional features.</strong> QR scanning runs only when you start it. The Android scanner may download Google's scanner module. Copying a code puts it on the device clipboard; exports contain unencrypted secret keys. Handle both carefully.</p>
    <p class="legal-copy">This software and its compatibility are provided without a guarantee. Keep a safe backup and verify recovery codes with each service. See <code>PRIVACY.md</code> and <code>THIRD_PARTY_NOTICES.md</code>.</p>`;
}
