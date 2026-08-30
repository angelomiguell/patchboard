import { initializeApp } from "firebase/app";
import {
  getAuth,
  GoogleAuthProvider,
  signInWithPopup,
  createUserWithEmailAndPassword,
  signInWithEmailAndPassword,
  updateProfile,
  onAuthStateChanged,
  signOut as fbSignOut,
} from "firebase/auth";

const firebaseConfig = {
  apiKey: "AIzaSyAhGFDA50RbUb9y3OXrGwQutQYbONbIj4Q",
  authDomain: "patchboards.firebaseapp.com",
  projectId: "patchboards",
  storageBucket: "patchboards.firebasestorage.app",
  messagingSenderId: "940441238438",
  appId: "1:940441238438:web:fdd70906e21360c26fad67",
  measurementId: "G-12LNH0WLY9",
};

export const firebaseApp = initializeApp(firebaseConfig);
export const auth = getAuth(firebaseApp);
export const googleProvider = new GoogleAuthProvider();

export function watchAuthState(callback) {
  return onAuthStateChanged(auth, callback);
}

export function signInGoogle() {
  return signInWithPopup(auth, googleProvider);
}

export function signOutUser() {
  return fbSignOut(auth);
}

export function updateDisplayName(name) {
  if (!auth.currentUser) throw new Error("Not signed in");
  return updateProfile(auth.currentUser, { displayName: name });
}

// Guest accounts sign in with a username instead of an email — map it to a
// synthetic address so Firebase's email/password auth can still be used.
export function usernameToEmail(username) {
  const clean = username.trim().toLowerCase().replace(/[^a-z0-9._-]/g, "");
  return clean + "@patchboard.local";
}

export function signInWithUsername(username, password) {
  return signInWithEmailAndPassword(auth, usernameToEmail(username), password);
}

export async function signUpWithUsername(username, password) {
  const cred = await createUserWithEmailAndPassword(auth, usernameToEmail(username), password);
  await updateProfile(cred.user, { displayName: username });
  return cred;
}

export function toPatchboardUser(fbUser) {
  if (!fbUser) return null;
  return {
    uid: fbUser.uid,
    email: fbUser.email || null,
    name: fbUser.displayName || (fbUser.email ? fbUser.email.split("@")[0] : "Trader"),
    picture: fbUser.photoURL || null,
  };
}

export function friendlyAuthError(e) {
  const code = e && e.code;
  if (code === "auth/email-already-in-use") return "That username is taken — try Sign In instead";
  if (code === "auth/weak-password") return "Password needs at least 6 characters";
  if (code === "auth/invalid-email") return "Enter a valid username";
  if (code === "auth/user-not-found" || code === "auth/wrong-password" || code === "auth/invalid-credential")
    return "Username or password is incorrect";
  if (code === "auth/too-many-requests") return "Too many attempts — try again in a bit";
  if (code === "auth/popup-closed-by-user") return "Google sign-in window was closed before finishing";
  if (code === "auth/unauthorized-domain")
    return "This domain isn't authorized in your Firebase project yet (Authentication > Settings > Authorized domains)";
  return (e && e.message) ? e.message : "Something went wrong — try again";
}
