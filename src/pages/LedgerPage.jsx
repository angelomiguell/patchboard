import React, { useState } from "react";
import { useData } from "../context/DataContext.jsx";
import { useDialogs } from "../context/DialogContext.jsx";
import { fmtMoney } from "../lib/calc.js";

export function LedgerPage() {
  const { accounts, trades, closeTrade, setManualPnl, deleteTrade } = useData();
  const { prompt, confirm } = useDialogs();
  const [filterAccount, setFilterAccount] = useState("all");
  const [filterStatus, setFilterStatus] = useState("all");

  const list = trades.filter(
    (t) => (filterAccount === "all" || t.accountId === filterAccount) && (filterStatus === "all" || t.status === filterStatus)
  );

  async function handleQuickClose(t) {
    const val = await prompt(`Exit price for ${t.ticket} (${t.symbol})`, String(t.entryPrice ?? ""), {
      title: "Close trade",
      confirmLabel: "Close",
      inputType: "number",
      step: "0.00001",
    });
    if (val === null) return;
    closeTrade(t.id, val);
  }

  async function handleDelete(t) {
    const ok = await confirm(`Delete ${t.ticket}? This does not reverse any balance change already applied.`, {
      title: "Delete trade",
      confirmLabel: "Delete",
      danger: true,
    });
    if (ok) deleteTrade(t.id);
  }

  return (
    <>
      <div className="page-head">
        <div>
          <div className="eyebrow">Records</div>
          <h1 className="display">Ledger</h1>
          <p>Every fill across every channel. Close a trade with an exit price, or key in PnL by hand — your call.</p>
        </div>
      </div>
      <div className="filters">
        <select value={filterAccount} onChange={(e) => setFilterAccount(e.target.value)}>
          <option value="all">All accounts</option>
          {accounts.map((a) => (
            <option key={a.id} value={a.id}>
              {a.name}
            </option>
          ))}
        </select>
        <select value={filterStatus} onChange={(e) => setFilterStatus(e.target.value)}>
          <option value="all">All statuses</option>
          <option value="open">Open only</option>
          <option value="closed">Closed only</option>
        </select>
      </div>
      <div className="panel" style={{ padding: 0, overflowX: "auto" }}>
        <table>
          <thead>
            <tr>
              <th>Ticket</th>
              <th>Account</th>
              <th>Symbol</th>
              <th>Side</th>
              <th>Qty</th>
              <th>Entry</th>
              <th>Exit</th>
              <th>PnL</th>
              <th>Status</th>
              <th></th>
            </tr>
          </thead>
          <tbody>
            {list.length === 0 ? (
              <tr>
                <td colSpan={10} style={{ padding: 30, textAlign: "center", color: "var(--text-dimmer)" }}>
                  No trades match yet. Fire one from the Fire Trade tab.
                </td>
              </tr>
            ) : (
              list.map((t) => {
                const acct = accounts.find((a) => a.id === t.accountId);
                const acctName = acct ? acct.name : "(removed)";
                return (
                  <tr key={t.id}>
                    <td className="mono ticket">{t.ticket}</td>
                    <td>
                      {acctName}
                      {t.isMaster && (
                        <span className="mono" style={{ fontSize: 9, color: "var(--brass)" }}>
                          {" "}
                          LDR
                        </span>
                      )}
                      {t.manual && (
                        <span className="mono" style={{ fontSize: 9, color: "var(--text-dimmer)" }}>
                          {" "}
                          MANUAL
                        </span>
                      )}
                    </td>
                    <td className="mono">{t.symbol}</td>
                    <td>
                      <span className={`side-tag ${t.side}`}>{t.side}</span>
                    </td>
                    <td className="mono">{t.qty == null ? "—" : t.qty}</td>
                    <td className="mono">{t.entryPrice == null ? "—" : t.entryPrice}</td>
                    <td className="mono">
                      {t.status === "open" ? (
                        <input
                          className="pnl-input"
                          type="number"
                          step="0.00001"
                          placeholder="exit"
                          onKeyDown={(e) => {
                            if (e.key === "Enter") closeTrade(t.id, e.currentTarget.value);
                          }}
                          onBlur={(e) => {
                            if (e.target.value) closeTrade(t.id, e.target.value);
                          }}
                        />
                      ) : t.exitPrice == null ? (
                        "—"
                      ) : (
                        t.exitPrice
                      )}
                    </td>
                    <td className={`mono ${t.pnl > 0 ? "pos" : t.pnl < 0 ? "neg" : ""}`}>
                      {t.status === "open" ? (
                        <input
                          className="pnl-input"
                          type="number"
                          step="0.01"
                          placeholder="manual pnl"
                          onKeyDown={(e) => {
                            if (e.key === "Enter") setManualPnl(t.id, e.currentTarget.value);
                          }}
                          onBlur={(e) => {
                            if (e.target.value) setManualPnl(t.id, e.target.value);
                          }}
                        />
                      ) : (
                        fmtMoney(t.pnl)
                      )}
                    </td>
                    <td>
                      <span className={`status-tag ${t.status}`}>{t.status}</span>
                    </td>
                    <td className="row-actions">
                      {t.status === "open" && (
                        <button className="icon-btn" style={{ color: "var(--text-dim)" }} onClick={() => handleQuickClose(t)}>
                          Close
                        </button>
                      )}
                      <button className="icon-btn" onClick={() => handleDelete(t)}>
                        Del
                      </button>
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>
    </>
  );
}
