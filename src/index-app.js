
/* ============================================================
   AUTH — Firebase Authentication (Google provider + email/password
   for guest username/password accounts). The actual sign-in/sign-up
   UI lives on login.html; this file just consumes whatever session
   Firebase already established (see the module script in <head>,
   which redirects here to login.html if nobody is signed in).
   ============================================================ */
let currentUser = null;

function signOut(){
  const label = currentUser ? (currentUser.name || currentUser.email) : '';
  if(!confirm(`Sign out${label ? ' of '+label : ''}? Your data stays saved and will be here when you sign back in.`)) return;
  if(window.__fbSignOut){ window.__fbSignOut().catch(()=>{}); }
  window.location.href = 'login.html';
}
function toastRaw(msg){
  // fallback toast usable before the main toast() function/DOM exists
  if(typeof toast==='function') toast(msg); else alert(msg);
}
function updateUserChrome(){
  const av = document.getElementById('tbAvatar');
  if(!av || !currentUser) return;
  if(currentUser.picture){
    av.style.backgroundImage = `url(${currentUser.picture})`;
    av.textContent = '';
  }else{
    av.style.backgroundImage = 'none';
    av.textContent = (currentUser.name||currentUser.email||'?').trim().charAt(0).toUpperCase();
  }
  av.title = `${currentUser.name} · click to sign out`;
}
async function enterApp(){
  document.getElementById('authGate').style.display = 'none';
  try{
    const saved = await storageGet('pb-avatar:'+userKey());
    if(saved && saved.value) currentUser.picture = saved.value;
  }catch(e){ /* no saved avatar yet */ }
  updateUserChrome();
  loadState();
}
// Called by the Firebase module script in <head> once it knows who's
// signed in. Handles both orderings: Firebase may resolve before or
// after this script runs.
window.__patchboardOnAuth = function(fbUser){
  currentUser = {uid:fbUser.uid, email:fbUser.email, name:fbUser.name, picture:fbUser.picture};
  enterApp();
};
if(window.__patchboardPendingUser){
  window.__patchboardOnAuth(window.__patchboardPendingUser);
}

/* ---- account dropdown menu + profile/settings modals ---- */
let pendingAvatarDataUrl = null;

document.addEventListener('click', (e)=>{
  const menu = document.getElementById('userMenu');
  const wrap = document.querySelector('.tb-user-wrap');
  if(menu && menu.classList.contains('show') && wrap && !wrap.contains(e.target)){
    menu.classList.remove('show');
  }
});
function toggleUserMenu(e){
  e.stopPropagation();
  const menu = document.getElementById('userMenu');
  if(!menu) return;
  if(!menu.classList.contains('show')){
    document.getElementById('umName').textContent = (currentUser && currentUser.name) || 'Trader';
    document.getElementById('umEmail').textContent = (currentUser && currentUser.email) || '';
  }
  menu.classList.toggle('show');
}

function openProfileModal(){
  document.getElementById('userMenu').classList.remove('show');
  pendingAvatarDataUrl = null;
  document.getElementById('profileUsername').value = (currentUser && currentUser.name) || '';
  const preview = document.getElementById('profileAvatarPreview');
  const pic = currentUser && currentUser.picture;
  if(pic){
    preview.style.backgroundImage = `url(${pic})`;
    preview.textContent = '';
  }else{
    preview.style.backgroundImage = 'none';
    preview.textContent = ((currentUser && (currentUser.name||currentUser.email))||'?').trim().charAt(0).toUpperCase();
  }
  document.getElementById('profileOverlay').classList.add('show');
}
function closeProfileModal(){ document.getElementById('profileOverlay').classList.remove('show'); }

function handleAvatarFile(e){
  const file = e.target.files && e.target.files[0];
  if(!file) return;
  if(file.size > 1024*1024*2){ toast('Please pick an image under 2MB'); return; }
  const reader = new FileReader();
  reader.onload = () => {
    pendingAvatarDataUrl = reader.result;
    const preview = document.getElementById('profileAvatarPreview');
    preview.style.backgroundImage = `url(${pendingAvatarDataUrl})`;
    preview.textContent = '';
  };
  reader.readAsDataURL(file);
}

async function saveProfile(){
  const name = document.getElementById('profileUsername').value.trim();
  if(!name){ toast('Enter a username'); return; }
  try{
    if(window.__fbUpdateDisplayName) await window.__fbUpdateDisplayName(name);
  }catch(e){
    console.error(e);
    toast('Could not update username — try again');
    return;
  }
  currentUser.name = name;
  if(pendingAvatarDataUrl){
    currentUser.picture = pendingAvatarDataUrl;
    try{ await storageSet('pb-avatar:'+userKey(), pendingAvatarDataUrl); }
    catch(e){ console.warn('avatar not persisted', e); }
  }
  updateUserChrome();
  closeProfileModal();
  toast('Profile updated');
}

function openSettingsModal(){
  document.getElementById('userMenu').classList.remove('show');
  document.getElementById('settingsEmail').value = (currentUser && currentUser.email) || '';
  document.getElementById('settingsOverlay').classList.add('show');
}
function closeSettingsModal(){ document.getElementById('settingsOverlay').classList.remove('show'); }


/* ============================================================
   STORAGE — works both inside a Claude artifact (window.storage)
   and as a standalone deployed page (falls back to localStorage).
   Keys are namespaced per signed-in user so separate Google
   accounts on the same browser keep separate data.
   ============================================================ */
const hasClaudeStorage = (typeof window !== 'undefined') && !!window.storage && typeof window.storage.get === 'function';
let memAccounts = null, memTrades = null;
function userKey(){ return (currentUser && currentUser.uid) ? currentUser.uid : ((currentUser && currentUser.email) ? currentUser.email : 'guest'); }

async function storageGet(key){
  if(hasClaudeStorage){
    try{ return await window.storage.get(key); }catch(e){ /* fall through */ }
  }
  try{
    const v = localStorage.getItem(key);
    return v!==null ? {value:v} : null;
  }catch(e){ return null; }
}
async function storageSet(key, value){
  if(hasClaudeStorage){
    try{ return await window.storage.set(key, value); }catch(e){ /* fall through */ }
  }
  try{ localStorage.setItem(key, value); return {value}; }
  catch(e){ console.warn('no persistent storage available', e); return null; }
}

async function loadState(){
  try{
    const a = await storageGet('pb-accounts:'+userKey());
    accounts = a && a.value ? JSON.parse(a.value) : seedAccounts();
  }catch(e){ accounts = memAccounts || seedAccounts(); }
  try{
    const t = await storageGet('pb-trades:'+userKey());
    trades = t && t.value ? JSON.parse(t.value) : [];
  }catch(e){ trades = memTrades || []; }
  renderAll();
}
async function saveAccounts(){
  memAccounts = accounts;
  try{ await storageSet('pb-accounts:'+userKey(), JSON.stringify(accounts)); }
  catch(e){ console.warn('storage unavailable, kept in memory only', e); }
}
async function saveTrades(){
  memTrades = trades;
  try{ await storageSet('pb-trades:'+userKey(), JSON.stringify(trades)); }
  catch(e){ console.warn('storage unavailable, kept in memory only', e); }
}

function seedAccounts(){
  return [
    {id:uid(), name:'Main Brokerage', broker:'Tradovate', mode:'manual', role:'master', multiplier:1, active:true, balance:10000, apiKey:'', group:'Live', dailyLossLimit:0, symbolOverride:'', quarantined:false},
    {id:uid(), name:'Apex Eval 50K', broker:'Rithmic', mode:'manual', role:'copy', multiplier:0.5, active:true, balance:50000, apiKey:'', group:'Apex', dailyLossLimit:1000, symbolOverride:'', quarantined:false},
    {id:uid(), name:'MyFundedFutures', broker:'NinjaTrader', mode:'api', role:'copy', multiplier:0.1, active:true, balance:4000, apiKey:'key •••91C2', group:'MFF', dailyLossLimit:500, symbolOverride:'MES', quarantined:false}
  ];
}
function uid(){ return Math.random().toString(36).slice(2,9); }

let accounts = [];
let trades = [];

/* ============================================================
   NAV
   ============================================================ */
