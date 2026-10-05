import React, { useEffect, useRef, useState } from "react";
import html2canvas from "html2canvas";
import { useData } from "../context/DataContext.jsx";
import { useAuth } from "../context/AuthContext.jsx";
import { useToast } from "../context/ToastContext.jsx";
import { ToggleRow } from "../components/common/ToggleRow.jsx";
import { dayPnlForAccount, acctPnl, totalPnl, truncate, fmtMoney, closedTradesAll, recentPnlSeries } from "../lib/calc.js";
import { BACKGROUND_PRESETS } from "../lib/shareBackgrounds.js";
import { AxisLineChart } from "../components/charts/AxisLineChart.jsx";
import logo from "../assets/logo-transparent.png";

const MAX_IMAGE_BYTES = 8 * 1024 * 1024;
const MAX_VIDEO_BYTES = 40 * 1024 * 1024;

const LAYOUTS = [
  { value: "standard", label: "Accounts", hint: "Every account, day P&L" },
  { value: "profit", label: "Profit", hint: "One big number" },
  { value: "trades", label: "Trades", hint: "Latest closed trades" },
  { value: "daily", label: "Daily", hint: "Last 7 days chart" },
  { value: "position", label: "Position", hint: "One trade, big PnL" },
];

function fmtPrice(n) {
  const v = Number(n);
  if (!Number.isFinite(v)) return "—";
  return v.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}

// MP4/H.264 recording via MediaRecorder is only natively supported in some
// browsers (Safari, newer Chrome/Edge builds) — WebM/VP9 is the universal
// fallback. Pick the best container this browser can actually record to.
function pickRecordingFormat() {
  const candidates = [
    { mimeType: "video/mp4;codecs=avc1", extension: "mp4" },
    { mimeType: "video/mp4;codecs=h264", extension: "mp4" },
    { mimeType: "video/mp4", extension: "mp4" },
    { mimeType: "video/webm;codecs=vp9", extension: "webm" },
    { mimeType: "video/webm;codecs=vp8", extension: "webm" },
    { mimeType: "video/webm", extension: "webm" },
  ];
  return candidates.find((c) => window.MediaRecorder && MediaRecorder.isTypeSupported(c.mimeType)) || candidates[candidates.length - 1];
}

