import React, { useRef, useState } from "react";
import html2canvas from "html2canvas";
import { useData } from "../context/DataContext.jsx";
import { useToast } from "../context/ToastContext.jsx";
import { ToggleRow } from "../components/common/ToggleRow.jsx";
import { dayPnlForAccount, totalPnl, truncate, fmtMoney } from "../lib/calc.js";
import logo from "../assets/logo.png";

export function SharePage() {
  const { accounts, trades } = useData();
  const toast = useToast();
  const [masked, setMasked] = useState(true);
  const [tag, setTag] = useState("COPY TRADING");
  const cardRef = useRef(null);

  const profit = totalPnl(trades);
  const ranked = accounts.map((a) => ({ a, day: dayPnlForAccount(trades, a.id) })).sort((x, y) => y.day - x.day);
  const shown = ranked.slice(0, 8);
  const rest = ranked.length - shown.length;
  const now = new Date();

  async function renderCardToCanvas() {
    return await html2canvas(cardRef.current, { backgroundColor: null, scale: 2 });
  }

  async function downloadShareCard() {
    try {
      const canvas = await renderCardToCanvas();
      const link = document.createElement("a");
      link.download = "patchboard-pnl-card.png";
      link.href = canvas.toDataURL("image/png");
      link.click();
      toast("Card downloaded");
    } catch (e) {
      console.error(e);
      toast("Could not render the card — try again");
    }
  }

  async function copyShareCard() {
    try {
      const canvas = await renderCardToCanvas();
      canvas.toBlob(async (blob) => {
        try {
          await navigator.clipboard.write([new ClipboardItem({ "image/png": blob })]);
          toast("Card copied — paste it anywhere");
        } catch (e) {
          console.error(e);
          toast("Clipboard not available here — use Download instead");
        }
      });
    } catch (e) {
      console.error(e);
      toast("Could not render the card — try again");
    }
  }

  return (
    <>
      <div className="page-head">
        <div>
          <div className="eyebrow">Flex It</div>
          <h1 className="display">Share PnL Card</h1>
          <p>
            A snapshot card built from your accounts, ready to drop into a chat or post. Mask account names and
            balances if you don't want the real numbers public.
          </p>
        </div>
      </div>
      <div className="share-layout">
        <div className="panel share-controls">
          <div className="mask-row">
            <div>
              <div className="lbl">Mask accounts &amp; balances</div>
              <div className="sub">Names show as **** and balances are hidden</div>
            </div>
          </div>
          <ToggleRow
            style={{ marginBottom: 16 }}
            value={masked ? "on" : "off"}
            onChange={(v) => setMasked(v === "on")}
            options={[
              { value: "on", label: "Masked" },
              { value: "off", label: "Full detail" },
            ]}
          />
          <div className="field">
            <label>Card tag</label>
            <input value={tag} onChange={(e) => setTag(e.target.value)} />
          </div>
          <button className="btn btn-primary" style={{ width: "100%", justifyContent: "center", marginBottom: 10 }} onClick={downloadShareCard}>
            Download PNG
          </button>
          <button className="btn" style={{ width: "100%", justifyContent: "center" }} onClick={copyShareCard}>
            Copy Image
          </button>
          <p className="hint" style={{ marginTop: 14 }}>
            Rendered entirely in your browser from the data in this session — nothing is uploaded anywhere.
          </p>
        </div>

        <div id="shareCardEl" ref={cardRef}>
          <div className="sc-head">
            <div className="sc-brand">
              <div className="sc-brand-mark">
                <img src={logo} alt="Patchboard logo" />
              </div>
              <div className="sc-brand-name">Patchboard</div>
            </div>
            <div className="sc-meta">
              <span className="sc-tag">{(tag || "COPY TRADING").toUpperCase()}</span>
              <div className="sc-date">
                {now.toLocaleString(undefined, { month: "long", day: "numeric", year: "numeric", hour: "numeric", minute: "2-digit" })}
              </div>
            </div>
          </div>
          <div className="sc-stats">
            <div className="sc-stat">
              <div className="l">Total Accounts</div>
              <div className="v">{accounts.length}</div>
            </div>
            <div className="sc-stat">
              <div className="l">Total Balance</div>
              <div className="v">{masked ? "****" : fmtMoney(accounts.reduce((s, a) => s + Number(a.balance || 0), 0))}</div>
            </div>
            <div className="sc-stat">
              <div className="l">Total Profit</div>
              <div className="v profit" style={{ color: profit >= 0 ? "#4ADE80" : "#F87171" }}>
                {fmtMoney(profit)}
              </div>
            </div>
          </div>
          <div className="sc-table">
            <div className="sc-table-head">All Copy Traded Accounts</div>
            <div className="sc-cols">
              <span>Account</span>
              <span>Balance</span>
              <span>Day P&amp;L</span>
            </div>
            <div>
              {shown.length === 0 ? (
                <div className="sc-row">
                  <div className="c1" style={{ color: "rgba(255,255,255,0.5)" }}>
                    No accounts patched in yet
                  </div>
                </div>
              ) : (
                shown.map(({ a, day }) => (
                  <div className="sc-row" key={a.id}>
                    <div className="c1">{masked ? "****" : truncate(a.name, 16)}</div>
                    <div className="c2">{masked ? "****" : fmtMoney(a.balance)}</div>
                    <div className="c3" style={{ color: day >= 0 ? "#4ADE80" : "#F87171" }}>
                      {fmtMoney(day)}
                    </div>
                  </div>
                ))
              )}
            </div>
            {rest > 0 && (
              <div className="sc-more">
                +{rest} more account{rest !== 1 ? "s" : ""}
              </div>
            )}
          </div>
          <div className="sc-foot">
            <div className="sc-foot-brand">
              <span className="dot" />
              Patchboard Copy Trading Platform
            </div>
            <div className="sc-foot-brand">Generated {now.toLocaleDateString()}</div>
          </div>
        </div>
      </div>
    </>
  );
}
