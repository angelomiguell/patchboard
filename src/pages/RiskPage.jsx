import React from "react";
import { useData } from "../context/DataContext.jsx";
import { todayPnlForAccount, fmtMoney } from "../lib/calc.js";

export function RiskPage() {
  const { accounts, trades, resetQuarantine } = useData();

  return (
    <>
      <div className="page-head">
        <div>
          <div className="eyebrow">Guardrails</div>
          <h1 className="display">Risk Management</h1>
          <p>
            Every account's daily loss limit in one place. Breach it and the account quarantines itself — paused
            and pulled out of routing until you reset it.
          </p>
        </div>
      </div>
      <div className="panel" style={{ padding: 0, overflowX: "auto" }}>
        <table>
          <thead>
            <tr>
              <th>Account</th>
              <th>Group</th>
              <th>Daily Loss Limit</th>
              <th>Today's PnL</th>
              <th>Status</th>
              <th></th>
            </tr>
          </thead>
          <tbody>
            {accounts.length === 0 ? (
              <tr>
                <td colSpan={6} style={{ padding: 30, textAlign: "center", color: "var(--text-dimmer)" }}>
                  No accounts yet.
                </td>
              </tr>
            ) : (
              accounts.map((a) => {
                const today = todayPnlForAccount(trades, a.id);
                const hasLimit = a.dailyLossLimit > 0;
                return (
                  <tr key={a.id}>
                    <td>{a.name}</td>
                    <td>{a.group ? a.group : <span style={{ color: "var(--text-dimmer)" }}>—</span>}</td>
                    <td className="mono">{hasLimit ? fmtMoney(a.dailyLossLimit) : <span style={{ color: "var(--text-dimmer)" }}>No limit</span>}</td>
                    <td className={`mono ${today > 0 ? "pos" : today < 0 ? "neg" : ""}`}>{fmtMoney(today)}</td>
                    <td>
                      {a.quarantined ? (
                        <span className="status-tag" style={{ background: "var(--red-soft)", color: "var(--red)" }}>
                          Quarantined
                        </span>
                      ) : a.active ? (
                        <span className="status-tag closed" style={{ background: "var(--green-soft)", color: "var(--green)" }}>
                          Active
                        </span>
                      ) : (
                        <span className="status-tag closed">Paused</span>
                      )}
                    </td>
                    <td>
                      {a.quarantined && (
                        <button className="btn btn-sm" style={{ borderColor: "var(--red)", color: "var(--red)" }} onClick={() => resetQuarantine(a.id)}>
                          Reset
                        </button>
                      )}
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
