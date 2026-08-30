import React, { useMemo, useState } from "react";
import { useData } from "../../context/DataContext.jsx";
import { useToast } from "../../context/ToastContext.jsx";
import { ToggleRow } from "../common/ToggleRow.jsx";

const EMPTY = {
  name: "",
  broker: "",
  mode: "manual",
  role: "copy",
  apiKey: "",
  balance: "",
  multiplier: "1",
  group: "",
  dailyLossLimit: "",
  symbolOverride: "",
};

export function AccountModal({ editingId, onClose }) {
  const { accounts, saveAccount } = useData();
  const toast = useToast();
  const editing = useMemo(() => accounts.find((a) => a.id === editingId) || null, [accounts, editingId]);

  const [form, setForm] = useState(() =>
    editing
      ? {
          name: editing.name,
          broker: editing.broker || "",
          mode: editing.mode,
          role: editing.role,
          apiKey: editing.apiKey || "",
          balance: String(editing.balance ?? ""),
          multiplier: String(editing.multiplier ?? "1"),
          group: editing.group || "",
          dailyLossLimit: String(editing.dailyLossLimit || ""),
          symbolOverride: editing.symbolOverride || "",
        }
      : EMPTY
  );

  function set(key, value) {
    setForm((f) => ({ ...f, [key]: value }));
  }

  function handleSave() {
    const name = form.name.trim();
    if (!name) {
      toast("Give the account a name first");
      return;
    }
    saveAccount(
      {
        name,
        broker: form.broker.trim(),
        balance: parseFloat(form.balance) || 0,
        multiplier: parseFloat(form.multiplier) || 1,
        mode: form.mode,
        role: form.role,
        apiKey: form.apiKey.trim(),
        group: form.group.trim(),
        dailyLossLimit: parseFloat(form.dailyLossLimit) || 0,
        symbolOverride: form.symbolOverride.trim().toUpperCase(),
      },
      editingId
    );
    onClose();
  }

  return (
    <div className="overlay show">
      <div className="modal">
        <h3>{editing ? "Edit account" : "Patch in an account"}</h3>
        <div className="field">
          <label>Account name</label>
          <input value={form.name} onChange={(e) => set("name", e.target.value)} placeholder="e.g. Prop Firm 50K" />
        </div>
        <div className="field">
          <label>Broker / platform</label>
          <input value={form.broker} onChange={(e) => set("broker", e.target.value)} placeholder="e.g. MT5, cTrader, Binance, IBKR" />
        </div>
        <div className="field">
          <label>Connection mode</label>
          <ToggleRow
            value={form.mode}
            onChange={(v) => set("mode", v)}
            options={[
              { value: "manual", label: "Manual" },
              { value: "api", label: "API" },
            ]}
          />
        </div>
        {form.mode === "api" && (
          <>
            <div className="field">
              <label>API key label (stored as a name only, not a live key)</label>
              <input value={form.apiKey} onChange={(e) => set("apiKey", e.target.value)} placeholder="e.g. key ending •••4F2A" />
            </div>
            <p className="hint">
              Patchboard can't place live broker orders from inside this browser tab — that needs a backend holding
              your real API credentials. This just labels the channel as API-fed so you remember to wire it up.
            </p>
          </>
        )}
        <div className="field-row">
          <div className="field">
            <label>Starting balance</label>
            <input type="number" step="0.01" value={form.balance} onChange={(e) => set("balance", e.target.value)} placeholder="10000" />
          </div>
          <div className="field">
            <label>Copy multiplier</label>
            <input type="number" step="0.01" value={form.multiplier} onChange={(e) => set("multiplier", e.target.value)} placeholder="1.0" />
          </div>
        </div>
        <p className="hint">Multiplier scales leader quantity for this follower. 0.5 copies at half size, 2 at double.</p>
        <div className="field">
          <label>Role</label>
          <ToggleRow
            value={form.role}
            onChange={(v) => set("role", v)}
            options={[
              { value: "copy", label: "Follower" },
              { value: "master", label: "Leader" },
            ]}
          />
        </div>
        <div className="field-row">
          <div className="field">
            <label>Group (optional)</label>
            <input value={form.group} onChange={(e) => set("group", e.target.value)} placeholder="e.g. Apex, Live, Topstep" />
          </div>
          <div className="field">
            <label>Daily loss limit (optional)</label>
            <input type="number" step="0.01" value={form.dailyLossLimit} onChange={(e) => set("dailyLossLimit", e.target.value)} placeholder="e.g. 500" />
          </div>
        </div>
        <p className="hint">
          Hit the daily loss limit and this account quarantines itself — paused, badge shown, out of the routing
          until you reset it.
        </p>
        <div className="field">
          <label>Symbol override (optional)</label>
          <input
            value={form.symbolOverride}
            onChange={(e) => set("symbolOverride", e.target.value)}
            placeholder="e.g. MES — trades this instead of the leader's symbol"
          />
        </div>
        <p className="hint">
          Leave blank to trade the same symbol as the leader. Set this for mini/micro contract swaps (e.g. leader
          trades ES, this account trades MES at the multiplier above).
        </p>
        <div className="modal-actions">
          <button className="btn btn-ghost" onClick={onClose}>
            Cancel
          </button>
          <button className="btn btn-primary" onClick={handleSave}>
            Save Account
          </button>
        </div>
      </div>
    </div>
  );
}
