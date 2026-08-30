import React, { createContext, useContext, useEffect, useMemo, useState } from "react";
import {
  watchAuthState,
  toPatchboardUser,
  signInGoogle,
  signInWithUsername,
  signUpWithUsername,
  signOutUser,
  updateDisplayName,
} from "../lib/firebase.js";
import { storageGet, storageSet } from "../lib/storage.js";

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const unsubscribe = watchAuthState((fbUser) => {
      const patchboardUser = toPatchboardUser(fbUser);
      setUser(patchboardUser);
      setLoading(false);
      if (patchboardUser) {
        const key = patchboardUser.uid || patchboardUser.email || "guest";
        storageGet("pb-avatar:" + key)
          .then((saved) => {
            if (saved && saved.value) setUser((u) => (u ? { ...u, picture: saved.value } : u));
          })
          .catch(() => {});
      }
    });
    return unsubscribe;
  }, []);

  const value = useMemo(
    () => ({
      user,
      loading,
      signInGoogle,
      signInWithUsername,
      signUpWithUsername,
      signOutUser,
      updateDisplayName: async (name) => {
        await updateDisplayName(name);
        setUser((u) => (u ? { ...u, name } : u));
      },
      saveAvatar: async (dataUrl) => {
        const key = user?.uid || user?.email || "guest";
        await storageSet("pb-avatar:" + key, dataUrl);
        setUser((u) => (u ? { ...u, picture: dataUrl } : u));
      },
    }),
    [user, loading]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth must be used within an AuthProvider");
  return ctx;
}
