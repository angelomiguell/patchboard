import React from "react";
import { Routes, Route, Navigate } from "react-router-dom";
import { LoginPage } from "./pages/LoginPage.jsx";
import { RequireAuth } from "./components/layout/RequireAuth.jsx";
import { AppLayout } from "./components/layout/AppLayout.jsx";
import { DashboardPage } from "./pages/DashboardPage.jsx";
import { AccountsPage } from "./pages/AccountsPage.jsx";
import { FirePage } from "./pages/FirePage.jsx";
import { LedgerPage } from "./pages/LedgerPage.jsx";
import { RiskPage } from "./pages/RiskPage.jsx";
import { SharePage } from "./pages/SharePage.jsx";

export default function App() {
  return (
    <Routes>
      <Route path="/login" element={<LoginPage />} />
      <Route
        path="/"
        element={
          <RequireAuth>
            <AppLayout />
          </RequireAuth>
        }
      >
        <Route index element={<DashboardPage />} />
        <Route path="accounts" element={<AccountsPage />} />
        <Route path="fire" element={<FirePage />} />
        <Route path="ledger" element={<LedgerPage />} />
        <Route path="risk" element={<RiskPage />} />
        <Route path="share" element={<SharePage />} />
      </Route>
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}
