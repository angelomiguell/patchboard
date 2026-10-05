import React, { createContext, useContext, useEffect, useRef, useState } from "react";
import { storageGet, storageSet } from "../lib/storage.js";
import { seedAccounts, uid, nextTicket, computePnl, mkTrade, fmtMoney } from "../lib/calc.js";
import { useToast } from "./ToastContext.jsx";
import { useAuth } from "./AuthContext.jsx";

const DataContext = createContext(null);

export function DataProvider({ children }) {
  const { user } = useAuth();
  const toast = useToast();
  const [accounts, setAccounts] = useState([]);
  const [trades, setTrades] = useState([]);
  const [ready, setReady] = useState(false);
  const [firePulse, setFirePulse] = useState(0);
  const userKey = user?.uid || user?.email || "guest";
  const loadedForKey = useRef(null);

  useEffect(() => {
    let cancelled = false;
    setReady(false);
    (async () => {
      let nextAccounts;
      try {
        const a = await storageGet("pb-accounts:" + userKey);
        nextAccounts = a && a.value ? JSON.parse(a.value) : seedAccounts();
      } catch (e) {
        nextAccounts = seedAccounts();
      }
      let nextTrades;
      try {
        const t = await storageGet("pb-trades:" + userKey);
        nextTrades = t && t.value ? JSON.parse(t.value) : [];
      } catch (e) {
        nextTrades = [];
      }
      if (cancelled) return;
      loadedForKey.current = userKey;
      setAccounts(nextAccounts);
      setTrades(nextTrades);
      setReady(true);
    })();
    return () => {
      cancelled = true;
    };
  }, [userKey]);

  useEffect(() => {
    if (!ready || loadedForKey.current !== userKey) return;
    storageSet("pb-accounts:" + userKey, JSON.stringify(accounts)).catch(() => {});
  }, [accounts, ready, userKey]);

  useEffect(() => {
    if (!ready || loadedForKey.current !== userKey) return;
    storageSet("pb-trades:" + userKey, JSON.stringify(trades)).catch(() => {});
  }, [trades, ready, userKey]);

  function checkQuarantine(accountList, tradeList, accountId) {
    return accountList.map((a) => {
      if (a.id !== accountId || !a.dailyLossLimit || a.dailyLossLimit <= 0 || a.quarantined) return a;
      const todayPnl = tradeList
        .filter((t) => t.accountId === a.id && t.status === "closed" && isSameDay(t.closedAt, Date.now()))
        .reduce((s, t) => s + (typeof t.pnl === "number" ? t.pnl : 0), 0);
      if (todayPnl <= -Math.abs(a.dailyLossLimit)) {
        toast(`${a.name} quarantined — daily loss limit hit`);
        return { ...a, quarantined: true, active: false };
      }
      return a;
    });
  }

  function saveAccount(fields, editingId) {
    setAccounts((prev) => {
      let next = prev;
      if (fields.role === "master") {
        next = prev.map((a) => (a.id !== editingId ? { ...a, role: "copy" } : a));
      }
      if (editingId) {
        next = next.map((a) => (a.id === editingId ? { ...a, ...fields } : a));
      } else {
        next = [...next, { id: uid(), active: true, quarantined: false, ...fields }];
      }
      return next;
    });
    toast(editingId ? "Account updated" : "Account patched in");
  }

  function deleteAccount(id) {
    const a = accounts.find((x) => x.id === id);
    setAccounts((prev) => prev.filter((x) => x.id !== id));
    toast(a ? `${a.name} removed` : "Account removed");
  }

  function toggleActive(id) {
    setAccounts((prev) => prev.map((a) => (a.id === id ? { ...a, active: !a.active } : a)));
  }

  function resetQuarantine(id) {
    const a = accounts.find((x) => x.id === id);
    setAccounts((prev) => prev.map((x) => (x.id === id ? { ...x, quarantined: false, active: true } : x)));
    if (a) toast(`${a.name} reset and back in the rotation`);
  }

  function fireTrade({ masterId, symbol, side, qty, price, note }) {
    const master = accounts.find((a) => a.id === masterId);
    if (!master) {
      toast("Add an account before firing a trade");
      return;
    }
    if (!symbol) {
      toast("Enter a symbol");
      return;
    }
    if (!qty || qty <= 0) {
      toast("Enter a quantity");
      return;
    }
    if (!price || price <= 0) {
      toast("Enter an entry price");
      return;
    }

    const openedAt = Date.now();
    const groupId = uid();
    const newTrades = [];

    newTrades.push(mkTrade(master.id, symbol, side, qty, price, note, groupId, openedAt, true, trades));

    accounts
      .filter((a) => a.id !== master.id && a.active && !a.quarantined)
      .forEach((a) => {
        const copyQty = Math.round(qty * a.multiplier * 100) / 100;
        const copySymbol = a.symbolOverride ? a.symbolOverride : symbol;
        if (copyQty > 0) {
          newTrades.push(mkTrade(a.id, copySymbol, side, copyQty, price, note, groupId, openedAt, false, [...trades, ...newTrades]));
        }
      });

    setTrades((prev) => [...newTrades, ...prev]);
    setFirePulse((p) => p + 1);
    toast(`Routed ${symbol} to ${newTrades.length} account${newTrades.length !== 1 ? "s" : ""}`);
  }

  function fireResult({ masterId, symbol, side, pnl, note, qty, entryPrice, exitPrice }) {
    const master = accounts.find((a) => a.id === masterId);
    if (!master) {
      toast("Add an account before logging a result");
      return;
    }
    if (isNaN(pnl) || pnl === 0) {
      toast("Enter a profit or loss amount");
      return;
    }
    const sym = symbol || "MANUAL";
    const now = Date.now();
    const groupId = uid();
    const newTrades = [];
    const touchedAccountIds = [];
    let nextAccounts = accounts;

    const hasQty = Number.isFinite(qty) && qty > 0;
    const hasEntry = Number.isFinite(entryPrice) && entryPrice > 0;
    const hasExit = Number.isFinite(exitPrice) && exitPrice > 0;

    function logFor(acct, resultPnl) {
      const rounded = Math.round(resultPnl * 100) / 100;
      newTrades.push({
        id: uid(), ticket: nextTicket([...trades, ...newTrades]), groupId, accountId: acct.id, symbol: sym,
        side, qty: hasQty ? Math.round(qty * (acct.id === master.id ? 1 : acct.multiplier) * 100) / 100 : null,
        entryPrice: hasEntry ? entryPrice : null, exitPrice: hasExit ? exitPrice : null, pnl: rounded, status: "closed", note,
        openedAt: now, closedAt: now, isMaster: acct.id === master.id, manual: true,
      });
      nextAccounts = nextAccounts.map((a) =>
        a.id === acct.id ? { ...a, balance: Math.round((Number(a.balance) + rounded) * 100) / 100 } : a
      );
      touchedAccountIds.push(acct.id);
    }

    logFor(master, pnl);
    accounts
      .filter((a) => a.id !== master.id && a.active && !a.quarantined)
      .forEach((a) => logFor(a, pnl * a.multiplier));

    const allTrades = [...newTrades, ...trades];
    touchedAccountIds.forEach((id) => {
      nextAccounts = checkQuarantine(nextAccounts, allTrades, id);
    });

    setTrades(allTrades);
    setAccounts(nextAccounts);
    setFirePulse((p) => p + 1);
    toast(`Logged ${fmtMoney(pnl)} result across ${newTrades.length} account${newTrades.length !== 1 ? "s" : ""}`);
  }

  function closeTrade(id, exitVal) {
    const exitPrice = parseFloat(exitVal);
    if (!exitPrice || exitPrice <= 0) return;
    const t = trades.find((x) => x.id === id);
    if (!t) return;
    const pnl = Math.round(computePnl(t, exitPrice) * 100) / 100;
    const updatedTrades = trades.map((x) =>
      x.id === id ? { ...x, exitPrice, pnl, status: "closed", closedAt: Date.now() } : x
    );
    let nextAccounts = accounts.map((a) =>
      a.id === t.accountId ? { ...a, balance: Math.round((Number(a.balance) + pnl) * 100) / 100 } : a
    );
    nextAccounts = checkQuarantine(nextAccounts, updatedTrades, t.accountId);
    setTrades(updatedTrades);
    setAccounts(nextAccounts);
    toast(`${t.ticket} closed · ${fmtMoney(pnl)}`);
  }

  function setManualPnl(id, val) {
    const pnl = parseFloat(val);
    if (isNaN(pnl)) return;
    const t = trades.find((x) => x.id === id);
    if (!t) return;
    const rounded = Math.round(pnl * 100) / 100;
    const updatedTrades = trades.map((x) =>
      x.id === id
        ? { ...x, pnl: rounded, status: "closed", closedAt: Date.now(), exitPrice: x.exitPrice || x.entryPrice }
        : x
    );
    let nextAccounts = accounts.map((a) =>
      a.id === t.accountId ? { ...a, balance: Math.round((Number(a.balance) + rounded) * 100) / 100 } : a
    );
    nextAccounts = checkQuarantine(nextAccounts, updatedTrades, t.accountId);
    setTrades(updatedTrades);
    setAccounts(nextAccounts);
    toast(`${t.ticket} logged manually · ${fmtMoney(rounded)}`);
  }

  function deleteTrade(id) {
    setTrades((prev) => prev.filter((x) => x.id !== id));
  }

  function flattenAll() {
    const open = trades.filter((t) => t.status === "open");
    if (open.length === 0) {
      toast("No open positions to flatten");
      return;
    }
    setTrades((prev) =>
      prev.map((t) =>
        t.status === "open" ? { ...t, exitPrice: t.entryPrice, pnl: 0, status: "closed", closedAt: Date.now() } : t
      )
    );
    toast(`Flattened ${open.length} position${open.length !== 1 ? "s" : ""}`);
  }

  const value = {
    accounts,
    trades,
    ready,
    firePulse,
    saveAccount,
    deleteAccount,
    toggleActive,
    resetQuarantine,
    fireTrade,
    fireResult,
    closeTrade,
    setManualPnl,
    deleteTrade,
    flattenAll,
  };

  return <DataContext.Provider value={value}>{children}</DataContext.Provider>;
}

function isSameDay(ts, ref) {
  if (!ts) return false;
  const d = new Date(ts), n = new Date(ref);
  return d.getFullYear() === n.getFullYear() && d.getMonth() === n.getMonth() && d.getDate() === n.getDate();
}

export function useData() {
  const ctx = useContext(DataContext);
  if (!ctx) throw new Error("useData must be used within a DataProvider");
  return ctx;
}