document.querySelectorAll('.nav-item').forEach(btn=>{
  btn.addEventListener('click', ()=> goView(btn.dataset.view));
});
const crumbNames = {dashboard:'Home', accounts:'Connections', fire:'Cockpit', risk:'Risk Management', ledger:'Journaling', share:'Share PnL'};
function goView(name){
  document.querySelectorAll('.nav-item').forEach(b=> b.classList.toggle('active', b.dataset.view===name));
  document.querySelectorAll('.view').forEach(v=> v.classList.remove('active'));
  document.getElementById('view-'+name).classList.add('active');
  document.getElementById('crumbLabel').textContent = crumbNames[name] || name;
  if(name==='fire') renderFireView();
  if(name==='ledger') renderLedger();
  if(name==='accounts') renderAccounts();
  if(name==='dashboard') renderDashboard();
  if(name==='risk') renderRisk();
  if(name==='share') renderShareCard();
}

/* ============================================================
   TOASTS
   ============================================================ */
function toast(msg){
  const wrap = document.getElementById('toastWrap');
  const el = document.createElement('div');
  el.className='toast';
  el.textContent = msg;
  wrap.appendChild(el);
  setTimeout(()=>{ el.style.opacity='0'; el.style.transition='opacity .3s'; setTimeout(()=>el.remove(),300); }, 2600);
}

/* ============================================================
   RENDER: DASHBOARD
   ============================================================ */
function fmtMoney(n){
  const v = Number(n)||0;
  const sign = v<0 ? '-' : '';
  return sign + '$' + Math.abs(v).toLocaleString(undefined,{minimumFractionDigits:2, maximumFractionDigits:2});
}
function totalPnl(){
  return trades.reduce((s,t)=> s + (typeof t.pnl==='number' ? t.pnl : 0), 0);
}
function totalEquity(){
  return accounts.reduce((s,a)=> s + Number(a.balance||0), 0);
}
function openTradesCount(){
  return trades.filter(t=>t.status==='open').length;
}

/* ============================================================
   MARKET SESSIONS — standard forex session hours in UTC (approximate,
   doesn't account for regional DST shifts). Recomputed every minute
   so the open/closed state stays current without a page refresh.
   ============================================================ */
const MARKET_SESSIONS = [
  {name:'Sydney',   openUTC:22, closeUTC:7},
  {name:'Tokyo',    openUTC:0,  closeUTC:9},
  {name:'London',   openUTC:8,  closeUTC:17},
  {name:'New York', openUTC:13, closeUTC:22}
];
function isSessionOpen(session, utcHour){
  if(session.openUTC < session.closeUTC){
    return utcHour >= session.openUTC && utcHour < session.closeUTC;
  }
  // wraps past midnight UTC (e.g. Sydney 22:00 -> 07:00)
  return utcHour >= session.openUTC || utcHour < session.closeUTC;
}
function fmtUTCHour(h){ return String(h).padStart(2,'0')+':00'; }
function renderMarketSessions(){
  const wrap = document.getElementById('sessionsRow');
  if(!wrap) return;
  const now = new Date();
  const utcHour = now.getUTCHours();
  wrap.innerHTML = MARKET_SESSIONS.map(s=>{
    const open = isSessionOpen(s, utcHour);
    return `<div class="session-item ${open?'open':''}">
      <div class="si-top">
        <div style="display:flex; align-items:center; gap:8px;">
          <span class="si-dot"></span>
          <span class="si-name">${s.name}</span>
        </div>
        <span class="si-badge">${open?'Open':'Closed'}</span>
      </div>
      <div class="si-hours">${fmtUTCHour(s.openUTC)} – ${fmtUTCHour(s.closeUTC)} UTC</div>
    </div>`;
  }).join('');
}
setInterval(renderMarketSessions, 60000);

function renderDashboard(){
  const grid = document.getElementById('statGrid');
  const pnl = totalPnl();
  grid.innerHTML = `
    <div class="stat">
      <div class="label">Total Equity</div>
      <div class="value mono">${fmtMoney(totalEquity())}</div>
      <div class="sub">${accounts.length} channel${accounts.length!==1?'s':''} patched in</div>
    </div>
    <div class="stat">
      <div class="label">Realized PnL</div>
      <div class="value mono ${pnl>=0?'pos':'neg'}">${fmtMoney(pnl)}</div>
      <div class="sub">across all closed trades</div>
    </div>
    <div class="stat">
      <div class="label">Open Trades</div>
      <div class="value mono">${openTradesCount()}</div>
      <div class="sub">awaiting exit or manual PnL</div>
    </div>
    <div class="stat">
      <div class="label">Active Followers</div>
      <div class="value mono">${accounts.filter(a=>a.active).length} / ${accounts.length}</div>
      <div class="sub">will receive fired trades</div>
    </div>
    <div class="stat">
      <div class="label">Quarantined</div>
      <div class="value mono ${accounts.some(a=>a.quarantined)?'neg':''}">${accounts.filter(a=>a.quarantined).length}</div>
      <div class="sub">hit their daily loss limit</div>
    </div>`;

  renderSignalPath();
  renderPnlBars();
  renderEquityCurve();
  renderAnalyticsStats();
  renderDailyCumulativePnl();
  renderDrawdown();
  renderRecentPnl();
  renderCalendar();
  renderMarketSessions();
}

function isToday(ts){
  if(!ts) return false;
  const d = new Date(ts), n = new Date();
  return d.getFullYear()===n.getFullYear() && d.getMonth()===n.getMonth() && d.getDate()===n.getDate();
}
function todayPnlForAccount(id){
  return trades.filter(t=>t.accountId===id && t.status==='closed' && isToday(t.closedAt))
    .reduce((s,t)=>s+(typeof t.pnl==='number'?t.pnl:0),0);
}
function checkQuarantine(accountId){
  const a = accounts.find(x=>x.id===accountId);
  if(!a || !a.dailyLossLimit || a.dailyLossLimit<=0) return;
  const todayPnl = todayPnlForAccount(a.id);
  if(todayPnl <= -Math.abs(a.dailyLossLimit) && !a.quarantined){
    a.quarantined = true;
    a.active = false;
    toast(`${a.name} quarantined — daily loss limit hit`);
  }
}
function resetQuarantine(id){
  const a = accounts.find(x=>x.id===id);
  a.quarantined = false;
  a.active = true;
  saveAccounts();
  renderAccounts(); renderDashboard();
  toast(`${a.name} reset and back in the rotation`);
}
function renderEquityCurve(){
  const el = document.getElementById('equityCurve');
  const closed = trades.filter(t=>t.status==='closed' && typeof t.pnl==='number').sort((a,b)=>(a.closedAt||0)-(b.closedAt||0));
  if(closed.length<2){
    el.innerHTML = `<p style="color:var(--text-dimmer); font-size:13px;">Close a couple of trades to see the curve build.</p>`;
    return;
  }
  let cum=0;
  const pts = closed.map(t=>{ cum += t.pnl; return cum; });
  const w=900,h=140,pad=10;
  const min=Math.min(0,...pts), max=Math.max(0,...pts);
  const range = (max-min)||1;
  const stepX = (w-pad*2)/(pts.length-1);
  const coords = pts.map((v,i)=>{
    const x = pad + i*stepX;
    const y = h - pad - ((v-min)/range)*(h-pad*2);
    return [x,y];
  });
  const line = coords.map((c,i)=> (i===0?'M':'L')+c[0].toFixed(1)+' '+c[1].toFixed(1)).join(' ');
  const zeroY = h - pad - ((0-min)/range)*(h-pad*2);
  const areaPath = line + ` L ${coords[coords.length-1][0].toFixed(1)} ${zeroY.toFixed(1)} L ${coords[0][0].toFixed(1)} ${zeroY.toFixed(1)} Z`;
  const finalPos = pts[pts.length-1]>=0;
  el.innerHTML = `<svg viewBox="0 0 ${w} ${h}" width="100%" style="height:140px; overflow:visible;">
    <line x1="${pad}" y1="${zeroY.toFixed(1)}" x2="${w-pad}" y2="${zeroY.toFixed(1)}" stroke="var(--line)" stroke-width="1" stroke-dasharray="4 4"></line>
    <path d="${areaPath}" fill="${finalPos?'var(--green-soft)':'var(--red-soft)'}" stroke="none"></path>
    <path d="${line}" fill="none" stroke="${finalPos?'var(--green)':'var(--red)'}" stroke-width="2"></path>
  </svg>`;
}

