import React, { useState } from "react";
import { useData } from "../context/DataContext.jsx";
import { ToggleRow } from "../components/common/ToggleRow.jsx";
import { Panel } from "../components/common/Panel.jsx";
import { fmtMoney } from "../lib/calc.js";

export function FirePage() {
  const { accounts, fireTrade, fireResult } = useData();
  const [masterId, setMasterId] = useState("");
  const [symbol, setSymbol] = useState("");
  const [side, setSide] = useState("buy");
  const [mode, setMode] = useState("open");
  const [qty, setQty] = useState("");
  const [price, setPrice] = useState("");
  const [resultPnl, setResultPnl] = useState("");
  const [resQty, setResQty] = useState("");
  const [resEntry, setResEntry] = useState("");
  const [resExit, setResExit] = useState("");
  const [note, setNote] = useState("");

  const master = accounts.find((a) => a.id === masterId) || accounts.find((a) => a.role === "master") || accounts[0] || null;
  const targets = master ? accounts.filter((a) => a.id !== master.id) : [];

  function submit() {
    if (mode === "result") {
      fireResult({ masterId: master?.id, symbol: symbol.trim().toUpperCase(), side, pnl: parseFloat(resultPnl), note: note.trim(),
        qty: parseFloat(resQty), entryPrice: parseFloat(resEntry), exitPrice: parseFloat(resExit),
      });
      setResultPnl("");
      setResQty("");
      setResEntry("");
      setResExit("");
      setNote("");
      return;
    }
    fireTrade({
      masterId: master?.id,
      symbol: symbol.trim().toUpperCase(),
      side,
      qty: parseFloat(qty),
      price: parseFloat(price),
      note: note.trim(),
    });
    setSymbol("");
    setQty("");
    setPrice("");
    setNote("");
  }

  return (
    <>
      <div className="page-head">
        <div>
          <div className="eyebrow">Execution</div>
          <h1 className="display">Fire Trade</h1>
          <p>
            Enter it once on the leader. Patchboard sizes and mirrors it to every active follower automatically —
            applying any symbol override for mini/micro contract swaps.
          </p>
        </div>
      </div>

      <ToggleRow
        style={{ maxWidth: 420, margin: "0 auto 18px auto" }}
        value={mode}
        onChange={setMode}
        options={[
          { value: "open", label: "Open Trade" },
          { value: "result", label: "Log Result (PnL)" },
        ]}
      />

      <div className="fire-layout">
        <div className="panel">
          <div className="field">
            <label>Leader account</label>
            <select value={master?.id || ""} onChange={(e) => setMasterId(e.target.value)}>
              {accounts.length === 0 && <option disabled>No accounts yet</option>}
              {accounts.map((a) => (
                <option key={a.id} value={a.id}>
                  {a.name}
                  {a.role === "master" ? " (leader)" : ""}
                </option>
              ))}
            </select>
          </div>
          <div className="field">
            <label>Symbol</label>
            <input value={symbol} onChange={(e) => setSymbol(e.target.value)} placeholder="e.g. EURUSD, ES, AAPL" style={{ textTransform: "uppercase" }} />
          </div>
          <div className="field">
            <label>Side</label>
            <ToggleRow
              value={side}
              onChange={setSide}
              options={[
                { value: "buy", label: "Buy / Long" },
                { value: "sell", label: "Sell / Short" },
              ]}
            />
          </div>
          {mode === "open" ? (
            <div className="field-row">
              <div className="field">
                <label>Quantity (leader)</label>
                <input type="number" step="0.01" value={qty} onChange={(e) => setQty(e.target.value)} placeholder="1.0" />
              </div>
              <div className="field">
                <label>Entry price</label>
                <input type="number" step="0.00001" value={price} onChange={(e) => setPrice(e.target.value)} placeholder="0.00" />
              </div>
            </div>
          ) : (
            <div className="field">
              <label>Profit / Loss for leader account ($)</label>
              <input type="number" step="0.01" value={resultPnl} onChange={(e) => setResultPnl(e.target.value)} placeholder="e.g. 250 or -120" />
              <p className="hint" style={{ marginTop: 8 }}>
                Logged as an already-closed trade. Every active follower gets this same result scaled by its
                multiplier, and balances update immediately.
              </p>
              <div className="field-row" style={{ marginTop: 14 }}>
                <div className="field">
                  <label>Contracts (optional)</label>
                  <input type="number" step="0.01" value={resQty} onChange={(e) => setResQty(e.target.value)} placeholder="1" />
                </div>
                <div className="field" />
              </div>
              <div className="field-row">
                <div className="field">
                  <label>Entry price (optional)</label>
                  <input type="number" step="0.00001" value={resEntry} onChange={(e) => setResEntry(e.target.value)} placeholder="0.00" />
                </div>
                <div className="field">
                  <label>Exit price (optional)</label>
                  <input type="number" step="0.00001" value={resExit} onChange={(e) => setResExit(e.target.value)} placeholder="0.00" />
                </div>
              </div>
              <p className="hint" style={{ marginTop: 0 }}>Shown on the Position layout of your Share PnL card.</p>
            </div>
          )}
          <div className="field">
            <label>Note (optional)</label>
            <input value={note} onChange={(e) => setNote(e.target.value)} placeholder="Setup, reason, session..." />
          </div>
          <button className="btn btn-primary" style={{ width: "100%", justifyContent: "center", marginTop: 6 }} onClick={submit}>
            {mode === "open" ? "Route Trade to Channels" : "Log Result to Channels"}
          </button>
        </div>

        <Panel title="Routing Preview">
          <RoutePreview master={master} targets={targets} mode={mode} symbol={symbol} qty={qty} resultPnl={resultPnl} />
        </Panel>
      </div>
    </>
  );
}

