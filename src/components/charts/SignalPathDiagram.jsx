import React from "react";
import { useNavigate } from "react-router-dom";
import { truncate } from "../../lib/calc.js";

export function SignalPathDiagram({ accounts, pulseKey }) {
  const navigate = useNavigate();
  const master = accounts.find((a) => a.role === "master");
  const copies = accounts.filter((a) => a.role !== "master");

  if (!master && accounts.length === 0) {
    return (
      <div className="empty-state">
        <div className="display">No channels patched in</div>
        <p>Add your first account to see the signal path light up.</p>
        <button className="btn btn-primary btn-sm" onClick={() => navigate("/accounts")}>
          Add an account
        </button>
      </div>
    );
  }
  if (!master) {
    return (
      <div className="empty-state">
        <div className="display">No leader assigned</div>
        <p>Mark one account as Leader in the Accounts tab so trades have somewhere to route from.</p>
        <button className="btn btn-primary btn-sm" onClick={() => navigate("/accounts")}>
          Set a leader
        </button>
      </div>
    );
  }

  const rowH = 54;
  const height = Math.max(rowH * copies.length + 40, 140);
  const width = 620;
  const mx = 90, my = height / 2;
  const nx = 470;

  return (
    <svg id="pathSvg" viewBox={`0 0 ${width} ${height}`} width="100%" style={{ minWidth: 520, height }}>
      {copies.map((a, i) => {
        const ny = 34 + i * rowH + rowH / 2;
        const cls = a.quarantined ? "inactive" : !a.active ? "inactive" : a.mode === "api" ? "api" : "manual";
        const path = `M ${mx + 58} ${my} C ${(mx + nx) / 2} ${my}, ${(mx + nx) / 2} ${ny}, ${nx - 70} ${ny}`;
        return (
          <g key={a.id}>
            <path className={`cable ${cls}`} d={path} />
            <path
              key={`pulse-${a.id}-${pulseKey}`}
              className={`pulse ${a.mode === "api" ? "api" : ""} ${pulseKey ? "fire" : ""}`}
              d={path}
              stroke={a.mode === "api" ? "var(--cyan)" : "var(--brass)"}
            />
            <g className={`node-acct ${a.mode}`} transform={`translate(${nx - 70},${ny - 16})`}>
              <rect width="140" height="32" rx="6" stroke={a.quarantined ? "var(--red)" : undefined} />
              <text x="10" y="14" className="node-label">
                {truncate(a.name, 15)}
              </text>
              <text x="10" y="26" className="node-sub">
                {a.quarantined ? "QUARANTINED" : `${a.mode.toUpperCase()} · x${a.multiplier}`}
              </text>
            </g>
          </g>
        );
      })}
      <g className="node-master" transform={`translate(${mx - 58},${my - 18})`}>
        <rect width="116" height="36" rx="6" />
        <text x="10" y="15" className="node-label">
          {truncate(master.name, 14)}
        </text>
        <text x="10" y="27" className="node-sub">
          LEADER
        </text>
      </g>
    </svg>
  );
}
