// Loads Firebase (Auth + Firestore) for the account and contact pages. Resolves to null if it can't load.
const V = "13.4.0"; // same Firebase version as the app (src/vendor/firebase.js)

export async function loadFirebase() {
  try {
    const [{ default: config }, app, auth, store] = await Promise.all([
      import("./firebase-config.js"),
      import(`https://www.gstatic.com/firebasejs/${V}/firebase-app.js`),
      import(`https://www.gstatic.com/firebasejs/${V}/firebase-auth.js`),
      import(`https://www.gstatic.com/firebasejs/${V}/firebase-firestore.js`),
    ]);
    const firebaseApp = app.initializeApp({ apiKey: config.apiKey, authDomain: config.authDomain, projectId: config.projectId, appId: config.appId });
    return { ...auth, ...store, auth: auth.getAuth(firebaseApp), db: store.getFirestore(firebaseApp) };
  } catch (error) {
    console.error("Firebase could not load.", error);
    return null;
  }
}
