// The account page: create an account, sign in (email or Google), reset the password, and delete
// the account with its synced vault (Firestore "vaults/{uid}", the same document the app uses).
// Creating an account here only creates the sign-in; the app makes the encrypted vault on first sign-in.
import { loadFirebase } from "./firebase.js";

const $ = s => document.querySelector(s);
const show = (id, on = true) => $(id).classList.toggle("hidden", !on);

const MESSAGES = {
  "auth/email-already-in-use": "There's already an account with this email. Sign in instead.",
  "auth/invalid-email": "That email address doesn't look right.",
  "auth/invalid-credential": "Wrong email or password.",
  "auth/invalid-login-credentials": "Wrong email or password.",
  "auth/wrong-password": "Wrong password.",
  "auth/user-not-found": "Wrong email or password.",
  "auth/weak-password": "Choose a stronger password (at least 8 characters).",
  "auth/too-many-requests": "Too many tries. Wait a few minutes and try again.",
  "auth/network-request-failed": "No connection. Check your internet and try again.",
  "auth/popup-closed-by-user": "Google sign-in was closed before it finished.",
  "auth/cancelled-popup-request": "Google sign-in was closed before it finished.",
  "auth/popup-blocked": "Your browser blocked the Google window. Allow pop-ups for this site and try again.",
  "auth/unauthorized-domain": "Google sign-in isn't set up for this website yet. Use email and password for now.",
  "auth/requires-recent-login": "For your safety, sign in again and then delete your account.",
};
const message = e => MESSAGES[e?.code] || e?.message || "Something went wrong. Try again.";

const fb = await loadFirebase();
if (!fb) { show("#loading", false); show("#unavailable"); }

if (fb) {
  const form = $("#auth-form");
  let mode = new URLSearchParams(location.search).get("mode") === "signin" ? "signin" : "create";
  const setMode = m => {
    mode = m;
    for (const b of document.querySelectorAll("[data-mode]")) {
      const on = b.dataset.mode === m;
      b.setAttribute("aria-selected", on); b.classList.toggle("bg-card", on); b.classList.toggle("shadow-sm", on); b.classList.toggle("text-muted", !on);
    }
    for (const el of form.querySelectorAll("[data-create]")) el.classList.toggle("hidden", m !== "create");
    form.password.autocomplete = m === "create" ? "new-password" : "current-password";
    $("#submit").textContent = m === "create" ? "Create account" : "Sign in";
    show("#forgot", m === "signin"); show("#form-error", false);
  };
  document.querySelectorAll("[data-mode]").forEach(b => b.addEventListener("click", () => setMode(b.dataset.mode)));
  setMode(mode);

  const fail = (el, text) => { $(el).textContent = text; show(el); };
  const busy = async (button, fn) => { button.disabled = true; try { await fn(); } finally { button.disabled = false; } };

  form.addEventListener("submit", e => {
    e.preventDefault(); show("#form-error", false);
    const email = form.email.value.trim(), password = form.password.value;
    if (!/^\S+@\S+\.\S+$/.test(email)) return fail("#form-error", MESSAGES["auth/invalid-email"]);
    if (password.length < 8) return fail("#form-error", "Use at least 8 characters for your password.");
    if (mode === "create") {
      if (password !== form.repeat.value) return fail("#form-error", "The passwords don't match.");
      if (!form.agree.checked) return fail("#form-error", "Please agree to the Terms of Service and Privacy Policy.");
    }
    busy($("#submit"), async () => {
      try {
        if (mode === "create") await fb.createUserWithEmailAndPassword(fb.auth, email, password);
        else await fb.signInWithEmailAndPassword(fb.auth, email, password);
      } catch (error) { fail("#form-error", message(error)); }
    });
  });

  $("#google").addEventListener("click", () => {
    show("#form-error", false);
    if (mode === "create" && !form.agree.checked) return fail("#form-error", "Please agree to the Terms of Service and Privacy Policy.");
    busy($("#google"), async () => {
      try { await fb.signInWithPopup(fb.auth, new fb.GoogleAuthProvider()); } catch (error) { fail("#form-error", message(error)); }
    });
  });

  const sendReset = async email => {
    await fb.sendPasswordResetEmail(fb.auth, email);
    return `If ${email} has a Keykeep account, a reset link is on its way. After a reset, the app asks for your old password once to unlock your synced codes, or lets you start fresh.`;
  };
  $("#forgot").addEventListener("click", () => {
    const email = form.email.value.trim();
    if (!/^\S+@\S+\.\S+$/.test(email)) return fail("#form-error", "Type your email first, then tap Forgot your password.");
    busy($("#forgot"), async () => {
      try { const text = await sendReset(email); const el = $("#form-error"); el.textContent = text; el.className = "rounded-2xl bg-accent-soft p-3 text-sm text-ink"; }
      catch (error) { fail("#form-error", message(error)); }
    });
  });
  $("#reset-signed-in").addEventListener("click", e => busy(e.currentTarget, async () => {
    try { $("#signed-in-note").textContent = await sendReset(fb.auth.currentUser.email); }
    catch (error) { $("#signed-in-note").textContent = message(error); }
    show("#signed-in-note");
  }));
  $("#sign-out").addEventListener("click", () => fb.signOut(fb.auth));

  const isGoogle = user => user.providerData.some(p => p.providerId === "google.com") && !user.providerData.some(p => p.providerId === "password");
  $("#delete-form").addEventListener("submit", e => {
    e.preventDefault(); show("#delete-error", false);
    const f = e.currentTarget, user = fb.auth.currentUser;
    if (f.confirm.value.trim() !== "DELETE") return fail("#delete-error", "Type DELETE (in capitals) to confirm.");
    busy(f.querySelector("button[type=submit]"), async () => {
      try {
        // Deleting needs a fresh sign-in.
        if (isGoogle(user)) await fb.reauthenticateWithPopup(user, new fb.GoogleAuthProvider());
        else await fb.reauthenticateWithCredential(user, fb.EmailAuthProvider.credential(user.email, f.password.value));
        await fb.deleteDoc(fb.doc(fb.db, "vaults", user.uid));
        await fb.deleteUser(user);
        for (const id of ["#signed-in", "#signed-out"]) show(id, false);
        show("#deleted");
      } catch (error) { fail("#delete-error", message(error)); }
    });
  });

  fb.onAuthStateChanged(fb.auth, async user => {
    if (!$("#deleted").classList.contains("hidden")) return;
    show("#loading", false); show("#signed-out", !user); show("#signed-in", !!user);
    if (!user) return;
    $("#who").textContent = user.email || user.displayName || "Your account";
    document.querySelectorAll("[data-password-only]").forEach(el => el.classList.toggle("hidden", isGoogle(user)));
    show("#reset-signed-in", !isGoogle(user));
    $("#vault").textContent = "Checking synced data…";
    try {
      const snap = await fb.getDoc(fb.doc(fb.db, "vaults", user.uid));
      const at = snap.exists() && snap.data().updatedAt?.toDate?.();
      $("#vault").textContent = snap.exists()
        ? `Encrypted codes are synced to this account${at ? `, last on ${at.toLocaleString("en-GB", { dateStyle: "medium", timeStyle: "short" })}` : ""}. Only your password can unlock them.`
        : "Nothing synced yet. Sign in to the app to start syncing.";
    } catch { $("#vault").textContent = ""; }
  });
}