function renderSignalPath(){
  const wrap = document.getElementById('signalSvgWrap');
  const master = accounts.find(a=>a.role==='master');
  const copies = accounts.filter(a=>a.role!=='master');

  if(!master && accounts.length===0){
    wrap.innerHTML = `<div class="empty-state">
      <div class="display">No channels patched in</div>
      <p>Add your first account to see the signal path light up.</p>
      <button class="btn btn-primary btn-sm" onclick="goView('accounts')">Add an account</button>
    </div>`;
    return;
  }
  if(!master){
    wrap.innerHTML = `<div class="empty-state">
      <div class="display">No leader assigned</div>
      <p>Mark one account as Leader in the Accounts tab so trades have somewhere to route from.</p>
      <button class="btn btn-primary btn-sm" onclick="goView('accounts')">Set a leader</button>
    </div>`;
    return;
  }

  const rowH = 54;
  const height = Math.max(rowH*copies.length + 40, 140);
  const width = 620;
  const mx = 90, my = height/2;
  const nx = 470;

  let svg = `<svg id="pathSvg" viewBox="0 0 ${width} ${height}" width="100%" style="min-width:520px; height:${height}px;">`;

  copies.forEach((a,i)=>{
    const ny = 34 + i*rowH + rowH/2;
    const cls = a.quarantined ? 'inactive' : (!a.active ? 'inactive' : (a.mode==='api' ? 'api' : 'manual'));
    const path = `M ${mx+58} ${my} C ${(mx+nx)/2} ${my}, ${(mx+nx)/2} ${ny}, ${nx-70} ${ny}`;
    svg += `<path class="cable ${cls}" d="${path}"></path>`;
    svg += `<path class="pulse ${a.mode==='api'?'api':''}" id="pulse-${a.id}" d="${path}" stroke="${a.mode==='api'?'var(--cyan)':'var(--brass)'}"></path>`;
    svg += `<g class="node-acct ${a.mode}" transform="translate(${nx-70},${ny-16})">
      <rect width="140" height="32" rx="6" ${a.quarantined?'stroke="var(--red)"':''}></rect>
      <text x="10" y="14" class="node-label">${escapeHtml(truncate(a.name,15))}</text>
      <text x="10" y="26" class="node-sub">${a.quarantined?'QUARANTINED':(a.mode.toUpperCase()+' · x'+a.multiplier)}</text>
    </g>`;
  });

  svg += `<g class="node-master" transform="translate(${mx-58},${my-18})">
      <rect width="116" height="36" rx="6"></rect>
      <text x="10" y="15" class="node-label">${escapeHtml(truncate(master.name,14))}</text>
      <text x="10" y="27" class="node-sub">LEADER</text>
    </g>`;
  svg += `</svg>`;
  wrap.innerHTML = svg;
}
function pulseSignalPath(){
  document.querySelectorAll('.pulse').forEach(p=>{
    p.classList.remove('fire');
    void p.offsetWidth;
    p.classList.add('fire');
  });
}
function truncate(s,n){ return s.length>n ? s.slice(0,n-1)+'…' : s; }
function escapeHtml(s){ return String(s).replace(/[&<>"']/g, c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c])); }

function renderPnlBars(){
  const el = document.getElementById('pnlBars');
  if(accounts.length===0){ el.innerHTML = `<p style="color:var(--text-dimmer); font-size:13px;">No accounts yet.</p>`; return; }
  const perAcct = accounts.map(a=>{
    const pnl = trades.filter(t=>t.accountId===a.id && typeof t.pnl==='number').reduce((s,t)=>s+t.pnl,0);
    return {a, pnl};
  });
  const max = Math.max(1, ...perAcct.map(p=>Math.abs(p.pnl)));
  el.innerHTML = perAcct.map(p=>{
    const pct = Math.min(100, Math.abs(p.pnl)/max*100);
    const isPos = p.pnl>=0;
    return `<div style="display:flex; align-items:center; gap:12px; margin-bottom:10px;">
      <div style="width:140px; font-size:12px; color:var(--text-dim); flex-shrink:0;">${escapeHtml(truncate(p.a.name,20))}</div>
      <div style="flex:1; background:var(--panel-2); border-radius:4px; height:8px; position:relative;">
        <div style="width:${pct}%; height:100%; border-radius:4px; background:${isPos?'var(--green)':'var(--red)'};"></div>
      </div>
      <div class="mono" style="width:100px; text-align:right; font-size:12px;" class="${isPos?'pos':'neg'}"><span class="${isPos?'pos':'neg'}">${fmtMoney(p.pnl)}</span></div>
    </div>`;
  }).join('');
}

/* ============================================================
   ANALYTICS DASHBOARD — stat cards, score radar, charts, calendar
   All computed live from `trades` across every account combined.
   ============================================================ */
function closedTradesAll(){ return trades.filter(t=>t.status==='closed' && typeof t.pnl==='number'); }

function computeAnalytics(){
  const closed = closedTradesAll();
  const wins = closed.filter(t=>t.pnl>0);
  const losses = closed.filter(t=>t.pnl<0);
  const grossProfit = wins.reduce((s,t)=>s+t.pnl,0);
  const grossLoss = Math.abs(losses.reduce((s,t)=>s+t.pnl,0));
  const pnl = closed.reduce((s,t)=>s+t.pnl,0);
  const winRate = closed.length ? (wins.length/closed.length*100) : 0;
  const profitFactor = grossLoss>0 ? (grossProfit/grossLoss) : (grossProfit>0 ? Infinity : 0);
  const avgWin = wins.length ? grossProfit/wins.length : 0;
  const avgLoss = losses.length ? grossLoss/losses.length : 0;

  // day win %
  const byDay = {};
  closed.forEach(t=>{
    const d = new Date(t.closedAt);
    const key = d.getFullYear()+'-'+(d.getMonth()+1)+'-'+d.getDate();
    byDay[key] = (byDay[key]||0) + t.pnl;
  });
  const dayKeys = Object.keys(byDay);
  const dayWins = dayKeys.filter(k=>byDay[k]>0).length;
  const dayLosses = dayKeys.filter(k=>byDay[k]<0).length;
  const dayWinPct = dayKeys.length ? (dayWins/dayKeys.length*100) : 0;

  // long vs short
  const longTrades = closed.filter(t=>t.side==='buy');
  const shortTrades = closed.filter(t=>t.side==='sell');
  const longPnl = longTrades.reduce((s,t)=>s+t.pnl,0);
  const shortPnl = shortTrades.reduce((s,t)=>s+t.pnl,0);

  return {closed, wins, losses, grossProfit, grossLoss, pnl, winRate, profitFactor, avgWin, avgLoss,
    dayWins, dayLosses, dayWinPct, longTrades, shortTrades, longPnl, shortPnl};
}

function renderAnalyticsStats(){
  const el = document.getElementById('analyticsStats');
  if(!el) return;
  const a = computeAnalytics();
  const pfDisplay = a.profitFactor===Infinity ? '∞' : a.profitFactor.toFixed(2);
  const winPct = a.closed.length ? Math.min(100, Math.round((a.wins.length/a.closed.length)*100)) : 0;

  el.innerHTML = `
    <div class="astat">
      <div class="al"><span>PNL</span><span class="aicon">$</span></div>
      <div class="av ${a.pnl>=0?'pos':'neg'}">${a.pnl>=0?'+':''}${fmtMoney(a.pnl)}</div>
      <div class="asub">${trades.length} trade${trades.length!==1?'s':''}</div>
    </div>
    <div class="astat">
      <div class="al"><span>Profit Factor</span><span class="aicon"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polyline points="3 17 9 11 13 15 21 7"/><polyline points="14 7 21 7 21 14"/></svg></span></div>
      <div class="av">${a.closed.length ? pfDisplay : '0.00'}</div>
      <div class="asub">${a.closed.length ? (a.grossLoss>0?'':'no losses yet') : 'No data'}</div>
    </div>
    <div class="astat">
      <div class="al"><span>Win Rate</span></div>
      <div class="av">${a.winRate.toFixed(1)}%</div>
      <div class="asub">${a.wins.length}W - ${a.losses.length}L</div>
    </div>
    <div class="astat">
      <div class="al"><span>Day Win %</span></div>
      <div class="av">${a.dayWinPct.toFixed(1)}%</div>
      <div class="abar-row"><div class="abar-seg-win" style="width:${a.dayWins+a.dayLosses?a.dayWins/(a.dayWins+a.dayLosses)*100:0}%"></div><div class="abar-seg-loss" style="width:${a.dayWins+a.dayLosses?a.dayLosses/(a.dayWins+a.dayLosses)*100:0}%"></div></div>
      <div class="abar-labels"><span>${a.dayWins} win</span><span>${a.dayLosses} loss</span></div>
    </div>
    <div class="astat">
      <div class="al"><span>Avg Win/Loss</span></div>
      <div class="av ${a.closed.length && a.pnl>=0 ? 'pos':(a.closed.length && a.pnl<0 ? 'neg':'')}">${fmtMoney(a.closed.length ? a.pnl/a.closed.length : 0)}</div>
      <div class="asub">Per trade</div>
      <div class="abar-row"><div class="abar-seg-win" style="width:${(a.avgWin+a.avgLoss)?a.avgWin/(a.avgWin+a.avgLoss)*100:0}%"></div><div class="abar-seg-loss" style="width:${(a.avgWin+a.avgLoss)?a.avgLoss/(a.avgWin+a.avgLoss)*100:0}%"></div></div>
      <div class="abar-labels"><span class="pos">${fmtMoney(a.avgWin)}</span><span class="neg">-${fmtMoney(a.avgLoss)}</span></div>
    </div>
    <div class="astat">
      <div class="al"><span>Long vs Short</span></div>
      <div class="av ${(a.longPnl+a.shortPnl)>=0?'pos':'neg'}">${(a.longPnl+a.shortPnl)>=0?'+':''}${fmtMoney(a.longPnl+a.shortPnl)}</div>
      <div class="asub">Total PnL</div>
      <div class="abar-labels" style="margin-top:10px;">
        <span>L <span class="${a.longPnl>=0?'pos':'neg'}">${a.longPnl>=0?'+':''}${fmtMoney(a.longPnl)}</span></span>
        <span>S <span class="${a.shortPnl>=0?'pos':'neg'}">${a.shortPnl>=0?'+':''}${fmtMoney(a.shortPnl)}</span></span>
      </div>
    </div>`;

  renderScoreRadar(a);
}

function trianglePt(cx,cy,angleDeg,r){
  const rad = angleDeg*Math.PI/180;
  return [cx+r*Math.cos(rad), cy+r*Math.sin(rad)];
}
function renderScoreRadar(a){
  const winScore = a.winRate;
  const pfScore = a.profitFactor===Infinity ? 100 : Math.min((a.profitFactor/3)*100, 100);
  const wlScore = a.avgLoss>0 ? Math.min((a.avgWin/a.avgLoss/2)*100, 100) : (a.avgWin>0 ? 100 : 0);
  const overall = a.closed.length ? Math.round((winScore+pfScore+wlScore)/3) : 0;

  const cx=110, cy=104, R=72;
  const angTop=-90, angBR=30, angBL=150;
  const outer = [trianglePt(cx,cy,angTop,R), trianglePt(cx,cy,angBR,R), trianglePt(cx,cy,angBL,R)];
  const guide = [trianglePt(cx,cy,angTop,R*0.55), trianglePt(cx,cy,angBR,R*0.55), trianglePt(cx,cy,angBL,R*0.55)];
  const inner = [trianglePt(cx,cy,angTop,R*(winScore/100)), trianglePt(cx,cy,angBR,R*(pfScore/100)), trianglePt(cx,cy,angBL,R*(wlScore/100))];
  const poly = pts => pts.map(p=>p[0].toFixed(1)+','+p[1].toFixed(1)).join(' ');
  const labelTop = trianglePt(cx,cy,angTop,R+20);
  const labelBR = trianglePt(cx,cy,angBR,R+16);
  const labelBL = trianglePt(cx,cy,angBL,R+16);

  const svg = `<svg viewBox="0 0 220 200" width="220" height="200">
    <polygon points="${poly(outer)}" fill="none" stroke="var(--line)" stroke-width="1.5"></polygon>
    <polygon points="${poly(guide)}" fill="none" stroke="var(--line)" stroke-width="1" opacity="0.6"></polygon>
    <line x1="${cx}" y1="${cy}" x2="${outer[0][0].toFixed(1)}" y2="${outer[0][1].toFixed(1)}" stroke="var(--line)" stroke-width="1"></line>
    <line x1="${cx}" y1="${cy}" x2="${outer[1][0].toFixed(1)}" y2="${outer[1][1].toFixed(1)}" stroke="var(--line)" stroke-width="1"></line>
    <line x1="${cx}" y1="${cy}" x2="${outer[2][0].toFixed(1)}" y2="${outer[2][1].toFixed(1)}" stroke="var(--line)" stroke-width="1"></line>
    <polygon points="${poly(inner)}" fill="var(--brass-soft)" stroke="var(--brass)" stroke-width="2"></polygon>
    <text x="${labelTop[0].toFixed(1)}" y="${labelTop[1].toFixed(1)}" text-anchor="middle" class="node-label" font-size="11">Win %</text>
    <text x="${labelBR[0].toFixed(1)}" y="${labelBR[1].toFixed(1)}" text-anchor="start" class="node-label" font-size="11">Profit Factor</text>
    <text x="${labelBL[0].toFixed(1)}" y="${labelBL[1].toFixed(1)}" text-anchor="end" class="node-label" font-size="11">Win/Loss</text>
  </svg>`;
  document.getElementById('scoreRadarWrap').innerHTML = svg;
  document.getElementById('scoreNum').textContent = overall;
  document.getElementById('scoreFill').style.width = overall+'%';
}

function niceTicks(min,max,count){
  if(min===max){ min=0; max=Math.max(4,max); }
  const step = (max-min)/(count-1);
  const ticks=[];
  for(let i=0;i<count;i++) ticks.push(min+step*i);
  return ticks;
}
function fmtDateShort(d){ return d.toLocaleDateString(undefined,{month:'short',day:'numeric'}); }

/* Generic small line chart with a left y-axis and bottom x-axis, matching the
   analytics panel style. `points` is [{date:Date, value:Number}, ...] already
   sorted ascending. Falls back to a flat zero baseline when there's no data. */
function drawAxisLineChart(elId, points, opts){
  opts = opts || {};
  const el = document.getElementById(elId);
  if(!el) return;
  const w=460, h=200, padL=44, padR=16, padT=14, padB=26;
  let pts = points;
  if(!pts || pts.length===0){
    const today = new Date();
    const yesterday = new Date(today.getTime()-86400000);
    pts = [{date:yesterday, value:0},{date:today, value:0}];
  }
  let min = Math.min(0, ...pts.map(p=>p.value));
  let max = Math.max(opts.minMax||4, ...pts.map(p=>p.value));
  if(max===min) max = min+4;
  const ticks = niceTicks(Math.min(0,min), max, 5);
  const x = i => padL + (pts.length<=1 ? 0 : i*(w-padL-padR)/(pts.length-1));
  const y = v => (h-padB) - ((v-ticks[0])/(ticks[ticks.length-1]-ticks[0]))*(h-padB-padT);
  const linePts = pts.map((p,i)=>[x(i), y(p.value)]);
  const line = linePts.map((p,i)=>(i===0?'M':'L')+p[0].toFixed(1)+' '+p[1].toFixed(1)).join(' ');
  const zeroY = y(0);
  const finalVal = pts[pts.length-1].value;
  const color = opts.forceColor || (finalVal>=0 ? 'var(--green)' : 'var(--red)');
  const areaFill = opts.forceColor ? (opts.forceColor==='var(--red)'?'var(--red-soft)':'var(--green-soft)') : (finalVal>=0?'var(--green-soft)':'var(--red-soft)');
  const area = pts.length>1 ? line + ` L ${linePts[linePts.length-1][0].toFixed(1)} ${zeroY.toFixed(1)} L ${linePts[0][0].toFixed(1)} ${zeroY.toFixed(1)} Z` : '';

  let gridSvg = ticks.map(t=>{
    const ty = y(t);
    return `<line x1="${padL}" y1="${ty.toFixed(1)}" x2="${w-padR}" y2="${ty.toFixed(1)}" stroke="var(--line)" stroke-width="1" stroke-dasharray="3 4"></line>
      <text x="${padL-8}" y="${(ty+3).toFixed(1)}" text-anchor="end" class="node-sub" font-size="10">${t.toFixed(2)}</text>`;
  }).join('');

  const labelCount = Math.min(pts.length, opts.xLabels || 2);
  let xLabelsSvg = '';
  if(pts.length>1){
    for(let i=0;i<labelCount;i++){
      const idx = Math.round(i*(pts.length-1)/(labelCount-1));
      xLabelsSvg += `<text x="${x(idx).toFixed(1)}" y="${h-8}" text-anchor="${idx===0?'start':(idx===pts.length-1?'end':'middle')}" class="node-sub" font-size="10">${fmtDateShort(pts[idx].date)}</text>`;
    }
  }

  el.innerHTML = `<svg viewBox="0 0 ${w} ${h}" width="100%" style="height:${h}px; min-width:320px;">
    ${gridSvg}
    ${area?`<path d="${area}" fill="${areaFill}" stroke="none"></path>`:''}
    <path d="${line}" fill="none" stroke="${color}" stroke-width="2"></path>
    ${xLabelsSvg}
  </svg>`;
  return {min:ticks[0], max:ticks[ticks.length-1], current: finalVal};
}

function dailyCumulativeSeries(){
  const closed = closedTradesAll().filter(t=>t.closedAt).sort((a,b)=>a.closedAt-b.closedAt);
  if(closed.length===0) return [];
  const byDay = {};
  closed.forEach(t=>{
    const d = new Date(t.closedAt); d.setHours(0,0,0,0);
    const key = d.getTime();
    byDay[key] = (byDay[key]||0) + t.pnl;
  });
  const dayKeys = Object.keys(byDay).map(Number).sort((a,b)=>a-b);
  let cum = 0;
  return dayKeys.map(k=>{ cum += byDay[k]; return {date:new Date(k), value:Math.round(cum*100)/100}; });
}

function renderDailyCumulativePnl(){
  drawAxisLineChart('dailyCumWrap', dailyCumulativeSeries(), {xLabels:2});
}

function renderDrawdown(){
  const series = dailyCumulativeSeries();
  let dd = [];
  if(series.length){
    let peak = -Infinity;
    dd = series.map(p=>{
      peak = Math.max(peak, p.value);
      return {date:p.date, value: Math.round((p.value-peak)*100)/100};
    });
  }
  const result = drawAxisLineChart('drawdownWrap', dd, {xLabels:2, forceColor:'var(--red)', minMax:0});
  const current = dd.length ? dd[dd.length-1].value : 0;
  const wrap = document.getElementById('drawdownWrap');
  wrap.innerHTML += `<div style="font-size:11px; color:var(--text-dimmer); margin-top:8px;">Current: <span style="color:var(--red); font-family:'IBM Plex Mono',monospace;">${fmtMoney(current)}</span></div>`;
}

function renderRecentPnl(){
  const days = 7;
  const today = new Date(); today.setHours(0,0,0,0);
  const byDay = {};
  closedTradesAll().forEach(t=>{
    if(!t.closedAt) return;
    const d = new Date(t.closedAt); d.setHours(0,0,0,0);
    const key = d.getTime();
    byDay[key] = (byDay[key]||0) + t.pnl;
  });
  const pts = [];
  for(let i=days-1;i>=0;i--){
    const d = new Date(today.getTime() - i*86400000);
    pts.push({date:d, value: Math.round((byDay[d.getTime()]||0)*100)/100});
  }
  drawAxisLineChart('recentPnlWrap', pts, {xLabels:4});
}

/* ---- calendar ---- */
let calAnchor = new Date();
function calPrev(){ calAnchor = new Date(calAnchor.getFullYear(), calAnchor.getMonth()-1, 1); renderCalendar(); }
function calNext(){ calAnchor = new Date(calAnchor.getFullYear(), calAnchor.getMonth()+1, 1); renderCalendar(); }
function dayPnlMap(){
  const map = {};
  closedTradesAll().forEach(t=>{
    if(!t.closedAt) return;
    const d = new Date(t.closedAt); d.setHours(0,0,0,0);
    const key = d.getTime();
    if(!map[key]) map[key] = {pnl:0, count:0};
    map[key].pnl += t.pnl;
    map[key].count += 1;
  });
  return map;
}
function renderCalendar(){
  const grid = document.getElementById('calGrid');
  const label = document.getElementById('calMonthLabel');
  if(!grid) return;
  const year = calAnchor.getFullYear(), month = calAnchor.getMonth();
  label.textContent = calAnchor.toLocaleDateString(undefined,{month:'long', year:'numeric'});

  const map = dayPnlMap();
  const today = new Date(); today.setHours(0,0,0,0);
  const firstOfMonth = new Date(year, month, 1);
  const startDate = new Date(firstOfMonth);
  startDate.setDate(startDate.getDate() - startDate.getDay());

  const dows = ['Sun','Mon','Tue','Wed','Thu','Fri','Sat'];
  let html = dows.map(d=>`<div class="cal-dow">${d}</div>`).join('') + `<div class="cal-dow">Weekly</div>`;

  let cursor = new Date(startDate);
  let totalWeeks = 0;
  while(true){
    let weekPnl = 0, weekTrades = 0;
    let weekHtml = '';
    for(let i=0;i<7;i++){
      const inMonth = cursor.getMonth()===month;
      const key = cursor.getTime();
      const info = map[key];
      const isToday = cursor.getTime()===today.getTime();
      if(info){ weekPnl += info.pnl; weekTrades += info.count; }
      weekHtml += `<div class="cal-day ${inMonth?'':'other'} ${isToday?'today':''}">
        <div class="dnum">${cursor.getDate()}</div>
        ${info ? `<div class="dpnl ${info.pnl>=0?'pos':'neg'}">${info.pnl>=0?'+':''}${fmtMoney(info.pnl)}</div><div class="dtrades">${info.count} trade${info.count!==1?'s':''}</div>` : ''}
      </div>`;
      cursor.setDate(cursor.getDate()+1);
    }
    weekHtml += `<div class="cal-week"><div class="wv ${weekPnl>=0?'pos':'neg'}">${weekPnl>=0?'+':''}${fmtMoney(weekPnl)}</div><div class="wt">${weekTrades} trade${weekTrades!==1?'s':''}</div></div>`;
    html += weekHtml;
    totalWeeks++;
    if(cursor.getMonth()!==month && cursor.getDay()===0) break;
    if(totalWeeks>6) break;
  }
  grid.innerHTML = html;
}

/* ============================================================
   RENDER: ACCOUNTS
   ============================================================ */
function renderAccounts(){
  const grid = document.getElementById('accountsGrid');
  const groupWrap = document.getElementById('groupFilterWrap');
  const groupSel = document.getElementById('filterGroup');
  const groups = [...new Set(accounts.map(a=>a.group).filter(Boolean))];
  if(groups.length){
    groupWrap.style.display='flex';
    const cur = groupSel.value;
    groupSel.innerHTML = '<option value="all">All groups</option>' + groups.map(g=>`<option value="${escapeHtml(g)}">${escapeHtml(g)}</option>`).join('');
    if(groups.includes(cur)) groupSel.value = cur;
  }else{
    groupWrap.style.display='none';
  }
  const activeGroup = groups.length ? groupSel.value : 'all';
  const shown = activeGroup==='all' ? accounts : accounts.filter(a=>a.group===activeGroup);

  let html = shown.map(a=>{
    const isMaster = a.role==='master';
    return `<div class="acct-card ${a.mode} ${isMaster?'master':''}" style="${a.quarantined?'opacity:0.75;':''}">
      <div class="row1">
        <div>
          <div class="name">${escapeHtml(a.name)}${a.group?` <span class="mult-tag">${escapeHtml(a.group)}</span>`:''}</div>
          <div class="broker">${escapeHtml(a.broker||'—')}${a.symbolOverride?` · trades ${escapeHtml(a.symbolOverride)}`:''}</div>
        </div>
        <div style="display:flex; flex-direction:column; gap:5px; align-items:flex-end;">
          ${isMaster ? '<span class="badge master">Leader</span>' : ''}
          <span class="badge ${a.mode}">${a.mode==='api'?'API':'Manual'}</span>
          ${a.quarantined ? '<span class="badge" style="background:var(--red-soft); color:var(--red);">Quarantined</span>' : ''}
        </div>
      </div>
      <div class="metrics">
        <div>
          <div class="m mono">${fmtMoney(a.balance)}</div>
          <div class="l">Balance</div>
        </div>
        <div>
          <div class="m mono ${acctPnl(a.id)>=0?'pos':'neg'}">${fmtMoney(acctPnl(a.id))}</div>
          <div class="l">PnL</div>
        </div>
        <div>
          <div class="m mono">x${a.multiplier}</div>
          <div class="l">Multiplier</div>
        </div>
      </div>
      ${a.dailyLossLimit>0 ? `<div style="font-size:10px; color:var(--text-dimmer); margin-bottom:8px;">Daily loss limit ${fmtMoney(a.dailyLossLimit)} · today ${fmtMoney(todayPnlForAccount(a.id))}</div>` : ''}
      <div class="foot">
        <div style="display:flex; align-items:center; gap:8px;">
          ${a.quarantined
            ? `<button class="btn btn-sm" style="border-color:var(--red); color:var(--red);" onclick="resetQuarantine('${a.id}')">Reset</button>`
            : `<div class="switch ${a.active?'on':''}" onclick="toggleActive('${a.id}')" title="Active for copying"></div><span style="font-size:11px; color:var(--text-dimmer);">${a.active?'Routing':'Paused'}</span>`
          }
        </div>
        <div style="display:flex; gap:10px;">
          <button class="icon-btn" onclick="editAccount('${a.id}')" title="Edit" style="color:var(--text-dim);">Edit</button>
          <button class="icon-btn" onclick="deleteAccount('${a.id}')" title="Remove">Remove</button>
        </div>
      </div>
    </div>`;
  }).join('');

  html += `<button class="add-tile" onclick="openAcctModal()"><span class="plus">+</span><span>Patch in an account</span></button>`;
  grid.innerHTML = html;
}
function acctPnl(id){
  return trades.filter(t=>t.accountId===id && typeof t.pnl==='number').reduce((s,t)=>s+t.pnl,0);
}
function toggleActive(id){
  const a = accounts.find(x=>x.id===id);
  a.active = !a.active;
  saveAccounts();
  renderAccounts();
  renderDashboard();
  renderFireView();
}
function deleteAccount(id){
  const a = accounts.find(x=>x.id===id);
  if(!confirm(`Remove "${a.name}"? Its trade history stays in the ledger.`)) return;
  accounts = accounts.filter(x=>x.id!==id);
  saveAccounts();
  renderAll();
  toast('Account removed');
}

/* ---- add/edit account modal ---- */
let editingId = null;
let modalMode = 'manual';
let modalRole = 'copy';
function openAcctModal(){
  editingId = null;
  modalMode='manual'; modalRole='copy';
  document.getElementById('acctModalTitle').textContent='Patch in an account';
  document.getElementById('mAcctName').value='';
  document.getElementById('mAcctBroker').value='';
  document.getElementById('mAcctApiKey').value='';
  document.getElementById('mAcctBalance').value='';
  document.getElementById('mAcctMultiplier').value='1';
  document.getElementById('mAcctGroup').value='';
  document.getElementById('mAcctLossLimit').value='';
  document.getElementById('mAcctSymbolOverride').value='';
  setMode('manual'); setRole('copy');
  document.getElementById('acctOverlay').classList.add('show');
}
function editAccount(id){
  const a = accounts.find(x=>x.id===id);
  editingId = id;
  document.getElementById('acctModalTitle').textContent='Edit account';
  document.getElementById('mAcctName').value=a.name;
  document.getElementById('mAcctBroker').value=a.broker;
  document.getElementById('mAcctApiKey').value=a.apiKey||'';
  document.getElementById('mAcctBalance').value=a.balance;
  document.getElementById('mAcctMultiplier').value=a.multiplier;
  document.getElementById('mAcctGroup').value=a.group||'';
  document.getElementById('mAcctLossLimit').value=a.dailyLossLimit||'';
  document.getElementById('mAcctSymbolOverride').value=a.symbolOverride||'';
  setMode(a.mode); setRole(a.role);
  document.getElementById('acctOverlay').classList.add('show');
}
function closeAcctModal(){ document.getElementById('acctOverlay').classList.remove('show'); }
function setMode(m){
  modalMode = m;
  document.getElementById('modeManual').classList.toggle('sel', m==='manual');
  document.getElementById('modeApi').classList.toggle('sel', m==='api');
  document.getElementById('apiKeyField').style.display = m==='api' ? 'block' : 'none';
  document.getElementById('apiHint').style.display = m==='api' ? 'block' : 'none';
}
function setRole(r){
  modalRole = r;
  document.getElementById('roleCopy').classList.toggle('sel', r==='copy');
  document.getElementById('roleMaster').classList.toggle('sel', r==='master');
}
function saveAccount(){
  const name = document.getElementById('mAcctName').value.trim();
  if(!name){ toast('Give the account a name first'); return; }
  const broker = document.getElementById('mAcctBroker').value.trim();
  const balance = parseFloat(document.getElementById('mAcctBalance').value)||0;
  const multiplier = parseFloat(document.getElementById('mAcctMultiplier').value)||1;
  const apiKey = document.getElementById('mAcctApiKey').value.trim();
  const group = document.getElementById('mAcctGroup').value.trim();
  const dailyLossLimit = parseFloat(document.getElementById('mAcctLossLimit').value)||0;
  const symbolOverride = document.getElementById('mAcctSymbolOverride').value.trim().toUpperCase();

  if(modalRole==='master'){
    accounts.forEach(a=>{ if(a.id!==editingId) a.role='copy'; });
  }

  if(editingId){
    const a = accounts.find(x=>x.id===editingId);
    Object.assign(a,{name,broker,balance,multiplier,mode:modalMode,role:modalRole,apiKey,group,dailyLossLimit,symbolOverride});
  }else{
    accounts.push({id:uid(), name, broker, mode:modalMode, role:modalRole, multiplier, active:true, balance, apiKey, group, dailyLossLimit, symbolOverride, quarantined:false});
  }
  saveAccounts();
  closeAcctModal();
  renderAll();
  toast(editingId ? 'Account updated' : 'Account patched in');
}

/* ============================================================
   RENDER: FIRE TRADE
   ============================================================ */
let fireSide = 'buy';
let fireMode = 'open';
function setSide(s){
  fireSide = s;
  document.getElementById('sideBuy').classList.toggle('sel', s==='buy');
  document.getElementById('sideSell').classList.toggle('sel', s==='sell');
  document.getElementById('sideSell').classList.toggle('side-sell', s==='sell');
}
function setFireMode(m){
  fireMode = m;
  document.getElementById('modeOpenBtn').classList.toggle('sel', m==='open');
  document.getElementById('modeResultBtn').classList.toggle('sel', m==='result');
  document.getElementById('openFields').style.display = m==='open' ? 'grid' : 'none';
  document.getElementById('resultFields').style.display = m==='result' ? 'block' : 'none';
  document.getElementById('fireSubmitBtn').textContent = m==='open' ? 'Route Trade to Channels' : 'Log Result to Channels';
  renderRoutePreview();
}
function renderFireView(){
  const sel = document.getElementById('fireMaster');
  const masters = accounts.length ? accounts : [];
  sel.innerHTML = masters.map(a=>`<option value="${a.id}" ${a.role==='master'?'selected':''}>${escapeHtml(a.name)}${a.role==='master'?' (leader)':''}</option>`).join('') || '<option disabled>No accounts yet</option>';
  sel.onchange = renderRoutePreview;
  renderRoutePreview();
}
function renderRoutePreview(){
  const wrap = document.getElementById('routePreview');
  const masterId = document.getElementById('fireMaster').value;
  const master = accounts.find(a=>a.id===masterId);
  const targets = accounts.filter(a=>a.id!==masterId);

  if(!master){
    wrap.innerHTML = `<p style="color:var(--text-dimmer); font-size:13px;">Add an account first.</p>`;
    return;
  }
  if(targets.length===0){
    wrap.innerHTML = `<p style="color:var(--text-dimmer); font-size:13px;">Only one account patched in — this trade will book to "${escapeHtml(master.name)}" alone.</p>`;
    return;
  }

  if(fireMode==='result'){
    const pnl = parseFloat(document.getElementById('fireResultPnl').value) || 0;
    wrap.innerHTML = targets.map(a=>{
      const off = !a.active || a.quarantined;
      const scaled = pnl * a.multiplier;
      const reason = a.quarantined ? 'quarantined — daily loss limit hit' : (off ? 'paused — will not receive this result' : (a.mode.toUpperCase()+' · x'+a.multiplier));
      const cls = scaled>=0 ? 'pos' : 'neg';
      return `<div class="route-item ${off?'off':''}">
        <div>
          <div class="rn">${escapeHtml(a.name)}</div>
          <div style="font-size:10px; color:var(--text-dimmer);">${reason}</div>
        </div>
        <div class="rq mono ${off?'':cls}">${pnl ? fmtMoney(scaled) : '—'}</div>
      </div>`;
    }).join('');
    return;
  }

  const qty = parseFloat(document.getElementById('fireQty').value) || 0;
  wrap.innerHTML = targets.map(a=>{
    const copyQty = (qty * a.multiplier);
    const off = !a.active || a.quarantined;
    const sym = a.symbolOverride ? a.symbolOverride : (document.getElementById('fireSymbol').value.trim().toUpperCase() || '—');
    const reason = a.quarantined ? 'quarantined — daily loss limit hit' : (off ? 'paused — will not receive this trade' : (a.mode.toUpperCase()+' · x'+a.multiplier+(a.symbolOverride?' · trades '+a.symbolOverride:'')));
    return `<div class="route-item ${off?'off':''}">
      <div>
        <div class="rn">${escapeHtml(a.name)}</div>
        <div style="font-size:10px; color:var(--text-dimmer);">${reason}</div>
      </div>
      <div class="rq mono">${qty ? copyQty.toFixed(2)+' '+sym : '—'}</div>
    </div>`;
  }).join('');
}
document.addEventListener('input', (e)=>{
  if(e.target.id==='fireQty' || e.target.id==='fireSymbol' || e.target.id==='fireResultPnl') renderRoutePreview();
});

function nextTicket(){
  return 'TCK-' + String(trades.length+1).padStart(4,'0');
}

function fireTrade(){
  if(fireMode==='result'){ fireResult(); return; }
  const masterId = document.getElementById('fireMaster').value;
  const master = accounts.find(a=>a.id===masterId);
  if(!master){ toast('Add an account before firing a trade'); return; }
  const symbol = document.getElementById('fireSymbol').value.trim().toUpperCase();
  const qty = parseFloat(document.getElementById('fireQty').value);
  const price = parseFloat(document.getElementById('firePrice').value);
  const note = document.getElementById('fireNote').value.trim();

  if(!symbol){ toast('Enter a symbol'); return; }
  if(!qty || qty<=0){ toast('Enter a quantity'); return; }
  if(!price || price<=0){ toast('Enter an entry price'); return; }

  const openedAt = Date.now();
  const groupId = uid();
  const newTrades = [];

  newTrades.push(mkTrade(master.id, symbol, fireSide, qty, price, note, groupId, openedAt, true));

  accounts.filter(a=>a.id!==master.id && a.active && !a.quarantined).forEach(a=>{
    const copyQty = Math.round(qty * a.multiplier * 100)/100;
    const copySymbol = a.symbolOverride ? a.symbolOverride : symbol;
    if(copyQty>0){
      newTrades.push(mkTrade(a.id, copySymbol, fireSide, copyQty, price, note, groupId, openedAt, false));
    }
  });

  trades = [...newTrades, ...trades];
  saveTrades();

  pulseSignalPath();
  toast(`Routed ${symbol} to ${newTrades.length} account${newTrades.length!==1?'s':''}`);

  document.getElementById('fireSymbol').value='';
  document.getElementById('fireQty').value='';
  document.getElementById('firePrice').value='';
  document.getElementById('fireNote').value='';
  renderRoutePreview();
  renderDashboard();
  renderLedger();
}

/* Manually log a trade result (profit or loss) on the leader account and
   mirror the same result — scaled by each follower's multiplier — straight
   across every active, non-quarantined follower. Trades are created already
   closed, balances update immediately, and daily-loss quarantine still applies. */
function fireResult(){
  const masterId = document.getElementById('fireMaster').value;
  const master = accounts.find(a=>a.id===masterId);
  if(!master){ toast('Add an account before logging a result'); return; }
  const symbol = document.getElementById('fireSymbol').value.trim().toUpperCase() || 'MANUAL';
  const pnl = parseFloat(document.getElementById('fireResultPnl').value);
  const note = document.getElementById('fireNote').value.trim();

  if(isNaN(pnl) || pnl===0){ toast('Enter a profit or loss amount'); return; }

  const now = Date.now();
  const groupId = uid();
  const newTrades = [];
  const touchedAccountIds = [];

  function logFor(acct, resultPnl){
    const rounded = Math.round(resultPnl*100)/100;
    const t = {
      id:uid(), ticket:nextTicket(), groupId, accountId:acct.id, symbol,
      side:fireSide, qty:null, entryPrice:null, exitPrice:null,
      pnl:rounded, status:'closed', note, openedAt:now, closedAt:now,
      isMaster: acct.id===master.id, manual:true
    };
    newTrades.push(t);
    acct.balance = Math.round((Number(acct.balance)+rounded)*100)/100;
    touchedAccountIds.push(acct.id);
  }

  logFor(master, pnl);
  accounts.filter(a=>a.id!==master.id && a.active && !a.quarantined).forEach(a=>{
    logFor(a, pnl * a.multiplier);
  });

  trades = [...newTrades, ...trades];
  touchedAccountIds.forEach(checkQuarantine);
  saveTrades(); saveAccounts();

  pulseSignalPath();
  toast(`Logged ${fmtMoney(pnl)} result across ${newTrades.length} account${newTrades.length!==1?'s':''}`);

  document.getElementById('fireResultPnl').value='';
  document.getElementById('fireNote').value='';
  renderRoutePreview();
  renderDashboard();
  renderAccounts();
  renderLedger();
}

function mkTrade(accountId,symbol,side,qty,entryPrice,note,groupId,openedAt,isMaster){
  return {
    id:uid(), ticket:nextTicket(), groupId, accountId, symbol, side, qty,
    entryPrice, exitPrice:null, pnl:null, status:'open', note, openedAt, closedAt:null, isMaster
  };
}

/* ============================================================
   RENDER: LEDGER
   ============================================================ */
function renderLedger(){
  const accSel = document.getElementById('filterAccount');
  accSel.innerHTML = '<option value="all">All accounts</option>' +
    accounts.map(a=>`<option value="${a.id}">${escapeHtml(a.name)}</option>`).join('');

  const list = filteredTrades();
  const body = document.getElementById('ledgerBody');
  if(list.length===0){
    body.innerHTML = `<tr><td colspan="10" style="padding:30px; text-align:center; color:var(--text-dimmer);">No trades match yet. Fire one from the Fire Trade tab.</td></tr>`;
    return;
  }
  body.innerHTML = list.map(t=>{
    const acct = accounts.find(a=>a.id===t.accountId);
    const acctName = acct ? acct.name : '(removed)';
    return `<tr>
      <td class="mono ticket">${t.ticket}</td>
      <td>${escapeHtml(acctName)}${t.isMaster?' <span class="mono" style="font-size:9px;color:var(--brass)">LDR</span>':''}${t.manual?' <span class="mono" style="font-size:9px;color:var(--text-dimmer)">MANUAL</span>':''}</td>
      <td class="mono">${escapeHtml(t.symbol)}</td>
      <td><span class="side-tag ${t.side}">${t.side}</span></td>
      <td class="mono">${t.qty==null ? '—' : t.qty}</td>
      <td class="mono">${t.entryPrice==null ? '—' : t.entryPrice}</td>
      <td class="mono">${t.status==='open' ? `<input class="pnl-input" type="number" step="0.00001" placeholder="exit" onchange="closeTrade('${t.id}', this.value)">` : (t.exitPrice==null ? '—' : t.exitPrice)}</td>
      <td class="mono ${t.pnl>0?'pos':(t.pnl<0?'neg':'')}">${
        t.status==='open'
        ? `<input class="pnl-input" type="number" step="0.01" placeholder="manual pnl" onchange="setManualPnl('${t.id}', this.value)">`
        : fmtMoney(t.pnl)
      }</td>
      <td><span class="status-tag ${t.status}">${t.status}</span></td>
      <td class="row-actions">
        ${t.status==='open' ? `<button class="icon-btn" style="color:var(--text-dim);" onclick="quickClose('${t.id}')">Close</button>` : ''}
        <button class="icon-btn" onclick="deleteTrade('${t.id}')">Del</button>
      </td>
    </tr>`;
  }).join('');
}
function filteredTrades(){
  const accF = document.getElementById('filterAccount').value;
  const stF = document.getElementById('filterStatus').value;
  return trades.filter(t=>
    (accF==='all' || t.accountId===accF) &&
    (stF==='all' || t.status===stF)
  );
}
document.addEventListener('change', (e)=>{
  if(e.target.id==='filterAccount' || e.target.id==='filterStatus') renderLedger();
});

function computePnl(t, exitPrice){
  const dir = t.side==='buy' ? 1 : -1;
  return (exitPrice - t.entryPrice) * dir * t.qty;
}
function closeTrade(id, exitVal){
  const exitPrice = parseFloat(exitVal);
  if(!exitPrice || exitPrice<=0){ return; }
  const t = trades.find(x=>x.id===id);
  t.exitPrice = exitPrice;
  t.pnl = Math.round(computePnl(t, exitPrice)*100)/100;
  t.status='closed';
  t.closedAt = Date.now();
  const acct = accounts.find(a=>a.id===t.accountId);
  if(acct) acct.balance = Math.round((Number(acct.balance)+t.pnl)*100)/100;
  checkQuarantine(t.accountId);
  saveTrades(); saveAccounts();
  renderLedger(); renderDashboard(); renderAccounts();
  toast(`${t.ticket} closed · ${fmtMoney(t.pnl)}`);
}
function setManualPnl(id, val){
  const pnl = parseFloat(val);
  if(isNaN(pnl)) return;
  const t = trades.find(x=>x.id===id);
  t.pnl = Math.round(pnl*100)/100;
  t.status='closed';
  t.closedAt = Date.now();
  t.exitPrice = t.exitPrice || t.entryPrice;
  const acct = accounts.find(a=>a.id===t.accountId);
  if(acct) acct.balance = Math.round((Number(acct.balance)+t.pnl)*100)/100;
  checkQuarantine(t.accountId);
  saveTrades(); saveAccounts();
  renderLedger(); renderDashboard(); renderAccounts();
  toast(`${t.ticket} logged manually · ${fmtMoney(t.pnl)}`);
}
function quickClose(id){
  const t = trades.find(x=>x.id===id);
  const val = prompt(`Exit price for ${t.ticket} (${t.symbol})`, t.entryPrice);
  if(val===null) return;
  closeTrade(id, val);
}
function deleteTrade(id){
  const t = trades.find(x=>x.id===id);
  if(!confirm(`Delete ${t.ticket}? This does not reverse any balance change already applied.`)) return;
  trades = trades.filter(x=>x.id!==id);
  saveTrades();
  renderLedger(); renderDashboard();
}

function flattenAll(){
  const open = trades.filter(t=>t.status==='open');
  if(open.length===0){ toast('No open positions to flatten'); return; }
  if(!confirm(`Flatten ${open.length} open position${open.length!==1?'s':''} across every account right now? Each closes at its entry price (scratch) since there's no live feed here.`)) return;
  open.forEach(t=>{
    t.exitPrice = t.entryPrice;
    t.pnl = 0;
    t.status = 'closed';
    t.closedAt = Date.now();
  });
  saveTrades();
  renderLedger(); renderDashboard(); renderAccounts();
  toast(`Flattened ${open.length} position${open.length!==1?'s':''}`);
}

/* ============================================================
   RENDER: RISK MANAGEMENT
   ============================================================ */
function renderRisk(){
  const body = document.getElementById('riskBody');
  if(accounts.length===0){
    body.innerHTML = `<tr><td colspan="6" style="padding:30px; text-align:center; color:var(--text-dimmer);">No accounts yet.</td></tr>`;
    return;
  }
  body.innerHTML = accounts.map(a=>{
    const today = todayPnlForAccount(a.id);
    const hasLimit = a.dailyLossLimit>0;
    return `<tr>
      <td>${escapeHtml(a.name)}</td>
      <td>${a.group?escapeHtml(a.group):'<span style="color:var(--text-dimmer)">—</span>'}</td>
      <td class="mono">${hasLimit?fmtMoney(a.dailyLossLimit):'<span style="color:var(--text-dimmer)">No limit</span>'}</td>
      <td class="mono ${today>0?'pos':(today<0?'neg':'')}">${fmtMoney(today)}</td>
      <td>${a.quarantined
        ? '<span class="status-tag" style="background:var(--red-soft); color:var(--red);">Quarantined</span>'
        : (a.active ? '<span class="status-tag closed" style="background:var(--green-soft); color:var(--green);">Active</span>' : '<span class="status-tag closed">Paused</span>')}</td>
      <td>${a.quarantined ? `<button class="btn btn-sm" style="border-color:var(--red); color:var(--red);" onclick="resetQuarantine('${a.id}')">Reset</button>` : ''}</td>
    </tr>`;
  }).join('');
}

/* ============================================================
   SHARE PNL CARD
   ============================================================ */
let shareMasked = true;
function setShareMask(v){
  shareMasked = v;
  document.getElementById('maskOn').classList.toggle('sel', v);
  document.getElementById('maskOff').classList.toggle('sel', !v);
  renderShareCard();
}
function dayPnlForAccount(id){
  return trades.filter(t=>t.accountId===id && t.status==='closed' && isToday(t.closedAt))
    .reduce((s,t)=>s+(typeof t.pnl==='number'?t.pnl:0),0);
}
function renderShareCard(){
  const tagEl = document.getElementById('shareTag');
  document.getElementById('scTag').textContent = (tagEl.value||'COPY TRADING').toUpperCase();
  document.getElementById('scDate').textContent = new Date().toLocaleString(undefined,{month:'long', day:'numeric', year:'numeric', hour:'numeric', minute:'2-digit'});
  document.getElementById('scGenerated').textContent = 'Generated ' + new Date().toLocaleDateString();

  document.getElementById('scAccounts').textContent = accounts.length;
  document.getElementById('scBalance').textContent = shareMasked ? '****' : fmtMoney(totalEquity());
  const profit = totalPnl();
  const profitEl = document.getElementById('scProfit');
  profitEl.textContent = fmtMoney(profit);
  profitEl.style.color = profit>=0 ? '#4ADE80' : '#F87171';

  const ranked = accounts.map(a=>({a, day:dayPnlForAccount(a.id)})).sort((x,y)=>y.day-x.day);
  const shown = ranked.slice(0,8);
  const rest = ranked.length - shown.length;

  document.getElementById('scRows').innerHTML = shown.map(r=>{
    const name = shareMasked ? '****' : truncate(r.a.name,16);
    const bal = shareMasked ? '****' : fmtMoney(r.a.balance);
    const dayColor = r.day>=0 ? '#4ADE80' : '#F87171';
    return `<div class="sc-row"><div class="c1">${escapeHtml(name)}</div><div class="c2">${escapeHtml(bal)}</div><div class="c3" style="color:${dayColor}">${fmtMoney(r.day)}</div></div>`;
  }).join('') || `<div class="sc-row"><div class="c1" style="color:rgba(255,255,255,0.5);">No accounts patched in yet</div></div>`;

  const moreEl = document.getElementById('scMore');
  if(rest>0){ moreEl.style.display='block'; moreEl.textContent = `+${rest} more account${rest!==1?'s':''}`; }
  else{ moreEl.style.display='none'; }
}
async function renderCardToCanvas(){
  const el = document.getElementById('shareCardEl');
  return await html2canvas(el, {backgroundColor:null, scale:2});
}
async function downloadShareCard(){
  try{
    const canvas = await renderCardToCanvas();
    const link = document.createElement('a');
    link.download = 'patchboard-pnl-card.png';
    link.href = canvas.toDataURL('image/png');
    link.click();
    toast('Card downloaded');
  }catch(e){
    console.error(e);
    toast('Could not render the card — try again');
  }
}
async function copyShareCard(){
  try{
    const canvas = await renderCardToCanvas();
    canvas.toBlob(async blob=>{
      try{
        await navigator.clipboard.write([new ClipboardItem({'image/png': blob})]);
        toast('Card copied — paste it anywhere');
      }catch(e){
        console.error(e);
        toast('Clipboard not available here — use Download instead');
      }
    });
  }catch(e){
    console.error(e);
    toast('Could not render the card — try again');
  }
}

/* ============================================================
   INIT
   ============================================================ */
function renderAll(){
  renderDashboard();
  renderAccounts();
  renderFireView();
  renderLedger();
}
// Auth is driven by the Firebase module script in <head> (see
// window.__patchboardOnAuth above) — nothing to kick off here.
