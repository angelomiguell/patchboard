import React from "react";
import { closedTradesAll } from "../../lib/calc.js";

export function EquityCurveChart({ trades }) {
  const closed = closedTradesAll(trades)
    .slice()
    .sort((a, b) => (a.closedAt || 0) - (b.closedAt || 0));

  if (closed.length < 2) {
    return <p style={{ color: "var(--text-dimmer)", fontSize: 13 }}>Close a couple of trades to see the curve build.</p>;
  }

  let cum = 0;
  const pts = closed.map((t) => {
    cum += t.pnl;
    return cum;
  });
  const w = 900, h = 140, pad = 10;
  const min = Math.min(0, ...pts), max = Math.max(0, ...pts);
  const range = max - min || 1;
  const stepX = (w - pad * 2) / (pts.length - 1);
  const coords = pts.map((v, i) => {
    const x = pad + i * stepX;
    const y = h - pad - ((v - min) / range) * (h - pad * 2);
    return [x, y];
  });
  const line = coords.map((c, i) => (i === 0 ? "M" : "L") + c[0].toFixed(1) + " " + c[1].toFixed(1)).join(" ");
  const zeroY = h - pad - ((0 - min) / range) * (h - pad * 2);
  const areaPath = line + ` L ${coords[coords.length - 1][0].toFixed(1)} ${zeroY.toFixed(1)} L ${coords[0][0].toFixed(1)} ${zeroY.toFixed(1)} Z`;
  const finalPos = pts[pts.length - 1] >= 0;

  return (
    <svg viewBox={`0 0 ${w} ${h}`} width="100%" style={{ height: 140, overflow: "visible" }}>
      <line x1={pad} y1={zeroY.toFixed(1)} x2={w - pad} y2={zeroY.toFixed(1)} stroke="var(--line)" strokeWidth="1" strokeDasharray="4 4" />
      <path d={areaPath} fill={finalPos ? "var(--green-soft)" : "var(--red-soft)"} stroke="none" />
      <path d={line} fill="none" stroke={finalPos ? "var(--green)" : "var(--red)"} strokeWidth="2" />
    </svg>
  );
}
