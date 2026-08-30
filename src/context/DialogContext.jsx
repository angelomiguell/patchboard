import React, { createContext, useCallback, useContext, useState } from "react";

const DialogContext = createContext(null);

export function DialogProvider({ children }) {
  const [dialog, setDialog] = useState(null);

  const confirm = useCallback((message, opts = {}) => {
    return new Promise((resolve) => {
      setDialog({ kind: "confirm", message, ...opts, resolve });
    });
  }, []);

  const prompt = useCallback((message, defaultValue = "", opts = {}) => {
    return new Promise((resolve) => {
      setDialog({ kind: "prompt", message, value: defaultValue ?? "", ...opts, resolve });
    });
  }, []);

  const close = (result) => {
    if (dialog) dialog.resolve(result);
    setDialog(null);
  };

  return (
    <DialogContext.Provider value={{ confirm, prompt }}>
      {children}
      {dialog && (
        <div className="overlay show" onMouseDown={(e) => { if (e.target === e.currentTarget) close(dialog.kind === "confirm" ? false : null); }}>
          <div className="modal" style={{ maxWidth: 380 }}>
            {dialog.title && <h3>{dialog.title}</h3>}
            <p className="hint" style={{ color: "var(--text)", fontSize: 14 }}>{dialog.message}</p>
            {dialog.kind === "prompt" && (
              <div className="field" style={{ marginTop: 12 }}>
                <input
                  autoFocus
                  type={dialog.inputType || "text"}
                  step={dialog.step}
                  value={dialog.value}
                  onChange={(e) => setDialog((d) => ({ ...d, value: e.target.value }))}
                  onKeyDown={(e) => {
                    if (e.key === "Enter") close(dialog.value);
                    if (e.key === "Escape") close(null);
                  }}
                />
              </div>
            )}
            <div className="modal-actions">
              <button className="btn btn-ghost" onClick={() => close(dialog.kind === "confirm" ? false : null)}>
                Cancel
              </button>
              <button
                className="btn btn-primary"
                style={dialog.danger ? { borderColor: "var(--red)", color: "var(--red)" } : undefined}
                onClick={() => close(dialog.kind === "confirm" ? true : dialog.value)}
              >
                {dialog.confirmLabel || (dialog.kind === "confirm" ? "Confirm" : "OK")}
              </button>
            </div>
          </div>
        </div>
      )}
    </DialogContext.Provider>
  );
}

export function useDialogs() {
  const ctx = useContext(DialogContext);
  if (!ctx) throw new Error("useDialogs must be used within a DialogProvider");
  return ctx;
}
