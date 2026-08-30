import React from "react";
import { Navigate } from "react-router-dom";
import { useAuth } from "../../context/AuthContext.jsx";
import { DataProvider } from "../../context/DataContext.jsx";
import logo from "../../assets/logo.png";

export function RequireAuth({ children }) {
  const { user, loading } = useAuth();

  if (loading) {
    return (
      <div id="authGate">
        <div className="gate-card">
          <div className="gate-mark">
            <img src={logo} alt="Patchboard logo" />
          </div>
          <h2>Loading Patchboard…</h2>
          <p style={{ marginBottom: 0 }}>Checking your session…</p>
        </div>
      </div>
    );
  }

  if (!user) {
    return <Navigate to="/login" replace />;
  }

  return <DataProvider>{children}</DataProvider>;
}
