import React from "react";
import { useAuth } from "../../context/AuthContext.jsx";
import { useDialogs } from "../../context/DialogContext.jsx";

export function SettingsModal({ onClose }) {
  const { user, signOutUser } = useAuth();
  const { confirm } = useDialogs();

  async function handleSignOut() {
    const label = user ? user.name || user.email : "";
    const ok = await confirm(
      `Sign out${label ? " of " + label : ""}? Your data stays saved and will be here when you sign back in.`,
      { title: "Sign out", confirmLabel: "Sign Out", danger: true }
    );
    if (ok) {
      onClose();
      signOutUser();
    }
  }

  return (
    <div className="overlay show">
      <div className="modal">
        <h3>Settings</h3>
        <div className="field">
          <label>Signed in as</label>
          <input type="text" value={user?.email || ""} disabled />
        </div>
        <p className="hint">More preferences are coming soon. For now you can update your profile or sign out from the account menu.</p>
        <div className="modal-actions">
          <button className="btn btn-ghost" onClick={onClose}>
            Close
          </button>
          <button className="btn" style={{ borderColor: "var(--red)", color: "var(--red)" }} onClick={handleSignOut}>
            Sign Out
          </button>
        </div>
      </div>
    </div>
  );
}