export function SharePage() {
  const { accounts, trades } = useData();
  const { user } = useAuth();
  const toast = useToast();
  const [masked, setMasked] = useState(true);
  const [tag, setTag] = useState("PATCH");
  const [layout, setLayout] = useState("standard"); // "standard" | "profit" | "trades" | "daily"
  // bg: { type: "preset", presetId } | { type: "image", url } | { type: "video", url }
  const [bg, setBg] = useState({ type: "preset", presetId: "default" });
  const [recording, setRecording] = useState(false);
  const [recordSeconds, setRecordSeconds] = useState(null);
  const [recordProgress, setRecordProgress] = useState(0);
  const [busy, setBusy] = useState(null); // "png" | "copy" | null
  const [blurProfit, setBlurProfit] = useState(false);
  const [showPct, setShowPct] = useState(true);
  const [posTradeId, setPosTradeId] = useState("latest");
  const [full, setFull] = useState(false);
  const [fullScale, setFullScale] = useState(1);
  const cardRef = useRef(null);
  const videoRef = useRef(null);
  const imageInputRef = useRef(null);
  const videoInputRef = useRef(null);
  const objectUrlRef = useRef(null);

  const profit = totalPnl(trades);
  const totalBalance = accounts.reduce((s, a) => s + Number(a.balance || 0), 0);
  const ranked = accounts.map((a) => ({ a, day: dayPnlForAccount(trades, a.id) })).sort((x, y) => y.day - x.day);
  const shown = ranked.slice(0, 8);
  const rest = ranked.length - shown.length;
  const recentClosedTrades = closedTradesAll(trades)
    .slice()
    .sort((a, b) => (b.closedAt || 0) - (a.closedAt || 0));
  const shownTrades = recentClosedTrades.slice(0, 8);
  const restTrades = recentClosedTrades.length - shownTrades.length;
  const dailySeries = recentPnlSeries(trades);
  // Contracts traded: the leader's closed trades (followers mirror them, so
  // counting every account would multiply the same position).
  const closedAll = closedTradesAll(trades).filter((t) => Number.isFinite(Number(t.qty)));
  const leaderClosed = closedAll.filter((t) => t.isMaster);
  const totalContracts = (leaderClosed.length ? leaderClosed : closedAll).reduce((n, t) => n + Number(t.qty), 0);
  const contractsText = Number(totalContracts.toFixed(2)).toLocaleString();
  const posTrade = recentClosedTrades.find((t) => t.id === posTradeId) || recentClosedTrades[0] || null;
  const posAcct = posTrade ? accounts.find((a) => a.id === posTrade.accountId) : null;
  const posPnlText = posTrade ? (posTrade.pnl >= 0 ? "+" : "-") + fmtPrice(Math.abs(posTrade.pnl)) : "+0.00";
  // Percentages are return on each account's starting balance, i.e. the
  // current balance minus the P&L earned so far (balances are updated as
  // trades close).
  const startBalance = (a) => Number(a.balance || 0) - acctPnl(trades, a.id);
  const accountsById = Object.fromEntries(accounts.map((a) => [a.id, a]));
  const totalStart = accounts.reduce((sum, a) => sum + startBalance(a), 0);
  function pct(value, base) {
    if (!base || base <= 0) return null;
    const p = (value / base) * 100;
    return (p >= 0 ? "+" : "-") + Math.abs(p).toFixed(2) + "%";
  }
  const now = new Date();
  const userInitial = (user?.name || user?.email || "?").trim().charAt(0).toUpperCase();

  useEffect(() => {
    return () => {
      if (objectUrlRef.current) URL.revokeObjectURL(objectUrlRef.current);
    };
  }, []);

  useEffect(() => {
    if (!full) return;
    function fit() {
      const el = cardRef.current;
      if (!el) return;
      const s = Math.min((window.innerWidth * 0.94) / el.offsetWidth, (window.innerHeight * 0.88) / el.offsetHeight);
      setFullScale(Math.max(0.3, s));
    }
    function onKey(e) {
      if (e.key === "Escape") setFull(false);
    }
    fit();
    window.addEventListener("resize", fit);
    window.addEventListener("keydown", onKey);
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      window.removeEventListener("resize", fit);
      window.removeEventListener("keydown", onKey);
      document.body.style.overflow = prevOverflow;
    };
  }, [full, layout, bg]);

  function setCustomBg(type, url) {
    if (objectUrlRef.current) URL.revokeObjectURL(objectUrlRef.current);
    objectUrlRef.current = url;
    setBg({ type, url });
  }

  function handleImageFile(e) {
    const file = e.target.files && e.target.files[0];
    e.target.value = "";
    if (!file) return;
    if (file.size > MAX_IMAGE_BYTES) {
      toast("Please pick an image under 8MB");
      return;
    }
    setCustomBg("image", URL.createObjectURL(file));
  }

  function handleVideoFile(e) {
    const file = e.target.files && e.target.files[0];
    e.target.value = "";
    if (!file) return;
    if (file.size > MAX_VIDEO_BYTES) {
      toast("Please pick a video under 40MB");
      return;
    }
    setCustomBg("video", URL.createObjectURL(file));
  }

  function clearCustomBg() {
    selectPreset("default");
  }

  function selectPreset(presetId) {
    if (objectUrlRef.current) {
      URL.revokeObjectURL(objectUrlRef.current);
      objectUrlRef.current = null;
    }
    setBg({ type: "preset", presetId });
  }

  function captureVideoFrame() {
    const video = videoRef.current;
    if (!video || !video.videoWidth) return null;
    const canvas = document.createElement("canvas");
    canvas.width = video.videoWidth;
    canvas.height = video.videoHeight;
    canvas.getContext("2d").drawImage(video, 0, 0, canvas.width, canvas.height);
    return canvas.toDataURL("image/png");
  }

  async function renderCardToCanvas() {
    const videoFrame = bg.type === "video" ? captureVideoFrame() : null;
    return await html2canvas(cardRef.current, {
      backgroundColor: null,
      scale: 2,
      useCORS: true,
      onclone: (doc) => {
        if (!videoFrame) return;
        const video = doc.getElementById("shareBgVideo");
        if (!video) return;
        const img = doc.createElement("img");
        img.src = videoFrame;
        img.className = video.className;
        video.replaceWith(img);
      },
    });
  }

  async function downloadShareCard() {
    if (busy) return;
    setBusy("png");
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
    } finally {
      setBusy(null);
    }
  }

  async function copyShareCard() {
    if (busy) return;
    setBusy("copy");
    try {
      const canvas = await renderCardToCanvas();
      const blob = await new Promise((resolve) => canvas.toBlob(resolve, "image/png"));
      if (!blob) throw new Error("empty canvas");
      try {
        await navigator.clipboard.write([new ClipboardItem({ "image/png": blob })]);
        toast("Card copied — paste it anywhere");
      } catch (e) {
        console.error(e);
        toast("Clipboard not available here — use Download instead");
      }
    } catch (e) {
      console.error(e);
      toast("Could not render the card — try again");
    } finally {
      setBusy(null);
    }
  }

  async function downloadShareVideo() {
    if (bg.type !== "video" || recording || busy) return;
    const video = videoRef.current;
    const cardEl = cardRef.current;
    if (!video || !cardEl) return;

    if (!window.MediaRecorder || !HTMLCanvasElement.prototype.captureStream) {
      toast("Video export isn't supported in this browser — try Chrome or Edge");
      return;
    }

    const durationSource = video.duration;
    const seconds = Math.min(Number.isFinite(durationSource) && durationSource > 0 ? durationSource : 30, 30);

    setRecording(true);
    setRecordSeconds(seconds);
    setRecordProgress(0);
    let raf = null;
    let tick = null;
    try {
      // Pin the exact CSS-pixel box we're rendering so the overlay snapshot
      // below and the per-frame video draw always agree on dimensions — if
      // html2canvas were left to auto-measure independently, any tiny
      // mismatch would stretch the overlay out of alignment with the video.
      const scale = 3;
      const cssWidth = cardEl.offsetWidth;
      const cssHeight = cardEl.offsetHeight;
      const width = cssWidth * scale;
      const height = cssHeight * scale;
      const radius = 20 * scale;

      // Render the card's content (head/stats/table/foot) alone, with a transparent
      // background, so it can be composited over each live video frame below.
      const overlayCanvas = await html2canvas(cardEl, {
        backgroundColor: null,
        scale,
        width: cssWidth,
        height: cssHeight,
        useCORS: true,
        onclone: (doc) => {
          const clone = doc.getElementById("shareCardEl");
          if (clone) clone.style.background = "none";
          const media = doc.querySelector(".sc-bg-media");
          if (media) media.style.display = "none";
          const scrim = doc.querySelector(".sc-bg-scrim");
          if (scrim) scrim.style.display = "none";
        },
      });

      // Start the clip from its first frame so the export lines up with the loop.
      try {
        video.currentTime = 0;
        await video.play();
      } catch {
        /* autoplay already running or blocked — recording still works */
      }

      const outCanvas = document.createElement("canvas");
      outCanvas.width = width;
      outCanvas.height = height;
      const ctx = outCanvas.getContext("2d");

      function drawFrame() {
        ctx.clearRect(0, 0, width, height);
        ctx.save();
        ctx.beginPath();
        ctx.moveTo(radius, 0);
        ctx.arcTo(width, 0, width, height, radius);
        ctx.arcTo(width, height, 0, height, radius);
        ctx.arcTo(0, height, 0, 0, radius);
        ctx.arcTo(0, 0, width, 0, radius);
        ctx.closePath();
        ctx.clip();

        const vw = video.videoWidth, vh = video.videoHeight;
        if (vw && vh) {
          const cardRatio = width / height;
          const vidRatio = vw / vh;
          let sx, sy, sw, sh;
          if (vidRatio > cardRatio) {
            sh = vh;
            sw = vh * cardRatio;
            sx = (vw - sw) / 2;
            sy = 0;
          } else {
            sw = vw;
            sh = vw / cardRatio;
            sx = 0;
            sy = (vh - sh) / 2;
          }
          ctx.drawImage(video, sx, sy, sw, sh, 0, 0, width, height);
        }

        const scrimGrad = ctx.createLinearGradient(0, 0, 0, height);
        scrimGrad.addColorStop(0, "rgba(5,8,20,0.45)");
        scrimGrad.addColorStop(1, "rgba(5,8,20,0.68)");
        ctx.fillStyle = scrimGrad;
        ctx.fillRect(0, 0, width, height);

        ctx.drawImage(overlayCanvas, 0, 0, width, height);
        ctx.restore();
        raf = requestAnimationFrame(drawFrame);
      }
      drawFrame();

      const stream = outCanvas.captureStream(30);
      const { mimeType, extension } = pickRecordingFormat();
      const recorder = new MediaRecorder(stream, { mimeType, videoBitsPerSecond: 16_000_000 });
      const chunks = [];
      recorder.ondataavailable = (e) => {
        if (e.data.size) chunks.push(e.data);
      };
      const stopped = new Promise((resolve) => {
        recorder.onstop = resolve;
      });

      recorder.start();
      const startedAt = performance.now();
      tick = setInterval(() => {
        setRecordProgress(Math.min(1, (performance.now() - startedAt) / (seconds * 1000)));
      }, 100);
      await new Promise((resolve) => setTimeout(resolve, seconds * 1000));
      clearInterval(tick);
      tick = null;
      recorder.stop();
      cancelAnimationFrame(raf);
      raf = null;
      await stopped;

      const blob = new Blob(chunks, { type: mimeType });
      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.download = `patchboard-pnl-card.${extension}`;
      link.href = url;
      link.click();
      setTimeout(() => URL.revokeObjectURL(url), 10000);
      toast(extension === "mp4" ? "Video downloaded" : "Video downloaded as .webm — this browser can't record MP4 directly");
    } catch (e) {
      console.error(e);
      toast("Could not record the video — try again");
    } finally {
      if (raf) cancelAnimationFrame(raf);
      if (tick) clearInterval(tick);
      setRecording(false);
      setRecordProgress(0);
      setRecordSeconds(null);
    }
  }

  const activePreset = bg.type === "preset" ? bg.presetId : null;
  const activePresetLabel = BACKGROUND_PRESETS.find((p) => p.id === activePreset)?.label;
  const exporting = recording || busy !== null;

  // Blurred figures use a transparent fill + text-shadow instead of CSS
  // `filter: blur`, because html2canvas (PNG/video export) ignores `filter`
  // but does render text-shadow — so preview and export look identical.
  function pnlStyle(v) {
    const color = v >= 0 ? "#4ADE80" : "#F87171";
    return blurProfit ? { color: "transparent", textShadow: `0 0 7px ${color}, 0 0 7px ${color}, 0 0 3px ${color}66` } : { color };
  }
  const cardStyle = bg.type === "preset" ? { background: BACKGROUND_PRESETS.find((p) => p.id === bg.presetId)?.css } : undefined;

  return (
    <>
      <div className="page-head">
        <div>
          <h1 className="display">Share PnL Card</h1>
          <p>
            A snapshot of your accounts, ready to drop into a chat or post. Mask account names and balances if you
            don't want the real numbers public.
          </p>
        </div>
      </div>
      <div className="share-layout">
        <div className="panel share-controls">
          <section className="sh-sec">
            <h2 className="sh-h">Content</h2>
            <div className="field">
              <label id="shLayoutLbl">Layout</label>
              <div className="sh-layouts" role="group" aria-labelledby="shLayoutLbl">
                {LAYOUTS.map((l) => (
                  <button
                    key={l.value}
                    type="button"
                    className={`sh-layout ${layout === l.value ? "sel" : ""}`}
                    aria-pressed={layout === l.value}
                    onClick={() => setLayout(l.value)}
                  >
                    <span className="n">{l.label}</span>
                    <span className="d">{l.hint}</span>
                  </button>
                ))}
              </div>
            </div>
            {layout === "position" && (
              <div className="field">
                <label htmlFor="shPosTrade">Trade</label>
                <select id="shPosTrade" value={posTrade ? posTrade.id : ""} onChange={(e) => setPosTradeId(e.target.value)} disabled={recentClosedTrades.length === 0}>
                  {recentClosedTrades.length === 0 && <option value="">No closed trades yet</option>}
                  {recentClosedTrades.slice(0, 30).map((t, i) => (
                    <option key={t.id} value={t.id}>
                      {i === 0 ? "Latest · " : ""}
                      {t.symbol} {t.side === "buy" ? "Long" : "Short"} · {fmtMoney(t.pnl)}
                    </option>
                  ))}
                </select>
              </div>
            )}
            <div className="field">
              <label id="shMaskLbl">Account names &amp; balances</label>
              <ToggleRow
                value={masked ? "on" : "off"}
                onChange={(v) => setMasked(v === "on")}
                options={[
                  { value: "on", label: "Hidden (****)" },
                  { value: "off", label: "Shown" },
                ]}
              />
            </div>
            <div className="field">
              <label id="shBlurLbl">Profit figures</label>
              <ToggleRow
                value={blurProfit ? "blur" : "clear"}
                onChange={(v) => setBlurProfit(v === "blur")}
                options={[
                  { value: "clear", label: "Clear" },
                  { value: "blur", label: "Blurred" },
                ]}
              />
            </div>
            <div className="field">
              <label id="shPctLbl">Percentage</label>
              <ToggleRow
                value={showPct ? "on" : "off"}
                onChange={(v) => setShowPct(v === "on")}
                options={[
                  { value: "on", label: "Show %" },
                  { value: "off", label: "Hide %" },
                ]}
              />
              <p className="sh-note" style={{ marginTop: 6 }}>Return on starting balance. With balances hidden, % plus profit can reveal them.</p>
            </div>
            <div className="field">
              <label htmlFor="shTag">Card tag</label>
              <input id="shTag" value={tag} maxLength={20} onChange={(e) => setTag(e.target.value)} placeholder="PATCH" />
            </div>
          </section>

          <section className="sh-sec">
            <h2 className="sh-h">
              Background <span className="sh-h-sub">{bg.type === "preset" ? activePresetLabel : `Custom ${bg.type}`}</span>
            </h2>
            <div className="bg-swatches">
              {BACKGROUND_PRESETS.map((p) => (
                <button
                  key={p.id}
                  type="button"
                  className={`bg-swatch ${activePreset === p.id ? "sel" : ""}`}
                  style={{ background: p.css }}
                  title={p.label}
                  aria-label={p.label}
                  aria-pressed={activePreset === p.id}
                  onClick={() => selectPreset(p.id)}
                />
              ))}
            </div>
            <div className="bg-upload-row">
              <button className={`btn btn-sm ${bg.type === "image" ? "on" : ""}`} type="button" onClick={() => imageInputRef.current?.click()}>
                Upload image
              </button>
              <button className={`btn btn-sm ${bg.type === "video" ? "on" : ""}`} type="button" onClick={() => videoInputRef.current?.click()}>
                Upload video
              </button>
            </div>
            <input ref={imageInputRef} type="file" accept="image/*" style={{ display: "none" }} onChange={handleImageFile} />
            <input ref={videoInputRef} type="file" accept="video/*" style={{ display: "none" }} onChange={handleVideoFile} />
            {(bg.type === "image" || bg.type === "video") ? (
              <div className="bg-clear-row">
                <span>Custom {bg.type} in use</span>
                <button type="button" onClick={clearCustomBg}>
                  Remove
                </button>
              </div>
            ) : (
              <p className="sh-note">Images up to 8MB, videos up to 40MB.</p>
            )}
          </section>

          <section className="sh-sec sh-export">
            <h2 className="sh-h">Export</h2>
            <button className="btn btn-primary sh-wide" onClick={downloadShareCard} disabled={exporting}>
              {busy === "png" ? "Rendering…" : "Download PNG"}
            </button>
            <button className="btn sh-wide" onClick={copyShareCard} disabled={exporting}>
              {busy === "copy" ? "Copying…" : "Copy image"}
            </button>
            {bg.type === "video" && (
              <button className="btn sh-wide sh-rec" onClick={downloadShareVideo} disabled={exporting} aria-busy={recording}>
                {recording && <span className="sh-rec-bar" style={{ transform: `scaleX(${recordProgress})` }} />}
                <span className="sh-rec-label">
                  {recording ? `Recording… ${Math.max(0, Math.ceil(recordSeconds * (1 - recordProgress)))}s left` : "Save as video"}
                </span>
              </button>
            )}
            <p className="hint">
              Rendered in your browser — nothing is uploaded.
              {bg.type === "video" &&
                " Video follows your clip's length (max 30s), has no sound, and saves as .mp4 where supported, otherwise .webm. Keep this tab open while it records."}
            </p>
          </section>
        </div>

        <div className={`sh-preview ${full ? "full" : ""}`} onClick={full ? () => setFull(false) : undefined}>
        {full && (
          <button type="button" className="sh-full-close" onClick={() => setFull(false)} aria-label="Close fullscreen preview">
            Close · Esc
          </button>
        )}
        <div className="sh-stage" style={full ? { transform: `scale(${fullScale})` } : undefined} onClick={full ? (e) => e.stopPropagation() : undefined}>
        <div id="shareCardEl" ref={cardRef} className={layout === "position" ? "pos" : undefined} style={cardStyle}>
          {bg.type === "image" && <img className="sc-bg-media" src={bg.url} alt="" />}
          {bg.type === "video" && (
            <video ref={videoRef} id="shareBgVideo" className="sc-bg-media" src={bg.url} autoPlay loop muted playsInline />
          )}
          {(bg.type === "image" || bg.type === "video") && <div className="sc-bg-scrim" />}
          {layout === "position" ? (
            <div className="sc-pos">
              <div className="sc-pos-top">
                <div className="sc-brand">
                  <div className="sc-brand-mark">
                    <img src={logo} alt="Patchboard logo" />
                  </div>
                  <div className="sc-brand-name">Patchboard</div>
                </div>
                <div className="sc-pos-tag">{(tag || "PATCH").toUpperCase()}</div>
              </div>
              <div className="sc-pos-main">
                <div className="sc-pos-sym">{posTrade ? posTrade.symbol : "No closed trades"}</div>
                {posTrade && (
                  <div className="sc-pos-meta">
                    <span className={`sc-pos-side ${posTrade.side === "buy" ? "long" : "short"}`}>{posTrade.side === "buy" ? "LONG" : "SHORT"}</span>
                    <span>
                      {posTrade.qty} contract{Number(posTrade.qty) !== 1 ? "s" : ""}
                    </span>
                    {posAcct && !masked && <span className="sc-pos-acct">· {truncate(posAcct.name, 18)}</span>}
                  </div>
                )}
                <div className="sc-pos-pnl" style={pnlStyle(posTrade ? posTrade.pnl : 0)}>
                  {posPnlText}
                </div>
                <div className="sc-pos-cur">
                  USD
                  {showPct && posAcct && posTrade && pct(posTrade.pnl, startBalance(posAcct)) && (
                    <span className="sc-pos-pct" style={pnlStyle(posTrade.pnl)}>
                      {pct(posTrade.pnl, startBalance(posAcct))}
                    </span>
                  )}
                </div>
              </div>
              <div className="sc-pos-prices">
                <div>
                  <div className="l">Entry price</div>
                  <div className="v">{posTrade ? fmtPrice(posTrade.entryPrice) : "—"}</div>
                </div>
                <div>
                  <div className="l">Exit price</div>
                  <div className="v">{posTrade ? fmtPrice(posTrade.exitPrice) : "—"}</div>
                </div>
              </div>
              <div className="sc-pos-foot">
                <div className="sc-user-chip">
                  <div className="sc-user-avatar" style={user?.picture ? { backgroundImage: `url(${user.picture})` } : undefined}>
                    {!user?.picture && userInitial}
                  </div>
                  <div>
                    <span className="sc-user-name">@{user?.name || "trader"}</span>
                    <div className="sc-pos-date">
                      {(posTrade?.closedAt ? new Date(posTrade.closedAt) : now).toLocaleDateString(undefined, { month: "short", day: "numeric", year: "numeric" })}
                    </div>
                  </div>
                </div>
                <div className="sc-pos-site">patchboard.com</div>
              </div>
            </div>
          ) : (
            <>
          <div className="sc-head">
            <div className="sc-brand">
              <div className="sc-brand-mark">
                <img src={logo} alt="Patchboard logo" />
              </div>
            </div>
            <div className="sc-tag-big">{(tag || "PATCH").toUpperCase()}</div>
          </div>
          {layout === "profit" ? (
            <div className="sc-stats-profit">
              <div className="sc-profit-hero">
                <div className="l">Total Profit</div>
                <div className="v" style={pnlStyle(profit)}>
                  {fmtMoney(profit)}
                </div>
                {showPct && pct(profit, totalStart) && (
                  <div className="pct" style={pnlStyle(profit)}>
                    {pct(profit, totalStart)}
                  </div>
                )}
              </div>
              <div className="sc-stats-secondary">
                <div className="sc-stat">
                  <div className="l">Contracts Traded</div>
                  <div className="v">{contractsText}</div>
                </div>
                <div className="sc-stat">
                  <div className="l">Total Accounts</div>
                  <div className="v">{accounts.length}</div>
                </div>
                <div className="sc-stat">
                  <div className="l">Total Balance</div>
                  <div className="v">{masked ? "****" : fmtMoney(totalBalance)}</div>
                </div>
              </div>
            </div>
          ) : (
            <div className="sc-stats">
              <div className="sc-stat">
                <div className="l">Contracts Traded</div>
                <div className="v">{contractsText}</div>
              </div>
              <div className="sc-stat">
                <div className="l">Total Accounts</div>
                <div className="v">{accounts.length}</div>
              </div>
              <div className="sc-stat">
                <div className="l">Total Balance</div>
                <div className="v">{masked ? "****" : fmtMoney(totalBalance)}</div>
              </div>
              <div className="sc-stat">
                <div className="l">Total Profit</div>
                <div className="v profit" style={pnlStyle(profit)}>
                  {fmtMoney(profit)}
                </div>
                {showPct && pct(profit, totalStart) && (
                  <div className="pct" style={pnlStyle(profit)}>
                    {pct(profit, totalStart)}
                  </div>
                )}
              </div>
            </div>
          )}
          {layout === "trades" ? (
            <div className="sc-table">
              <div className="sc-table-head">Recent Trades</div>
              <div className="sc-cols sc-grid">
                <span>Symbol</span>
                <span>Side</span>
                <span>PnL</span>
              </div>
              <div>
                {shownTrades.length === 0 ? (
                  <div className="sc-row sc-grid">
                    <div className="c1" style={{ color: "rgba(255,255,255,0.5)" }}>
                      No closed trades yet
                    </div>
                  </div>
                ) : (
                  shownTrades.map((t) => (
                    <div className="sc-row sc-grid" key={t.id}>
                      <div className="c1">{t.symbol}</div>
                      <div className="c2" style={{ textTransform: "uppercase" }}>
                        {t.side}
                      </div>
                      <div className="c3" style={pnlStyle(t.pnl)}>
                        {fmtMoney(t.pnl)}
                        {showPct && accountsById[t.accountId] && pct(t.pnl, startBalance(accountsById[t.accountId])) && (
                          <span className="pct">{pct(t.pnl, startBalance(accountsById[t.accountId]))}</span>
                        )}
                      </div>
                    </div>
                  ))
                )}
              </div>
              {restTrades > 0 && (
                <div className="sc-more">
                  +{restTrades} more trade{restTrades !== 1 ? "s" : ""}
                </div>
              )}
            </div>
          ) : layout === "daily" ? (
            <div className="sc-table">
              <div className="sc-table-head">Daily PnL · Last 7 Days</div>
              <div className="sc-daily-chart-wrap">
                <AxisLineChart points={dailySeries} xLabels={4} />
              </div>
            </div>
          ) : (
            <div className="sc-table">
              <div className="sc-table-head">All Copy Traded Accounts</div>
              <div className="sc-cols sc-grid">
                <span>Account</span>
                <span>Balance</span>
                <span>Day P&amp;L</span>
              </div>
              <div>
                {shown.length === 0 ? (
                  <div className="sc-row sc-grid">
                    <div className="c1" style={{ color: "rgba(255,255,255,0.5)" }}>
                      No accounts patched in yet
                    </div>
                  </div>
                ) : (
                  shown.map(({ a, day }) => (
                    <div className="sc-row sc-grid" key={a.id}>
                      <div className="c1">{masked ? "****" : truncate(a.name, 16)}</div>
                      <div className="c2">{masked ? "****" : fmtMoney(a.balance)}</div>
                      <div className="c3" style={pnlStyle(day)}>
                        {fmtMoney(day)}
                        {showPct && pct(day, startBalance(a)) && <span className="pct">{pct(day, startBalance(a))}</span>}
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
          )}
          <div className="sc-foot">
            <div className="sc-foot-left">
              <div className="sc-user-chip">
                <div className="sc-user-avatar" style={user?.picture ? { backgroundImage: `url(${user.picture})` } : undefined}>
                  {!user?.picture && userInitial}
                </div>
                <span className="sc-user-name">@{user?.name || "trader"}</span>
              </div>
              <div className="sc-watermark">
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                  <circle cx="12" cy="12" r="10" />
                  <line x1="2" y1="12" x2="22" y2="12" />
                  <path d="M12 2a15.3 15.3 0 0 1 4 10 15.3 15.3 0 0 1-4 10 15.3 15.3 0 0 1-4-10 15.3 15.3 0 0 1 4-10z" />
                </svg>
                {/* <span>{typeof window !== "undefined" ? window.location.host : "patchboard"}</span> */}
                <span>patchboard.com</span>
              </div>
            </div>
            <div className="sc-date-chip">
              {now.toLocaleString(undefined, { month: "long", day: "numeric", year: "numeric", hour: "numeric", minute: "2-digit" })}
            </div>
          </div>
            </>
          )}
        </div>
        </div>
        {!full && (
          <div className="sh-preview-bar">
            <p className="sh-preview-note">Preview · exports at 2× resolution</p>
            <button type="button" className="btn btn-sm btn-ghost" onClick={() => setFull(true)}>
              Fullscreen
            </button>
          </div>
        )}
        </div>
      </div>
    </>
  );
}
