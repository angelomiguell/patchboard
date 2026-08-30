export function uid() {
  return Math.random().toString(36).slice(2, 9);
}

export function seedAccounts() {
  return [
    { id: uid(), name: "Main Brokerage", broker: "Tradovate", mode: "manual", role: "master", multiplier: 1, active: true, balance: 10000, apiKey: "", group: "Live", dailyLossLimit: 0, symbolOverride: "", quarantined: false },
    { id: uid(), name: "Apex Eval 50K", broker: "Rithmic", mode: "manual", role: "copy", multiplier: 0.5, active: true, balance: 50000, apiKey: "", group: "Apex", dailyLossLimit: 1000, symbolOverride: "", quarantined: false },
    { id: uid(), name: "MyFundedFutures", broker: "NinjaTrader", mode: "api", role: "copy", multiplier: 0.1, active: true, balance: 4000, apiKey: "key •••91C2", group: "MFF", dailyLossLimit: 500, symbolOverride: "MES", quarantined: false },
  ];
}

export function fmtMoney(n) {
  const v = Number(n) || 0;
  const sign = v < 0 ? "-" : "";
  return sign + "$" + Math.abs(v).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}

export function truncate(s, n) {
  return s.length > n ? s.slice(0, n - 1) + "…" : s;
}

export function nextTicket(trades) {
  return "TCK-" + String(trades.length + 1).padStart(4, "0");
}

export function isToday(ts) {
  if (!ts) return false;
  const d = new Date(ts), n = new Date();
  return d.getFullYear() === n.getFullYear() && d.getMonth() === n.getMonth() && d.getDate() === n.getDate();
}

export function totalPnl(trades) {
  return trades.reduce((s, t) => s + (typeof t.pnl === "number" ? t.pnl : 0), 0);
}

export function totalEquity(accounts) {
  return accounts.reduce((s, a) => s + Number(a.balance || 0), 0);
}

export function openTradesCount(trades) {
  return trades.filter((t) => t.status === "open").length;
}

export function todayPnlForAccount(trades, id) {
  return trades
    .filter((t) => t.accountId === id && t.status === "closed" && isToday(t.closedAt))
    .reduce((s, t) => s + (typeof t.pnl === "number" ? t.pnl : 0), 0);
}

export function dayPnlForAccount(trades, id) {
  return todayPnlForAccount(trades, id);
}

export function acctPnl(trades, id) {
  return trades.filter((t) => t.accountId === id && typeof t.pnl === "number").reduce((s, t) => s + t.pnl, 0);
}

export function computePnl(trade, exitPrice) {
  const dir = trade.side === "buy" ? 1 : -1;
  return (exitPrice - trade.entryPrice) * dir * trade.qty;
}

export function mkTrade(accountId, symbol, side, qty, entryPrice, note, groupId, openedAt, isMaster, trades) {
  return {
    id: uid(),
    ticket: nextTicket(trades),
    groupId,
    accountId,
    symbol,
    side,
    qty,
    entryPrice,
    exitPrice: null,
    pnl: null,
    status: "open",
    note,
    openedAt,
    closedAt: null,
    isMaster,
  };
}

/* ============================================================
   MARKET SESSIONS — standard forex session hours in UTC
   (approximate, doesn't account for regional DST shifts).
   ============================================================ */
export const MARKET_SESSIONS = [
  { name: "Sydney", openUTC: 22, closeUTC: 7 },
  { name: "Tokyo", openUTC: 0, closeUTC: 9 },
  { name: "London", openUTC: 8, closeUTC: 17 },
  { name: "New York", openUTC: 13, closeUTC: 22 },
];

export function isSessionOpen(session, utcHour) {
  if (session.openUTC < session.closeUTC) {
    return utcHour >= session.openUTC && utcHour < session.closeUTC;
  }
  // wraps past midnight UTC (e.g. Sydney 22:00 -> 07:00)
  return utcHour >= session.openUTC || utcHour < session.closeUTC;
}

export function fmtUTCHour(h) {
  return String(h).padStart(2, "0") + ":00";
}

/* ============================================================
   ANALYTICS — stat cards, score radar, charts, calendar.
   All computed live from `trades` across every account combined.
   ============================================================ */
export function closedTradesAll(trades) {
  return trades.filter((t) => t.status === "closed" && typeof t.pnl === "number");
}

