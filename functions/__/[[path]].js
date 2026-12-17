// Serves Firebase's sign-in helper pages (/__/auth/*, /__/firebase/init.json) from keykeepapp.com, so Google's
// account chooser says "continue to keykeepapp.com" instead of the firebaseapp.com address. Firebase calls this
// "proxy auth requests to firebaseapp.com": https://firebase.google.com/docs/auth/web/redirect-best-practices
const FIREBASE_HOST = "keykeep-32212.firebaseapp.com";

export async function onRequest({ request }) {
  const url = new URL(request.url);
  url.hostname = FIREBASE_HOST;
  url.protocol = "https:";
  url.port = "";
  return fetch(new Request(url, request));
}
