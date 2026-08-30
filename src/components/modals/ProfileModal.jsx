import React, { useState } from "react";
import { useAuth } from "../../context/AuthContext.jsx";
import { useToast } from "../../context/ToastContext.jsx";

export function ProfileModal({ onClose }) {
  const { user, updateDisplayName, saveAvatar } = useAuth();
  const toast = useToast();
  const [username, setUsername] = useState(user?.name || "");
  const [pendingAvatar, setPendingAvatar] = useState(null);
  const [saving, setSaving] = useState(false);

  const preview = pendingAvatar || user?.picture || null;
  const initial = (user?.name || user?.email || "?").trim().charAt(0).toUpperCase();

  function handleAvatarFile(e) {
    const file = e.target.files && e.target.files[0];
    if (!file) return;
    if (file.size > 1024 * 1024 * 2) {
      toast("Please pick an image under 2MB");
      return;
    }
    const reader = new FileReader();
    reader.onload = () => setPendingAvatar(reader.result);
    reader.readAsDataURL(file);
  }

  async function handleSave() {
    const name = username.trim();
    if (!name) {
      toast("Enter a username");
      return;
    }
    setSaving(true);
    try {
      await updateDisplayName(name);
      if (pendingAvatar) {
        try {
          await saveAvatar(pendingAvatar);
        } catch (e) {
          console.warn("avatar not persisted", e);
        }
      }
      toast("Profile updated");
      onClose();
    } catch (e) {
      console.error(e);
      toast("Could not update username — try again");
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="overlay show">
      <div className="modal">
        <h3>My Profile</h3>
        <div className="avatar-picker">
          <div className="avatar-picker-img" style={preview ? { backgroundImage: `url(${preview})` } : undefined}>
            {preview ? "" : initial}
          </div>
          <button className="btn btn-sm" type="button" onClick={() => document.getElementById("profileAvatarInput").click()}>
            Change photo
          </button>
          <input type="file" id="profileAvatarInput" accept="image/*" style={{ display: "none" }} onChange={handleAvatarFile} />
        </div>
        <div className="field">
          <label>Username</label>
          <input value={username} onChange={(e) => setUsername(e.target.value)} placeholder="Your display name" />
        </div>
        <p className="hint">Photo is stored with your account data; username updates your sign-in profile.</p>
        <div className="modal-actions">
          <button className="btn btn-ghost" onClick={onClose}>
            Cancel
          </button>
          <button className="btn btn-primary" onClick={handleSave} disabled={saving}>
            Save Profile
          </button>
        </div>
      </div>
    </div>
  );
}
