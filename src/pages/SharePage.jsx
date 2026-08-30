import React, { useEffect, useRef, useState } from "react";
import html2canvas from "html2canvas";
import { useData } from "../context/DataContext.jsx";
import { useAuth } from "../context/AuthContext.jsx";
import { useToast } from "../context/ToastContext.jsx";
import { ToggleRow } from "../components/common/ToggleRow.jsx";
import { dayPnlForAccount, totalPnl, truncate, fmtMoney, closedTradesAll, recentPnlSeries } from "../lib/calc.js";
import { BACKGROUND_PRESETS } from "../lib/shareBackgrounds.js";
import { AxisLineChart } from "../components/charts/AxisLineChart.jsx";
import logo from "../assets/logo.png";

const MAX_IMAGE_BYTES = 8 * 1024 * 1024;
const MAX_VIDEO_BYTES = 40 * 1024 * 1024;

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
  const now = new Date();
  const userInitial = (user?.name || user?.email || "?").trim().charAt(0).toUpperCase();

  useEffect(() => {
    return () => {
      if (objectUrlRef.current) URL.revokeObjectURL(objectUrlRef.current);
    };
  }, []);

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

  async function downloadShareVideo() {
    if (bg.type !== "video" || recording) return;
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
    let raf = null;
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
      await new Promise((resolve) => setTimeout(resolve, seconds * 1000));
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
      URL.revokeObjectURL(url);
      toast(extension === "mp4" ? "Video downloaded" : "Video downloaded as .webm — this browser can't record MP4 directly");
    } catch (e) {
      console.error(e);
      toast("Could not record the video — try again");
    } finally {
      if (raf) cancelAnimationFrame(raf);
      setRecording(false);
      setRecordSeconds(null);
    }
  }

  const activePreset = bg.type === "preset" ? bg.presetId : null;
  const cardStyle = bg.type === "preset" ? { background: BACKGROUND_PRESETS.find((p) => p.id === bg.presetId)?.css } : undefined;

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
            <label>Layout</label>
            <select value={layout} onChange={(e) => setLayout(e.target.value)}>
              <option value="standard">Standard (Accounts)</option>
              <option value="profit">Profit Spotlight</option>
              <option value="trades">Per Trade</option>
              <option value="daily">Daily PnL</option>
            </select>
          </div>
          <div className="field">
            <label>Card tag</label>
            <input value={tag} onChange={(e) => setTag(e.target.value)} />
          </div>

          <div className="field">
            <label>Background</label>
            <div className="bg-swatches">
              {BACKGROUND_PRESETS.map((p) => (
                <button
                  key={p.id}
                  type="button"
                  className={`bg-swatch ${activePreset === p.id ? "sel" : ""}`}
                  style={{ background: p.css }}
                  title={p.label}
                  onClick={() => selectPreset(p.id)}
                />
              ))}
            </div>
          </div>
          <div className="bg-upload-row">
            <button className="btn btn-sm" type="button" onClick={() => imageInputRef.current?.click()}>
              Add Image
            </button>
            <button className="btn btn-sm" type="button" onClick={() => videoInputRef.current?.click()}>
              Add Video
            </button>
          </div>
          <input ref={imageInputRef} type="file" accept="image/*" style={{ display: "none" }} onChange={handleImageFile} />
          <input ref={videoInputRef} type="file" accept="video/*" style={{ display: "none" }} onChange={handleVideoFile} />
          {(bg.type === "image" || bg.type === "video") && (
            <div className="bg-clear-row">
              <span>Custom {bg.type} background active</span>
              <button type="button" onClick={clearCustomBg}>
                Remove
              </button>
            </div>
          )}

          <button className="btn btn-primary" style={{ width: "100%", justifyContent: "center", marginBottom: 10 }} onClick={downloadShareCard}>
            Download PNG
          </button>
          <button className="btn" style={{ width: "100%", justifyContent: "center", marginBottom: bg.type === "video" ? 10 : 0 }} onClick={copyShareCard}>
            Copy Image
          </button>
          {bg.type === "video" && (
            <button className="btn" style={{ width: "100%", justifyContent: "center" }} onClick={downloadShareVideo} disabled={recording}>
              {recording ? `Recording… ${Math.round(recordSeconds)}s` : "Save as Video"}
            </button>
          )}
          <p className="hint" style={{ marginTop: 14 }}>
            Rendered entirely in your browser from the data in this session — nothing is uploaded anywhere.
            {bg.type === "video" &&
              " Video matches your clip's length (capped at 30s) and saves silent, as .mp4 where the browser supports it, otherwise .webm."}
          </p>
        </div>

        <div id="shareCardEl" ref={cardRef} style={cardStyle}>
          {bg.type === "image" && <img className="sc-bg-media" src={bg.url} alt="" />}
          {bg.type === "video" && (
            <video ref={videoRef} id="shareBgVideo" className="sc-bg-media" src={bg.url} autoPlay loop muted playsInline />
          )}
          {(bg.type === "image" || bg.type === "video") && <div className="sc-bg-scrim" />}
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
                <div className="v" style={{ color: profit >= 0 ? "#4ADE80" : "#F87171" }}>
                  {fmtMoney(profit)}
                </div>
              </div>
              <div className="sc-stats-secondary">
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
                <div className="l">Total Accounts</div>
                <div className="v">{accounts.length}</div>
              </div>
              <div className="sc-stat">
                <div className="l">Total Balance</div>
                <div className="v">{masked ? "****" : fmtMoney(totalBalance)}</div>
              </div>
              <div className="sc-stat">
                <div className="l">Total Profit</div>
                <div className="v profit" style={{ color: profit >= 0 ? "#4ADE80" : "#F87171" }}>
                  {fmtMoney(profit)}
                </div>
              </div>
            </div>
          )}
          {layout === "trades" ? (
            <div className="sc-table">
              <div className="sc-table-head">Recent Trades</div>
              <div className="sc-cols">
                <span>Symbol</span>
                <span>Side</span>
                <span>PnL</span>
              </div>
              <div>
                {shownTrades.length === 0 ? (
                  <div className="sc-row">
                    <div className="c1" style={{ color: "rgba(255,255,255,0.5)" }}>
                      No closed trades yet
                    </div>
                  </div>
                ) : (
                  shownTrades.map((t) => (
                    <div className="sc-row" key={t.id}>
                      <div className="c1">{t.symbol}</div>
                      <div className="c2" style={{ textTransform: "uppercase" }}>
                        {t.side}
                      </div>
                      <div className="c3" style={{ color: t.pnl >= 0 ? "#4ADE80" : "#F87171" }}>
                        {fmtMoney(t.pnl)}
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
                <span>{typeof window !== "undefined" ? window.location.host : "patchboard"}</span>
              </div>
            </div>
            <div className="sc-date-chip">
              {now.toLocaleString(undefined, { month: "long", day: "numeric", year: "numeric", hour: "numeric", minute: "2-digit" })}
            </div>
          </div>
        </div>
      </div>
    </>
  );
}
