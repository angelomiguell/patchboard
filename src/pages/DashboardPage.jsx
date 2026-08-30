import React from "react";
import { useNavigate } from "react-router-dom";
import { useData } from "../context/DataContext.jsx";
import { useDialogs } from "../context/DialogContext.jsx";
import { useModals } from "../context/ModalsContext.jsx";
import { Panel } from "../components/common/Panel.jsx";
import { MarketSessions } from "../components/charts/MarketSessions.jsx";
import { SignalPathDiagram } from "../components/charts/SignalPathDiagram.jsx";
import { EquityCurveChart } from "../components/charts/EquityCurveChart.jsx";
import { ChannelPnlBars } from "../components/charts/ChannelPnlBars.jsx";
import { AnalyticsStats } from "../components/charts/AnalyticsStats.jsx";
import { ScoreRadar } from "../components/charts/ScoreRadar.jsx";
import { AxisLineChart } from "../components/charts/AxisLineChart.jsx";
import { PnlCalendar } from "../components/charts/PnlCalendar.jsx";
import {
  fmtMoney,
  totalPnl,
  totalEquity,
  openTradesCount,
  computeAnalytics,
  dailyCumulativeSeries,
  drawdownSeries,
  recentPnlSeries,
} from "../lib/calc.js";

export function DashboardPage() {
  const { accounts, trades, firePulse, flattenAll } = useData();
  const { confirm } = useDialogs();
  const { openAddAccount } = useModals();
  const navigate = useNavigate();

  const pnl = totalPnl(trades);
  const analytics = computeAnalytics(trades);
  const dailyCum = dailyCumulativeSeries(trades);
  const drawdown = drawdownSeries(trades);
  const currentDrawdown = drawdown.length ? drawdown[drawdown.length - 1].value : 0;
  const recent = recentPnlSeries(trades);

  async function handleFlattenAll() {
    const open = trades.filter((t) => t.status === "open");
    if (open.length === 0) {
      flattenAll();
      return;
    }
    const ok = await confirm(
      `Flatten ${open.length} open position${open.length !== 1 ? "s" : ""} across every account right now? Each closes at its entry price (scratch) since there's no live feed here.`,
      { title: "Flatten all", confirmLabel: "Flatten All", danger: true }
    );
    if (ok) flattenAll();
  }

  return (
    <>
      <div className="page-head">
        <div>
          <div className="eyebrow">Overview</div>
          <h1 className="display">Signal Room</h1>
          <p>
            One leader ticket, routed to every follower you've patched in. Manual accounts log the fill yourself;
            API channels are wired for a backend to fill in later.
          </p>
        </div>
        <div>
          <button className="btn btn-primary" onClick={() => navigate("/fire")}>
            + Fire a Trade
          </button>
        </div>
      </div>

      <div className="quick-actions">
        <button className="quick-tile" onClick={() => navigate("/fire")}>
          <div className="qicon">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <circle cx="12" cy="12" r="9" />
              <circle cx="12" cy="12" r="3" />
            </svg>
          </div>
          <span>Fire a Trade</span>
        </button>
        <button className="quick-tile" onClick={openAddAccount}>
          <div className="qicon">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <line x1="12" y1="5" x2="12" y2="19" />
              <line x1="5" y1="12" x2="19" y2="12" />
            </svg>
          </div>
          <span>Add Account</span>
        </button>
        <button className="quick-tile" onClick={() => navigate("/share")}>
          <div className="qicon">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <circle cx="18" cy="5" r="3" />
              <circle cx="6" cy="12" r="3" />
              <circle cx="18" cy="19" r="3" />
              <line x1="8.6" y1="10.5" x2="15.4" y2="6.5" />
              <line x1="8.6" y1="13.5" x2="15.4" y2="17.5" />
            </svg>
          </div>
          <span>Share PnL Card</span>
        </button>
        <button className="quick-tile" onClick={handleFlattenAll}>
          <div className="qicon" style={{ color: "var(--red)" }}>
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <path d="M12 9v4" />
              <path d="M12 17h.01" />
              <path d="M10.3 3.9 1.8 18a2 2 0 0 0 1.7 3h17a2 2 0 0 0 1.7-3L13.7 3.9a2 2 0 0 0-3.4 0z" />
            </svg>
          </div>
          <span>Flatten All</span>
        </button>
      </div>

      <Panel title="Market Sessions" className="sessions-panel">
        <MarketSessions />
      </Panel>

      <div className="grid-stats">
        <div className="stat">
          <div className="label">Total Equity</div>
          <div className="value mono">{fmtMoney(totalEquity(accounts))}</div>
          <div className="sub">
            {accounts.length} channel{accounts.length !== 1 ? "s" : ""} patched in
          </div>
        </div>
        <div className="stat">
          <div className="label">Realized PnL</div>
          <div className={`value mono ${pnl >= 0 ? "pos" : "neg"}`}>{fmtMoney(pnl)}</div>
          <div className="sub">across all closed trades</div>
        </div>
        <div className="stat">
          <div className="label">Open Trades</div>
          <div className="value mono">{openTradesCount(trades)}</div>
          <div className="sub">awaiting exit or manual PnL</div>
        </div>
        <div className="stat">
          <div className="label">Active Followers</div>
          <div className="value mono">
            {accounts.filter((a) => a.active).length} / {accounts.length}
          </div>
          <div className="sub">will receive fired trades</div>
        </div>
        <div className="stat">
          <div className="label">Quarantined</div>
          <div className={`value mono ${accounts.some((a) => a.quarantined) ? "neg" : ""}`}>
            {accounts.filter((a) => a.quarantined).length}
          </div>
          <div className="sub">hit their daily loss limit</div>
        </div>
      </div>

      <Panel className="signal-panel" title="Signal Path" sub="LEADER → FOLLOWERS">
        <SignalPathDiagram accounts={accounts} pulseKey={firePulse} />
      </Panel>

      <Panel title="Equity Curve · Realized PnL" style={{ marginTop: 18 }}>
        <EquityCurveChart trades={trades} />
      </Panel>

      <Panel title="Channel PnL" style={{ marginTop: 18 }}>
        <ChannelPnlBars accounts={accounts} trades={trades} />
      </Panel>

      <div className="page-head" style={{ marginTop: 30 }}>
        <div>
          <div className="eyebrow">Analytics</div>
          <h1 className="display" style={{ fontSize: 20 }}>
            Performance
          </h1>
          <p>Every stat below is computed live from your ledger, across every account combined.</p>
        </div>
      </div>

      <AnalyticsStats analytics={analytics} tradeCount={trades.length} />

      <div className="analytics-charts-row">
        <div className="panel achart-panel">
          <div className="panel-title">
            <h3>Patchboard Score</h3>
          </div>
          <ScoreRadar analytics={analytics} />
        </div>
        <div className="panel achart-panel">
          <div className="panel-title">
            <h3>Daily Cumulative PnL</h3>
          </div>
          <div className="achart-axes">
            <AxisLineChart points={dailyCum} xLabels={2} />
          </div>
        </div>
        <div className="panel achart-panel">
          <div className="panel-title">
            <h3>Drawdown</h3>
          </div>
          <div className="achart-axes">
            <AxisLineChart points={drawdown} xLabels={2} forceColor="var(--red)" minMax={0} />
            <div style={{ fontSize: 11, color: "var(--text-dimmer)", marginTop: 8 }}>
              Current: <span style={{ color: "var(--red)", fontFamily: "'IBM Plex Mono',monospace" }}>{fmtMoney(currentDrawdown)}</span>
            </div>
          </div>
        </div>
        <div className="panel achart-panel">
          <div className="panel-title">
            <h3>Recent PnL</h3>
          </div>
          <div className="achart-axes">
            <AxisLineChart points={recent} xLabels={4} />
          </div>
        </div>
      </div>

      <PnlCalendar trades={trades} />
    </>
  );
}