export function computeAnalytics(trades) {
  const closed = closedTradesAll(trades);
  const wins = closed.filter((t) => t.pnl > 0);
  const losses = closed.filter((t) => t.pnl < 0);
  const grossProfit = wins.reduce((s, t) => s + t.pnl, 0);
  const grossLoss = Math.abs(losses.reduce((s, t) => s + t.pnl, 0));
  const pnl = closed.reduce((s, t) => s + t.pnl, 0);
  const winRate = closed.length ? (wins.length / closed.length) * 100 : 0;
  const profitFactor = grossLoss > 0 ? grossProfit / grossLoss : grossProfit > 0 ? Infinity : 0;
  const avgWin = wins.length ? grossProfit / wins.length : 0;
  const avgLoss = losses.length ? grossLoss / losses.length : 0;

  const byDay = {};
  closed.forEach((t) => {
    const d = new Date(t.closedAt);
    const key = d.getFullYear() + "-" + (d.getMonth() + 1) + "-" + d.getDate();
    byDay[key] = (byDay[key] || 0) + t.pnl;
  });
  const dayKeys = Object.keys(byDay);
  const dayWins = dayKeys.filter((k) => byDay[k] > 0).length;
  const dayLosses = dayKeys.filter((k) => byDay[k] < 0).length;
  const dayWinPct = dayKeys.length ? (dayWins / dayKeys.length) * 100 : 0;

  const longTrades = closed.filter((t) => t.side === "buy");
  const shortTrades = closed.filter((t) => t.side === "sell");
  const longPnl = longTrades.reduce((s, t) => s + t.pnl, 0);
  const shortPnl = shortTrades.reduce((s, t) => s + t.pnl, 0);

  return {
    closed, wins, losses, grossProfit, grossLoss, pnl, winRate, profitFactor, avgWin, avgLoss,
    dayWins, dayLosses, dayWinPct, longTrades, shortTrades, longPnl, shortPnl,
  };
}

export function scoreFromAnalytics(a) {
  const winScore = a.winRate;
  const pfScore = a.profitFactor === Infinity ? 100 : Math.min((a.profitFactor / 3) * 100, 100);
  const wlScore = a.avgLoss > 0 ? Math.min((a.avgWin / a.avgLoss / 2) * 100, 100) : a.avgWin > 0 ? 100 : 0;
  const overall = a.closed.length ? Math.round((winScore + pfScore + wlScore) / 3) : 0;
  return { winScore, pfScore, wlScore, overall };
}

export function niceTicks(min, max, count) {
  if (min === max) {
    min = 0;
    max = Math.max(4, max);
  }
  const step = (max - min) / (count - 1);
  const ticks = [];
  for (let i = 0; i < count; i++) ticks.push(min + step * i);
  return ticks;
}

export function fmtDateShort(d) {
  return d.toLocaleDateString(undefined, { month: "short", day: "numeric" });
}

export function dailyCumulativeSeries(trades) {
  const closed = closedTradesAll(trades)
    .filter((t) => t.closedAt)
    .sort((a, b) => a.closedAt - b.closedAt);
  if (closed.length === 0) return [];
  const byDay = {};
  closed.forEach((t) => {
    const d = new Date(t.closedAt);
    d.setHours(0, 0, 0, 0);
    const key = d.getTime();
    byDay[key] = (byDay[key] || 0) + t.pnl;
  });
  const dayKeys = Object.keys(byDay).map(Number).sort((a, b) => a - b);
  let cum = 0;
  return dayKeys.map((k) => {
    cum += byDay[k];
    return { date: new Date(k), value: Math.round(cum * 100) / 100 };
  });
}

export function drawdownSeries(trades) {
  const series = dailyCumulativeSeries(trades);
  if (!series.length) return [];
  let peak = -Infinity;
  return series.map((p) => {
    peak = Math.max(peak, p.value);
    return { date: p.date, value: Math.round((p.value - peak) * 100) / 100 };
  });
}

export function recentPnlSeries(trades, days = 7) {
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const byDay = {};
  closedTradesAll(trades).forEach((t) => {
    if (!t.closedAt) return;
    const d = new Date(t.closedAt);
    d.setHours(0, 0, 0, 0);
    byDay[d.getTime()] = (byDay[d.getTime()] || 0) + t.pnl;
  });
  const pts = [];
  for (let i = days - 1; i >= 0; i--) {
    const d = new Date(today.getTime() - i * 86400000);
    pts.push({ date: d, value: Math.round((byDay[d.getTime()] || 0) * 100) / 100 });
  }
  return pts;
}

export function dayPnlMap(trades) {
  const map = {};
  closedTradesAll(trades).forEach((t) => {
    if (!t.closedAt) return;
    const d = new Date(t.closedAt);
    d.setHours(0, 0, 0, 0);
    const key = d.getTime();
    if (!map[key]) map[key] = { pnl: 0, count: 0 };
    map[key].pnl += t.pnl;
    map[key].count += 1;
  });
  return map;
}
