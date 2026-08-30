
  import { initializeApp } from "https://www.gstatic.com/firebasejs/10.13.0/firebase-app.js";
  import {
    getAuth, GoogleAuthProvider, signInWithPopup,
    createUserWithEmailAndPassword, signInWithEmailAndPassword,
    updateProfile, onAuthStateChanged
  } from "https://www.gstatic.com/firebasejs/10.13.0/firebase-auth.js";

  /* ============================================================
     FILL IN YOUR FIREBASE CONFIG
     Firebase console > Project settings > General > Your apps >
     SDK setup and configuration. Make sure Google and Email/Password
     are both enabled under Authentication > Sign-in method, and that
     wherever you host this file is listed under Authentication >
     Settings > Authorized domains.
     ============================================================ */
const firebaseConfig = {
  apiKey: "AIzaSyAhGFDA50RbUb9y3OXrGwQutQYbONbIj4Q",
  authDomain: "patchboards.firebaseapp.com",
  projectId: "patchboards",
  storageBucket: "patchboards.firebasestorage.app",
  messagingSenderId: "940441238438",
  appId: "1:940441238438:web:fdd70906e21360c26fad67",
  measurementId: "G-12LNH0WLY9"
};

  const APP_PAGE = "index.html"; // where to send people once signed in

  const app = initializeApp(firebaseConfig);
  const auth = getAuth(app);
  const googleProvider = new GoogleAuthProvider();

  const configured = firebaseConfig.apiKey && !firebaseConfig.apiKey.startsWith("YOUR_");
  if (!configured) {
    const note = document.getElementById("configNote");
    note.style.display = "block";
    note.innerHTML = "Firebase isn't configured on this page yet — fill in <code>firebaseConfig</code> near the bottom of login.html with your project's values.";
  }

  // If a session already exists (e.g. this tab was left open), skip
  // straight to the app instead of showing the login form again.
  onAuthStateChanged(auth, (user) => {
    if (user) window.location.href = APP_PAGE;
  });

  window.currentTab = "signin";
  window.setTab = function(tab){
    window.currentTab = tab;
    document.getElementById("tabSignin").classList.toggle("sel", tab === "signin");
    document.getElementById("tabSignup").classList.toggle("sel", tab === "signup");
    document.getElementById("confirmField").style.display = tab === "signup" ? "block" : "none";
    document.getElementById("submitBtn").textContent = tab === "signin" ? "Sign In" : "Create Account";
    hideError();
  };

  function showError(msg){
    const el = document.getElementById("authError");
    el.textContent = msg;
    el.style.display = "block";
  }
  function hideError(){ document.getElementById("authError").style.display = "none"; }

  function usernameToEmail(u){
    const clean = u.trim().toLowerCase().replace(/[^a-z0-9._-]/g, "");
    return clean + "@patchboard.local";
  }
  function friendlyError(e){
    const code = e && e.code;
    if (code === "auth/email-already-in-use") return "That username is taken — try Sign In instead";
    if (code === "auth/weak-password") return "Password needs at least 6 characters";
    if (code === "auth/invalid-email") return "Enter a valid username";
    if (code === "auth/user-not-found" || code === "auth/wrong-password" || code === "auth/invalid-credential") return "Username or password is incorrect";
    if (code === "auth/too-many-requests") return "Too many attempts — try again in a bit";
    if (code === "auth/popup-closed-by-user") return "Google sign-in window was closed before finishing";
    if (code === "auth/unauthorized-domain") return "This domain isn't authorized in your Firebase project yet (Authentication > Settings > Authorized domains)";
    return (e && e.message) ? e.message : "Something went wrong — try again";
  }

  window.submitAuth = async function(){
    hideError();
    const username = document.getElementById("username").value.trim();
    const password = document.getElementById("password").value;
    if (!username){ showError("Enter a username"); return; }
    if (password.length < 6){ showError("Password needs at least 6 characters"); return; }

    const btn = document.getElementById("submitBtn");
    const prevLabel = btn.textContent;
    btn.disabled = true;
    btn.textContent = "Please wait…";

    const email = usernameToEmail(username);
    try{
      if (window.currentTab === "signup"){
        const confirmPw = document.getElementById("confirmPassword").value;
        if (password !== confirmPw){ showError("Passwords don't match"); btn.disabled=false; btn.textContent=prevLabel; return; }
        const cred = await createUserWithEmailAndPassword(auth, email, password);
        await updateProfile(cred.user, { displayName: username });
      } else {
        await signInWithEmailAndPassword(auth, email, password);
      }
      window.location.href = APP_PAGE;
    }catch(e){
      console.error(e);
      showError(friendlyError(e));
      btn.disabled = false;
      btn.textContent = prevLabel;
    }
  };

  document.getElementById("googleBtn").addEventListener("click", async () => {
    const btn = document.getElementById("googleBtn");
    btn.disabled = true;
    try{
      await signInWithPopup(auth, googleProvider);
      window.location.href = APP_PAGE;
    }catch(e){
      console.error(e);
      const msgEl = document.getElementById("authMsg");
      msgEl.style.display = "block";
      msgEl.style.color = "var(--red)";
      msgEl.textContent = friendlyError(e);
      btn.disabled = false;
    }
  });
