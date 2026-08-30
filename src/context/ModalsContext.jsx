import React, { createContext, useContext, useState } from "react";

const ModalsContext = createContext(null);

export function ModalsProvider({ children }) {
  const [accountModal, setAccountModal] = useState(null); // null | { editingId: string|null }
  const [profileOpen, setProfileOpen] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);

  const value = {
    accountModal,
    openAddAccount: () => setAccountModal({ editingId: null }),
    openEditAccount: (id) => setAccountModal({ editingId: id }),
    closeAccountModal: () => setAccountModal(null),
    profileOpen,
    openProfile: () => setProfileOpen(true),
    closeProfile: () => setProfileOpen(false),
    settingsOpen,
    openSettings: () => setSettingsOpen(true),
    closeSettings: () => setSettingsOpen(false),
  };

  return <ModalsContext.Provider value={value}>{children}</ModalsContext.Provider>;
}

export function useModals() {
  const ctx = useContext(ModalsContext);
  if (!ctx) throw new Error("useModals must be used within a ModalsProvider");
  return ctx;
}
