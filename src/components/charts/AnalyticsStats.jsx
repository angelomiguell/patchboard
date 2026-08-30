import React from "react";
import { fmtMoney } from "../../lib/calc.js";

export function AnalyticsStats({ analytics: a, tradeCount }) {
  const pfDisplay = a.profitFactor === Infinity ? "∞" : a.profitFactor.toFixed(2);
  const dayTotal = a.dayWins + a.dayLosses;
  const wlTotal = a.avgWin + a.avgLoss;

  return (
    <div className="analytics-stats">
      <div className="astat">
        <div className="al">
          <span>PNL</span>
          <span className="aicon">$</span>
        </div>
        <div className={`av ${a.pnl >= 0 ? "pos" : "neg"}`}>
          {a.pnl >= 0 ? "+" : ""}
          {fmtMoney(a.pnl)}
        </div>
        <div className="asub">
          {tradeCount} trade{tradeCount !== 1 ? "s" : ""}
        </div>
      </div>
      <div className="astat">
        <div className="al">
          <span>Profit Factor</span>
          <span className="aicon">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <polyline points="3 17 9 11 13 15 21 7" />
              <polyline points="14 7 21 7 21 14" />
            </svg>
          </span>
        </div>
        <div className="av">{a.closed.length ? pfDisplay : "0.00"}</div>
        <div className="asub">{a.closed.length ? (a.grossLoss > 0 ? "" : "no losses yet") : "No data"}</div>
      </div>
      <div className="astat">
        <div className="al">
          <span>Win Rate</span>
        </div>
        <div className="av">{a.winRate.toFixed(1)}%</div>
        <div className="asub">
          {a.wins.length}W - {a.losses.length}L
        </div>
      </div>
      <div className="astat">
        <div className="al">
          <span>Day Win %</span>
        </div>
        <div className="av">{a.dayWinPct.toFixed(1)}%</div>
        <div className="abar-row">
          <div className="abar-seg-win" style={{ width: `${dayTotal ? (a.dayWins / dayTotal) * 100 : 0}%` }} />
          <div className="abar-seg-loss" style={{ width: `${dayTotal ? (a.dayLosses / dayTotal) * 100 : 0}%` }} />
        </div>
        <div className="abar-labels">
          <span>{a.dayWins} win</span>
          <span>{a.dayLosses} loss</span>
        </div>
      </div>
      <div className="astat">
        <div className="al">
          <span>Avg Win/Loss</span>
        </div>
        <div className={`av ${a.closed.length && a.pnl >= 0 ? "pos" : a.closed.length && a.pnl < 0 ? "neg" : ""}`}>
          {fmtMoney(a.closed.length ? a.pnl / a.closed.length : 0)}
        </div>
        <div className="asub">Per trade</div>
        <div className="abar-row">
          <div className="abar-seg-win" style={{ width: `${wlTotal ? (a.avgWin / wlTotal) * 100 : 0}%` }} />
          <div className="abar-seg-loss" style={{ width: `${wlTotal ? (a.avgLoss / wlTotal) * 100 : 0}%` }} />
        </div>
        <div className="abar-labels">
          <span className="pos">{fmtMoney(a.avgWin)}</span>
          <span className="neg">-{fmtMoney(a.avgLoss)}</span>
        </div>
      </div>
      <div className="astat">
        <div className="al">
          <span>Long vs Short</span>
        </div>
        <div className={`av ${a.longPnl + a.shortPnl >= 0 ? "pos" : "neg"}`}>
          {a.longPnl + a.shortPnl >= 0 ? "+" : ""}
          {fmtMoney(a.longPnl + a.shortPnl)}
        </div>
        <div className="asub">Total PnL</div>
        <div className="abar-labels" style={{ marginTop: 10 }}>
          <span>
            L <span className={a.longPnl >= 0 ? "pos" : "neg"}>{a.longPnl >= 0 ? "+" : ""}{fmtMoney(a.longPnl)}</span>
          </span>
          <span>
            S <span className={a.shortPnl >= 0 ? "pos" : "neg"}>{a.shortPnl >= 0 ? "+" : ""}{fmtMoney(a.shortPnl)}</span>
          </span>
        </div>
      </div>
    </div>
  );
}
