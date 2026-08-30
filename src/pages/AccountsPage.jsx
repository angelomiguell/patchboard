import React, { useMemo, useState } from "react";
import { useData } from "../context/DataContext.jsx";
import { useDialogs } from "../context/DialogContext.jsx";
import { useModals } from "../context/ModalsContext.jsx";
import { SwitchToggle } from "../components/common/SwitchToggle.jsx";
import { acctPnl, todayPnlForAccount, fmtMoney } from "../lib/calc.js";

export function AccountsPage() {
  const { accounts, trades, toggleActive, resetQuarantine, deleteAccount } = useData();
  const { confirm } = useDialogs();
  const { openAddAccount, openEditAccount } = useModals();
  const [filterGroup, setFilterGroup] = useState("all");

  const groups = useMemo(() => [...new Set(accounts.map((a) => a.group).filter(Boolean))], [accounts]);
  const shown = filterGroup === "all" || !groups.includes(filterGroup) ? accounts : accounts.filter((a) => a.group === filterGroup);

  async function handleDelete(a) {
    const ok = await confirm(`Remove "${a.name}"? Its trade history stays in the ledger.`, {
      title: "Remove account",
      confirmLabel: "Remove",
      danger: true,
    });
    if (ok) deleteAccount(a.id);
  }

  return (
    <>
      <div className="page-head">
        <div>
          <div className="eyebrow">Channels</div>
          <h1 className="display">Accounts</h1>
          <p>
            Patch in the accounts you want to trade as one. Mark one as Leader — every ticket you fire there routes
            to the active followers below it, sized by each account's multiplier. Set a daily loss limit and a
            follower quarantines itself automatically if it's breached.
          </p>
        </div>
      </div>

      {groups.length > 0 && (
        <div className="filters">
          <select value={groups.includes(filterGroup) ? filterGroup : "all"} onChange={(e) => setFilterGroup(e.target.value)}>
            <option value="all">All groups</option>
            {groups.map((g) => (
              <option key={g} value={g}>
                {g}
              </option>
            ))}
          </select>
        </div>
      )}

      <div className="accounts-grid">
        {shown.map((a) => {
          const isMaster = a.role === "master";
          return (
            <div className={`acct-card ${a.mode} ${isMaster ? "master" : ""}`} style={a.quarantined ? { opacity: 0.75 } : undefined} key={a.id}>
              <div className="row1">
                <div>
                  <div className="name">
                    {a.name}
                    {a.group && <span className="mult-tag"> {a.group}</span>}
                  </div>
                  <div className="broker">
                    {a.broker || "—"}
                    {a.symbolOverride ? ` · trades ${a.symbolOverride}` : ""}
                  </div>
                </div>
                <div style={{ display: "flex", flexDirection: "column", gap: 5, alignItems: "flex-end" }}>
                  {isMaster && <span className="badge master">Leader</span>}
                  <span className={`badge ${a.mode}`}>{a.mode === "api" ? "API" : "Manual"}</span>
                  {a.quarantined && (
                    <span className="badge" style={{ background: "var(--red-soft)", color: "var(--red)" }}>
                      Quarantined
                    </span>
                  )}
                </div>
              </div>
              <div className="metrics">
                <div>
                  <div className="m mono">{fmtMoney(a.balance)}</div>
                  <div className="l">Balance</div>
                </div>
                <div>
                  <div className={`m mono ${acctPnl(trades, a.id) >= 0 ? "pos" : "neg"}`}>{fmtMoney(acctPnl(trades, a.id))}</div>
                  <div className="l">PnL</div>
                </div>
                <div>
                  <div className="m mono">x{a.multiplier}</div>
                  <div className="l">Multiplier</div>
                </div>
              </div>
              {a.dailyLossLimit > 0 && (
                <div style={{ fontSize: 10, color: "var(--text-dimmer)", marginBottom: 8 }}>
                  Daily loss limit {fmtMoney(a.dailyLossLimit)} · today {fmtMoney(todayPnlForAccount(trades, a.id))}
                </div>
              )}
              <div className="foot">
                <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                  {a.quarantined ? (
                    <button className="btn btn-sm" style={{ borderColor: "var(--red)", color: "var(--red)" }} onClick={() => resetQuarantine(a.id)}>
                      Reset
                    </button>
                  ) : (
                    <>
                      <SwitchToggle on={a.active} onClick={() => toggleActive(a.id)} title="Active for copying" />
                      <span style={{ fontSize: 11, color: "var(--text-dimmer)" }}>{a.active ? "Routing" : "Paused"}</span>
                    </>
                  )}
                </div>
                <div style={{ display: "flex", gap: 10 }}>
                  <button className="icon-btn" style={{ color: "var(--text-dim)" }} onClick={() => openEditAccount(a.id)} title="Edit">
                    Edit
                  </button>
                  <button className="icon-btn" onClick={() => handleDelete(a)} title="Remove">
                    Remove
                  </button>
                </div>
              </div>
            </div>
          );
        })}
        <button className="add-tile" onClick={openAddAccount}>
          <span className="plus">+</span>
          <span>Patch in an account</span>
        </button>
      </div>
    </>
  );
}