function RoutePreview({ master, targets, mode, symbol, qty, resultPnl }) {
  if (!master) {
    return <p style={{ color: "var(--text-dimmer)", fontSize: 13 }}>Add an account first.</p>;
  }
  if (targets.length === 0) {
    return (
      <p style={{ color: "var(--text-dimmer)", fontSize: 13 }}>
        Only one account patched in — this trade will book to "{master.name}" alone.
      </p>
    );
  }

  if (mode === "result") {
    const pnl = parseFloat(resultPnl) || 0;
    return (
      <div className="route-list">
        {targets.map((a) => {
          const off = !a.active || a.quarantined;
          const scaled = pnl * a.multiplier;
          const reason = a.quarantined
            ? "quarantined — daily loss limit hit"
            : off
            ? "paused — will not receive this result"
            : `${a.mode.toUpperCase()} · x${a.multiplier}`;
          const cls = scaled >= 0 ? "pos" : "neg";
          return (
            <div className={`route-item ${off ? "off" : ""}`} key={a.id}>
              <div>
                <div className="rn">{a.name}</div>
                <div style={{ fontSize: 10, color: "var(--text-dimmer)" }}>{reason}</div>
              </div>
              <div className={`rq mono ${off ? "" : cls}`}>{pnl ? fmtMoney(scaled) : "—"}</div>
            </div>
          );
        })}
      </div>
    );
  }

  const q = parseFloat(qty) || 0;
  return (
    <div className="route-list">
      {targets.map((a) => {
        const copyQty = q * a.multiplier;
        const off = !a.active || a.quarantined;
        const sym = a.symbolOverride ? a.symbolOverride : symbol.trim().toUpperCase() || "—";
        const reason = a.quarantined
          ? "quarantined — daily loss limit hit"
          : off
          ? "paused — will not receive this trade"
          : `${a.mode.toUpperCase()} · x${a.multiplier}${a.symbolOverride ? " · trades " + a.symbolOverride : ""}`;
        return (
          <div className={`route-item ${off ? "off" : ""}`} key={a.id}>
            <div>
              <div className="rn">{a.name}</div>
              <div style={{ fontSize: 10, color: "var(--text-dimmer)" }}>{reason}</div>
            </div>
            <div className="rq mono">{q ? `${copyQty.toFixed(2)} ${sym}` : "—"}</div>
          </div>
        );
      })}
    </div>
  );
}

