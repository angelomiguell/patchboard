import React from "react";
import { scoreFromAnalytics } from "../../lib/calc.js";

function trianglePt(cx, cy, angleDeg, r) {
  const rad = (angleDeg * Math.PI) / 180;
  return [cx + r * Math.cos(rad), cy + r * Math.sin(rad)];
}

export function ScoreRadar({ analytics }) {
  const { winScore, pfScore, wlScore, overall } = scoreFromAnalytics(analytics);

  const cx = 110, cy = 104, R = 72;
  const angTop = -90, angBR = 30, angBL = 150;
  const outer = [trianglePt(cx, cy, angTop, R), trianglePt(cx, cy, angBR, R), trianglePt(cx, cy, angBL, R)];
  const guide = [trianglePt(cx, cy, angTop, R * 0.55), trianglePt(cx, cy, angBR, R * 0.55), trianglePt(cx, cy, angBL, R * 0.55)];
  const inner = [
    trianglePt(cx, cy, angTop, R * (winScore / 100)),
    trianglePt(cx, cy, angBR, R * (pfScore / 100)),
    trianglePt(cx, cy, angBL, R * (wlScore / 100)),
  ];
  const poly = (pts) => pts.map((p) => p[0].toFixed(1) + "," + p[1].toFixed(1)).join(" ");
  const labelTop = trianglePt(cx, cy, angTop, R + 20);
  const labelBR = trianglePt(cx, cy, angBR, R + 16);
  const labelBL = trianglePt(cx, cy, angBL, R + 16);

  return (
    <>
      <div style={{ display: "flex", justifyContent: "center" }}>
        <svg viewBox="0 0 220 200" width="220" height="200">
          <polygon points={poly(outer)} fill="none" stroke="var(--line)" strokeWidth="1.5" />
          <polygon points={poly(guide)} fill="none" stroke="var(--line)" strokeWidth="1" opacity="0.6" />
          <line x1={cx} y1={cy} x2={outer[0][0].toFixed(1)} y2={outer[0][1].toFixed(1)} stroke="var(--line)" strokeWidth="1" />
          <line x1={cx} y1={cy} x2={outer[1][0].toFixed(1)} y2={outer[1][1].toFixed(1)} stroke="var(--line)" strokeWidth="1" />
          <line x1={cx} y1={cy} x2={outer[2][0].toFixed(1)} y2={outer[2][1].toFixed(1)} stroke="var(--line)" strokeWidth="1" />
          <polygon points={poly(inner)} fill="var(--brass-soft)" stroke="var(--brass)" strokeWidth="2" />
          <text x={labelTop[0].toFixed(1)} y={labelTop[1].toFixed(1)} textAnchor="middle" className="node-label" fontSize="11">
            Win %
          </text>
          <text x={labelBR[0].toFixed(1)} y={labelBR[1].toFixed(1)} textAnchor="start" className="node-label" fontSize="11">
            Profit Factor
          </text>
          <text x={labelBL[0].toFixed(1)} y={labelBL[1].toFixed(1)} textAnchor="end" className="node-label" fontSize="11">
            Win/Loss
          </text>
        </svg>
      </div>
      <div className="score-num-row">
        <span className="score-num">{overall}</span>
        <span className="score-of">/ 100</span>
      </div>
      <div className="score-track">
        <div className="score-fill" style={{ width: `${overall}%` }} />
      </div>
    </>
  );
}
