
  /* ============================================================
     FIREBASE AUTH GUARD — this page requires a signed-in Firebase
     user. Actual sign in/up happens on login.html; this just checks
     the session and either lets the app render or bounces back to
     the login page. Fill in YOUR Firebase config below (same values
     used in login.html — Firebase console > Project settings >
     General > Your apps > SDK setup and configuration).
     ============================================================ */
  import { initializeApp } from "https://www.gstatic.com/firebasejs/10.13.0/firebase-app.js";
  import { getAuth, onAuthStateChanged, signOut as fbSignOut, updateProfile as fbUpdateProfile } from "https://www.gstatic.com/firebasejs/10.13.0/firebase-auth.js";

  const firebaseConfig = {
  apiKey: "AIzaSyAhGFDA50RbUb9y3OXrGwQutQYbONbIj4Q",
  authDomain: "patchboards.firebaseapp.com",
  projectId: "patchboards",
  storageBucket: "patchboards.firebasestorage.app",
  messagingSenderId: "940441238438",
  appId: "1:940441238438:web:fdd70906e21360c26fad67",
  measurementId: "G-12LNH0WLY9"
};
  const fbApp = initializeApp(firebaseConfig);
  const fbAuth = getAuth(fbApp);
  let __fbUser = null;
  window.__fbSignOut = () => fbSignOut(fbAuth);
  window.__fbUpdateDisplayName = async (name) => {
    if(!__fbUser) throw new Error('Not signed in');
    await fbUpdateProfile(__fbUser, { displayName: name });
  };

  onAuthStateChanged(fbAuth, (user) => {
    __fbUser = user;
    if (!user) {
      window.location.href = 'login.html';
      return;
    }
    const patchboardUser = {
      uid: user.uid,
      email: user.email || null,
      name: user.displayName || (user.email ? user.email.split('@')[0] : 'Trader'),
      picture: user.photoURL || null
    };
    if (typeof window.__patchboardOnAuth === 'function') {
      window.__patchboardOnAuth(patchboardUser);
    } else {
      window.__patchboardPendingUser = patchboardUser;
    }
  });
