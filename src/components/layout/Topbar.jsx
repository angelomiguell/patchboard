import React, { useEffect, useRef, useState } from "react";
import { useLocation } from "react-router-dom";
import { useAuth } from "../../context/AuthContext.jsx";
import { useDialogs } from "../../context/DialogContext.jsx";
import { useModals } from "../../context/ModalsContext.jsx";

const CRUMB_NAMES = {
  "/": "Home",
  "/accounts": "Connections",
  "/fire": "Cockpit",
  "/risk": "Risk Management",
  "/ledger": "Journaling",
  "/share": "Share PnL",
};

export function Topbar() {
  const location = useLocation();
  const { user, signOutUser } = useAuth();
  const { confirm } = useDialogs();
  const { openProfile, openSettings } = useModals();
  const [menuOpen, setMenuOpen] = useState(false);
  const wrapRef = useRef(null);

  useEffect(() => {
    function onDocClick(e) {
      if (wrapRef.current && !wrapRef.current.contains(e.target)) setMenuOpen(false);
    }
    document.addEventListener("click", onDocClick);
    return () => document.removeEventListener("click", onDocClick);
  }, []);

  const crumb = CRUMB_NAMES[location.pathname] || "Home";
  const initial = (user?.name || user?.email || "?").trim().charAt(0).toUpperCase();

  async function handleSignOut() {
    const label = user ? user.name || user.email : "";
    const ok = await confirm(
      `Sign out${label ? " of " + label : ""}? Your data stays saved and will be here when you sign back in.`,
      { title: "Sign out", confirmLabel: "Sign Out", danger: true }
    );
    if (ok) signOutUser();
  }

  return (
    <header className="topbar">
      <div className="tb-crumb">
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" style={{ width: 14, height: 14, opacity: 0.5 }}>
          <path d="M13 2 3 14h7l-1 8 10-12h-7l1-8z" />
        </svg>
        <span style={{ opacity: 0.4 }}>/</span>
        <span>{crumb}</span>
      </div>
      <div className="tb-icons">
        <div className="tb-status">
          <span className="tb-dot" />
          Market Open
        </div>
        <button className="tb-icon-btn" title="Help">
          ?
        </button>
        <button className="tb-icon-btn" title="Notifications">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <path d="M6 8a6 6 0 0 1 12 0c0 7 3 9 3 9H3s3-2 3-9" />
            <path d="M10.3 21a1.94 1.94 0 0 0 3.4 0" />
          </svg>
        </button>
        <div className="tb-user-wrap" ref={wrapRef}>
          <div
            className="tb-avatar"
            title="Account menu"
            onClick={(e) => {
              e.stopPropagation();
              setMenuOpen((v) => !v);
            }}
            style={user?.picture ? { backgroundImage: `url(${user.picture})` } : undefined}
          >
            {user?.picture ? "" : initial}
          </div>
          <div className={`user-menu ${menuOpen ? "show" : ""}`}>
            <div className="user-menu-head">
              <div className="um-name">{user?.name || "Trader"}</div>
              <div className="um-email">{user?.email || ""}</div>
            </div>
            <button
              className="user-menu-item"
              onClick={() => {
                setMenuOpen(false);
                openProfile();
              }}
            >
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2" />
                <circle cx="12" cy="7" r="4" />
              </svg>
              My Profile
            </button>
            <button
              className="user-menu-item"
              onClick={() => {
                setMenuOpen(false);
                openSettings();
              }}
            >
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <circle cx="12" cy="12" r="3" />
                <path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 0 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 0 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 0 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z" />
              </svg>
              Settings
            </button>
            <div className="user-menu-sep" />
            <button className="user-menu-item danger" onClick={handleSignOut}>
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4" />
                <polyline points="16 17 21 12 16 7" />
                <line x1="21" y1="12" x2="9" y2="12" />
              </svg>
              Sign Out
            </button>
          </div>
        </div>
      </div>
    </header>
  );
}
