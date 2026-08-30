import React, { useEffect, useState } from "react";
import { Navigate } from "react-router-dom";
import { useAuth } from "../context/AuthContext.jsx";
import { friendlyAuthError } from "../lib/firebase.js";
import logo from "../assets/logo.png";

export function LoginPage() {
  const { user, loading, signInGoogle, signInWithUsername, signUpWithUsername } = useAuth();

  useEffect(() => {
    const prevTitle = document.title;
    document.title = "Patchboard — Sign In";
    return () => {
      document.title = prevTitle;
    };
  }, []);

  const [tab, setTab] = useState("signin");
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [error, setError] = useState("");
  const [authMsg, setAuthMsg] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [googleSubmitting, setGoogleSubmitting] = useState(false);

  if (!loading && user) return <Navigate to="/" replace />;

  function switchTab(next) {
    setTab(next);
    setError("");
  }

  async function submitAuth() {
    setError("");
    const name = username.trim();
    if (!name) {
      setError("Enter a username");
      return;
    }
    if (password.length < 6) {
      setError("Password needs at least 6 characters");
      return;
    }
    setSubmitting(true);
    try {
      if (tab === "signup") {
        if (password !== confirmPassword) {
          setError("Passwords don't match");
          setSubmitting(false);
          return;
        }
        await signUpWithUsername(name, password);
      } else {
        await signInWithUsername(name, password);
      }
    } catch (e) {
      console.error(e);
      setError(friendlyAuthError(e));
      setSubmitting(false);
    }
  }

  async function handleGoogle() {
    setGoogleSubmitting(true);
    setAuthMsg("");
    try {
      await signInGoogle();
    } catch (e) {
      console.error(e);
      setAuthMsg(friendlyAuthError(e));
      setGoogleSubmitting(false);
    }
  }

  return (
    <div className="login-page">
    <div className="gate-card">
      <div className="gate-mark">
        <img src={logo} alt="Patchboard logo" />
      </div>
      <h2>Welcome to Patchboard</h2>
      <p>Sign in to open your dashboard.</p>

      <button className="btn btn-primary" onClick={handleGoogle} disabled={googleSubmitting}>
        <svg width="16" height="16" viewBox="0 0 18 18" xmlns="http://www.w3.org/2000/svg">
          <path fill="#fff" d="M17.64 9.2c0-.64-.06-1.25-.16-1.84H9v3.48h4.84a4.14 4.14 0 0 1-1.8 2.72v2.26h2.9c1.7-1.57 2.7-3.88 2.7-6.62z" />
          <path fill="#fff" d="M9 18c2.43 0 4.47-.8 5.96-2.18l-2.9-2.26c-.8.54-1.83.86-3.06.86-2.35 0-4.34-1.59-5.05-3.72H.96v2.33A9 9 0 0 0 9 18z" />
          <path fill="#fff" d="M3.95 10.7A5.4 5.4 0 0 1 3.67 9c0-.59.1-1.17.28-1.7V4.97H.96A9 9 0 0 0 0 9c0 1.45.35 2.83.96 4.03l3-2.33z" />
          <path fill="#fff" d="M9 3.58c1.32 0 2.5.45 3.44 1.35l2.58-2.58C13.46.89 11.43 0 9 0A9 9 0 0 0 .96 4.97l3 2.33C4.66 5.17 6.65 3.58 9 3.58z" />
        </svg>
        Continue with Google
      </button>

      {authMsg && (
        <div className="hint" style={{ marginTop: 14, color: "var(--red)" }}>
          {authMsg}
        </div>
      )}

      <div className="gate-divider">or continue as guest</div>

      <div className="toggle-row">
        <button type="button" className={`toggle-opt ${tab === "signin" ? "sel" : ""}`} onClick={() => switchTab("signin")}>
          Sign In
        </button>
        <button type="button" className={`toggle-opt ${tab === "signup" ? "sel" : ""}`} onClick={() => switchTab("signup")}>
          Sign Up
        </button>
      </div>
      <div className="field">
        <label>Username</label>
        <input
          value={username}
          onChange={(e) => setUsername(e.target.value)}
          placeholder="Pick any username"
          autoComplete="username"
          onKeyDown={(e) => {
            if (e.key === "Enter") document.getElementById("password").focus();
          }}
        />
      </div>
      <div className="field">
        <label>Password</label>
        <input
          id="password"
          type="password"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          placeholder="At least 6 characters"
          autoComplete="current-password"
          onKeyDown={(e) => {
            if (e.key === "Enter") {
              if (tab === "signup") document.getElementById("confirmPassword").focus();
              else submitAuth();
            }
          }}
        />
      </div>
      {tab === "signup" && (
        <div className="field">
          <label>Confirm password</label>
          <input
            id="confirmPassword"
            type="password"
            value={confirmPassword}
            onChange={(e) => setConfirmPassword(e.target.value)}
            placeholder="Type it again"
            autoComplete="new-password"
            onKeyDown={(e) => {
              if (e.key === "Enter") submitAuth();
            }}
          />
        </div>
      )}
      {error && (
        <p className="hint" style={{ color: "var(--red)" }}>
          {error}
        </p>
      )}
      <button className="btn btn-primary" onClick={submitAuth} disabled={submitting}>
        {submitting ? "Please wait…" : tab === "signin" ? "Sign In" : "Create Account"}
      </button>
      <p className="hint" style={{ marginTop: 16, marginBottom: 0 }}>
        No email needed — just a username and password, stored securely in Firebase.
      </p>
    </div>
    </div>
  );
}
