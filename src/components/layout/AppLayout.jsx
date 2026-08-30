import React from "react";
import { Outlet } from "react-router-dom";
import { Sidebar } from "./Sidebar.jsx";
import { Topbar } from "./Topbar.jsx";
import { ModalsProvider, useModals } from "../../context/ModalsContext.jsx";
import { AccountModal } from "../modals/AccountModal.jsx";
import { ProfileModal } from "../modals/ProfileModal.jsx";
import { SettingsModal } from "../modals/SettingsModal.jsx";

export function AppLayout() {
  return (
    <ModalsProvider>
      <div className="app">
        <Sidebar />
        <div style={{ flex: 1, display: "flex", flexDirection: "column", minWidth: 0 }}>
          <Topbar />
          <main>
            <Outlet />
          </main>
        </div>
      </div>
      <LayoutModals />
    </ModalsProvider>
  );
}

function LayoutModals() {
  const { accountModal, closeAccountModal, profileOpen, closeProfile, settingsOpen, closeSettings } = useModals();
  return (
    <>
      {accountModal && <AccountModal editingId={accountModal.editingId} onClose={closeAccountModal} />}
      {profileOpen && <ProfileModal onClose={closeProfile} />}
      {settingsOpen && <SettingsModal onClose={closeSettings} />}
    </>
  );
}
