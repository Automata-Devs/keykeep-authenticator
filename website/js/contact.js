// The contact form: saves the message to Firestore "messages" (anyone may add one; nobody can read them
// from the website, see firestore-messages.rules in the repository root). Light spam protection: a hidden trap field,
// a minimum time on the page and at most 3 messages an hour from this browser.
import { loadFirebase } from "./firebase.js";

const $ = s => document.querySelector(s);
const form = $("#contact-form");
const opened = Date.now();
const LIMIT = "keykeep.contactSent";
const HINTS = {
  bug: "Tell us what you did, what you expected and what happened instead, and your phone model and Android version.",
  security: "Thank you for reporting responsibly. Describe the issue and how to reproduce it, and please don't share it publicly until we've fixed it.",
  privacy: "For example: a copy of your data or deleting your account. You can delete your account yourself on the Account page.",
};
const fail = text => { $("#contact-error").textContent = text; $("#contact-error").classList.remove("hidden"); };

const topic = new URLSearchParams(location.search).get("topic");
if (topic && form.topic.querySelector(`option[value="${CSS.escape(topic)}"]`)) form.topic.value = topic;
const showHint = () => {
  const hint = HINTS[form.topic.value];
  $("#topic-hint").textContent = hint || ""; $("#topic-hint").classList.toggle("hidden", !hint);
  document.querySelector("[data-version-field]").classList.toggle("hidden", !["bug", "security", "question"].includes(form.topic.value));
};
form.topic.addEventListener("change", showHint); showHint();
form.message.addEventListener("input", () => { $("[data-count]").textContent = `${form.message.value.length} / 5000`; });

const fbReady = loadFirebase();

form.addEventListener("submit", async e => {
  e.preventDefault(); $("#contact-error").classList.add("hidden");
  const data = {
    topic: form.topic.value,
    email: form.email.value.trim(),
    name: form.name.value.trim(),
    version: form.version.closest("label").classList.contains("hidden") ? "" : form.version.value.trim(),
    message: form.message.value.trim(),
  };
  if (!/^\S+@\S+\.\S+$/.test(data.email)) return fail("Add your email address so we can answer you.");
  if (data.message.length < 10) return fail("Write a little more in your message (at least 10 characters).");
  if (/[A-Z2-7]{16,}/.test(data.message.replace(/\s/g, "")) && /secret|key|otpauth/i.test(data.message))
    return fail("Your message looks like it contains a secret key. Please remove it: we never need it.");
  // Bots: pretend it worked.
  if (form.website.value || Date.now() - opened < 3000) return done();
  const recent = (JSON.parse(localStorage.getItem(LIMIT) || "[]")).filter(t => Date.now() - t < 3600e3);
  if (recent.length >= 3) return fail("You've sent 3 messages in the last hour. Please wait a while before sending another.");

  const button = $("#send"); button.disabled = true; button.textContent = "Sending…";
  try {
    const fb = await fbReady;
    if (!fb) throw new Error("unavailable");
    await fb.addDoc(fb.collection(fb.db, "messages"), { ...data, createdAt: fb.serverTimestamp() });
    localStorage.setItem(LIMIT, JSON.stringify([...recent, Date.now()]));
    done();
  } catch (error) {
    console.error("Could not send the message.", error);
    fail("Your message couldn't be sent. Check your connection and try again, or open an issue on GitHub.");
  } finally { button.disabled = false; button.textContent = "Send message"; }
});

function done() { form.classList.add("hidden"); $("#sent").classList.remove("hidden"); form.reset(); showHint(); }
$("#another").addEventListener("click", () => { $("#sent").classList.add("hidden"); form.classList.remove("hidden"); $("[data-count]").textContent = "0 / 5000"; });
