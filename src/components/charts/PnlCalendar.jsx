import React, { useState } from "react";
import { dayPnlMap, fmtMoney } from "../../lib/calc.js";
import logo from "../../assets/logo.png";

const DOWS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

export function PnlCalendar({ trades }) {
  const [anchor, setAnchor] = useState(new Date());

  const year = anchor.getFullYear(), month = anchor.getMonth();
  const map = dayPnlMap(trades);
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const firstOfMonth = new Date(year, month, 1);
  const startDate = new Date(firstOfMonth);
  startDate.setDate(startDate.getDate() - startDate.getDay());

  const weeks = [];
  let cursor = new Date(startDate);
  let totalWeeks = 0;
  while (true) {
    let weekPnl = 0, weekTrades = 0;
    const days = [];
    for (let i = 0; i < 7; i++) {
      const inMonth = cursor.getMonth() === month;
      const key = cursor.getTime();
      const info = map[key];
      const isToday = cursor.getTime() === today.getTime();
      if (info) {
        weekPnl += info.pnl;
        weekTrades += info.count;
      }
      days.push({ date: cursor.getDate(), inMonth, isToday, info, key });
      cursor.setDate(cursor.getDate() + 1);
    }
    weeks.push({ days, weekPnl, weekTrades });
    totalWeeks++;
    if (cursor.getMonth() !== month && cursor.getDay() === 0) break;
    if (totalWeeks > 6) break;
  }

  return (
    <div className="panel cal-panel">
      <div className="cal-head">
        <div className="cal-brand">
          <span className="mark">
            <img src={logo} alt="" />
          </span>
          Patchboard Calendar
        </div>
        <div className="cal-nav">
          <button onClick={() => setAnchor(new Date(anchor.getFullYear(), anchor.getMonth() - 1, 1))} aria-label="Previous month">
            &lt;
          </button>
          <div className="cal-month">{anchor.toLocaleDateString(undefined, { month: "long", year: "numeric" })}</div>
          <button onClick={() => setAnchor(new Date(anchor.getFullYear(), anchor.getMonth() + 1, 1))} aria-label="Next month">
            &gt;
          </button>
        </div>
      </div>
      <div className="cal-grid">
        {DOWS.map((d) => (
          <div className="cal-dow" key={d}>
            {d}
          </div>
        ))}
        <div className="cal-dow">Weekly</div>
        {weeks.map((w, wi) => (
          <React.Fragment key={wi}>
            {w.days.map((d) => (
              <div key={d.key} className={`cal-day ${d.inMonth ? "" : "other"} ${d.isToday ? "today" : ""}`}>
                <div className="dnum">{d.date}</div>
                {d.info && (
                  <>
                    <div className={`dpnl ${d.info.pnl >= 0 ? "pos" : "neg"}`}>
                      {d.info.pnl >= 0 ? "+" : ""}
                      {fmtMoney(d.info.pnl)}
                    </div>
                    <div className="dtrades">
                      {d.info.count} trade{d.info.count !== 1 ? "s" : ""}
                    </div>
                  </>
                )}
              </div>
            ))}
            <div className="cal-week">
              <div className={`wv ${w.weekPnl >= 0 ? "pos" : "neg"}`}>
                {w.weekPnl >= 0 ? "+" : ""}
                {fmtMoney(w.weekPnl)}
              </div>
              <div className="wt">
                {w.weekTrades} trade{w.weekTrades !== 1 ? "s" : ""}
              </div>
            </div>
          </React.Fragment>
        ))}
      </div>
    </div>
  );
}
