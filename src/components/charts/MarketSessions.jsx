import React, { useEffect, useState } from "react";
import { MARKET_SESSIONS, isSessionOpen, fmtUTCHour } from "../../lib/calc.js";

export function MarketSessions() {
  const [utcHour, setUtcHour] = useState(new Date().getUTCHours());

  useEffect(() => {
    const id = setInterval(() => setUtcHour(new Date().getUTCHours()), 60000);
    return () => clearInterval(id);
  }, []);

  return (
    <div className="sessions-row">
      {MARKET_SESSIONS.map((s) => {
        const open = isSessionOpen(s, utcHour);
        return (
          <div className={`session-item ${open ? "open" : ""}`} key={s.name}>
            <div className="si-top">
              <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                <span className="si-dot" />
                <span className="si-name">{s.name}</span>
              </div>
              <span className="si-badge">{open ? "Open" : "Closed"}</span>
            </div>
            <div className="si-hours">
              {fmtUTCHour(s.openUTC)} – {fmtUTCHour(s.closeUTC)} UTC
            </div>
          </div>
        );
      })}
    </div>
  );
}
