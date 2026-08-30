import React from "react";
import { acctPnl, truncate, fmtMoney } from "../../lib/calc.js";

export function ChannelPnlBars({ accounts, trades }) {
  if (accounts.length === 0) {
    return <p style={{ color: "var(--text-dimmer)", fontSize: 13 }}>No accounts yet.</p>;
  }
  const perAcct = accounts.map((a) => ({ a, pnl: acctPnl(trades, a.id) }));
  const max = Math.max(1, ...perAcct.map((p) => Math.abs(p.pnl)));

  return (
    <div>
      {perAcct.map(({ a, pnl }) => {
        const pct = Math.min(100, (Math.abs(pnl) / max) * 100);
        const isPos = pnl >= 0;
        return (
          <div key={a.id} style={{ display: "flex", alignItems: "center", gap: 12, marginBottom: 10 }}>
            <div style={{ width: 140, fontSize: 12, color: "var(--text-dim)", flexShrink: 0 }}>{truncate(a.name, 20)}</div>
            <div style={{ flex: 1, background: "var(--panel-2)", borderRadius: 4, height: 8, position: "relative" }}>
              <div style={{ width: `${pct}%`, height: "100%", borderRadius: 4, background: isPos ? "var(--green)" : "var(--red)" }} />
            </div>
            <div className="mono" style={{ width: 100, textAlign: "right", fontSize: 12 }}>
              <span className={isPos ? "pos" : "neg"}>{fmtMoney(pnl)}</span>
            </div>
          </div>
        );
      })}
    </div>
  );
}
