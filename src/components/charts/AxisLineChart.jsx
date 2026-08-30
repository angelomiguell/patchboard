import React from "react";
import { niceTicks, fmtDateShort } from "../../lib/calc.js";

// Generic small line chart with a left y-axis and bottom x-axis. `points`
// is [{date:Date, value:Number}, ...] already sorted ascending. Falls back
// to a flat zero baseline when there's no data.
export function AxisLineChart({ points, minMax, forceColor, xLabels = 2 }) {
  const w = 460, h = 200, padL = 44, padR = 16, padT = 14, padB = 26;
  let pts = points;
  if (!pts || pts.length === 0) {
    const today = new Date();
    const yesterday = new Date(today.getTime() - 86400000);
    pts = [{ date: yesterday, value: 0 }, { date: today, value: 0 }];
  }
  const min = Math.min(0, ...pts.map((p) => p.value));
  const max = Math.max(minMax || 4, ...pts.map((p) => p.value));
  const ticks = niceTicks(Math.min(0, min), max === min ? min + 4 : max, 5);
  const x = (i) => padL + (pts.length <= 1 ? 0 : (i * (w - padL - padR)) / (pts.length - 1));
  const y = (v) => h - padB - ((v - ticks[0]) / (ticks[ticks.length - 1] - ticks[0])) * (h - padB - padT);
  const linePts = pts.map((p, i) => [x(i), y(p.value)]);
  const line = linePts.map((p, i) => (i === 0 ? "M" : "L") + p[0].toFixed(1) + " " + p[1].toFixed(1)).join(" ");
  const zeroY = y(0);
  const finalVal = pts[pts.length - 1].value;
  const color = forceColor || (finalVal >= 0 ? "var(--green)" : "var(--red)");
  const areaFill = forceColor ? (forceColor === "var(--red)" ? "var(--red-soft)" : "var(--green-soft)") : finalVal >= 0 ? "var(--green-soft)" : "var(--red-soft)";
  const area =
    pts.length > 1
      ? line + ` L ${linePts[linePts.length - 1][0].toFixed(1)} ${zeroY.toFixed(1)} L ${linePts[0][0].toFixed(1)} ${zeroY.toFixed(1)} Z`
      : "";

  const labelCount = Math.min(pts.length, xLabels);

  return (
    <svg viewBox={`0 0 ${w} ${h}`} width="100%" style={{ height: h, minWidth: 320 }}>
      {ticks.map((t, i) => {
        const ty = y(t);
        return (
          <g key={i}>
            <line x1={padL} y1={ty.toFixed(1)} x2={w - padR} y2={ty.toFixed(1)} stroke="var(--line)" strokeWidth="1" strokeDasharray="3 4" />
            <text x={padL - 8} y={(ty + 3).toFixed(1)} textAnchor="end" className="node-sub" fontSize="10">
              {t.toFixed(2)}
            </text>
          </g>
        );
      })}
      {area && <path d={area} fill={areaFill} stroke="none" />}
      <path d={line} fill="none" stroke={color} strokeWidth="2" />
      {pts.length > 1 &&
        Array.from({ length: labelCount }).map((_, i) => {
          const idx = Math.round((i * (pts.length - 1)) / (labelCount - 1));
          return (
            <text
              key={i}
              x={x(idx).toFixed(1)}
              y={h - 8}
              textAnchor={idx === 0 ? "start" : idx === pts.length - 1 ? "end" : "middle"}
              className="node-sub"
              fontSize="10"
            >
              {fmtDateShort(pts[idx].date)}
            </text>
          );
        })}
    </svg>
  );
}
