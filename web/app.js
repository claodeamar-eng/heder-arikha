'use strict';
/* חדר עריכה – the page. Plain JS, no build step. */

const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const h = (html) => { const t = document.createElement('template'); t.innerHTML = html.trim(); return t.content.firstElementChild; };
const fmt = (t) => { t = Math.max(0, +t || 0); return Math.floor(t / 60) + ':' + String(Math.floor(t % 60)).padStart(2, '0'); };
const when = (ms) => {
  const d = new Date(ms), n = new Date();
  const hm = d.getHours() + ':' + String(d.getMinutes()).padStart(2, '0');
  if (d.toDateString() === n.toDateString()) return 'היום ' + hm;
  const y = new Date(n); y.setDate(n.getDate() - 1);
  if (d.toDateString() === y.toDateString()) return 'אתמול ' + hm;
  return d.getDate() + '.' + (d.getMonth() + 1) + ' ' + hm;
};
const GAIN = { keep: 1, lower: 0.25, mute: 0 };
const MODE_HE = { keep: 'נשאר', lower: 'מונמך', mute: 'מושתק' };

const I = {
  back: '<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M9 6l6 6-6 6"/></svg>',
  gear: '<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z"/></svg>',
  down: '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"><path d="M6 9l6 6 6-6"/></svg>',
  play: '<svg width="22" height="22" viewBox="0 0 24 24" fill="currentColor"><path d="M8 5v14l11-7z"/></svg>',
  pause: '<svg width="20" height="20" viewBox="0 0 24 24" fill="currentColor"><path d="M7 5h4v14H7zM13 5h4v14h-4z"/></svg>',
  big: '<svg width="26" height="26" viewBox="0 0 24 24" fill="#F6EADC"><path d="M8 5v14l11-7z"/></svg>',
  fb: '<svg width="20" height="20" viewBox="0 0 24 24" fill="currentColor"><path d="M6 5h2v14H6zM20 5v14l-10-7z"/></svg>',
  ff: '<svg width="20" height="20" viewBox="0 0 24 24" fill="currentColor"><path d="M16 5h2v14h-2zM4 5v14l10-7z"/></svg>',
  plus: '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"><path d="M12 5v14M5 12h14"/></svg>',
  pen: '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 20h4L19 9l-4-4L4 16z"/></svg>',
  whole: '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><rect x="6" y="3" width="12" height="18" rx="2"/><path d="M9 8h6M9 12h6M9 16h4"/></svg>',
  trash: '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 7h16M10 11v6M14 11v6M6 7l1 13h10l1-13M9 7V4h6v3"/></svg>',
  mic: '<svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5 11a7 7 0 0 0 14 0M12 18v3"/></svg>',
  stop: '<svg width="24" height="24" viewBox="0 0 24 24" fill="currentColor"><rect x="6" y="6" width="12" height="12" rx="2"/></svg>',
  clip: '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M21 11l-8.5 8.5a5 5 0 0 1-7-7L14 4a3.5 3.5 0 0 1 5 5l-8.5 8.5a2 2 0 0 1-3-3L15 7"/></svg>',
  text: '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><path d="M5 6h14M12 6v13M9 19h6"/></svg>',
  search: '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><circle cx="11" cy="11" r="7"/><path d="M20 20l-4-4"/></svg>',
  dl: '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 4v11M7 10l5 5 5-5M5 20h14"/></svg>',
  share: '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 15V4M8 8l4-4 4 4M5 13v6h14v-6"/></svg>',
  expand: '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5"/></svg>',
  shrink: '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M9 4v5H4M15 4v5h5M9 20v-5H4M15 20v-5h5"/></svg>',
  folder: '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"><path d="M3 7h6l2 2h10v10H3z"/></svg>',
};

/* ---------- server ---------- */
async function api(path, { method = 'GET', body, raw, type } = {}) {
  const opts = { method, headers: {} };
  if (method !== 'GET') opts.headers['X-Heder'] = '1';
  if (raw) { opts.body = raw; opts.headers['Content-Type'] = type || 'application/octet-stream'; }
  else if (body !== undefined) { opts.body = JSON.stringify(body); opts.headers['Content-Type'] = 'application/json'; }
  let r;
  try { r = await fetch('/api' + path, opts); } catch { const e = new Error('החדר לא עונה. אולי הוא נסגר: תגיד לקלוד "פתח את חדר עריכה".'); e.offline = true; throw e; }
  const data = await r.json().catch(() => ({}));
  if (!r.ok) { const e = new Error(data.error && data.error !== 'stale' ? data.error : 'משהו לא עבד'); e.status = r.status; e.data = data; throw e; }
  return data;
}

/* ---------- toast + dialogs ---------- */
let toastT = null;
function toast(msg, ms = 2800) {
  const el = $('#toast'); el.textContent = msg; el.hidden = false;
  clearTimeout(toastT); toastT = setTimeout(() => { el.hidden = true; }, ms);
}
function confirmBox({ title, text, yes, no = 'חזרה' }) {
  return new Promise((resolve) => {
    const scrim = h('<div class="scrim"></div>');
    const box = h(`<div class="sheet modal gut" role="dialog" aria-modal="true"><h2>${esc(title)}</h2>${text ? `<p class="hint">${esc(text)}</p>` : ''}<div class="acts"><button class="primary" data-a="y">${esc(yes)}</button><button class="secondary" data-a="n">${esc(no)}</button></div></div>`);
    const done = (v) => { scrim.remove(); box.remove(); resolve(v); };
    scrim.onclick = () => done(false);
    box.querySelector('[data-a=y]').onclick = () => done(true);
    box.querySelector('[data-a=n]').onclick = () => done(false);
    document.body.append(scrim, box);
    box.querySelector('[data-a=y]').focus();
  });
}

/* ---------- caption look (shared by the room and the settings preview) ---------- */
const BUILTIN = { 400: 'Assistant_400Regular.ttf', 600: 'Assistant_600SemiBold.ttf', 700: 'Assistant_700Bold.ttf', 800: 'Assistant_800ExtraBold.ttf' };
let capFontKey = '';
async function ensureCapFont(settings) {
  const f = settings?.fonts?.captions || {};
  const w = +f.weight >= 800 ? 800 : +f.weight >= 700 ? 700 : +f.weight >= 600 ? 600 : 400;
  const url = f.file ? '/media/assets/fonts/' + encodeURIComponent(f.file) : '/fonts/' + BUILTIN[w];
  if (url === capFontKey) return;
  capFontKey = url;
  for (const face of [...document.fonts]) if (face.family === 'CapFont' || face.family === '"CapFont"') document.fonts.delete(face);
  try { const face = new FontFace('CapFont', `url("${url}")`); await face.load(); document.fonts.add(face); } catch { capFontKey = ''; }
}
function lum(hex) {
  const x = (hex || '#ffffff').replace('#', '');
  const c = [0, 2, 4].map((i) => parseInt(x.slice(i, i + 2), 16) / 255).map((v) => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4));
  return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2];
}
const textOn = (bg) => (lum(bg) > 0.4 ? '#0F0D1A' : '#FFFFFF');
// The text wraps inside a band around x that stays in the frame (the same rule as the export, captions.mjs capHalf).
const capHalf = (x) => Math.max(0.1, Math.min(0.42, x - 0.03, 0.97 - x));
// at = where the user dragged the captions on this video: { x, y } = their center, s = size. Without it: the place from the settings.
function styleCap(el, settings, at) {
  const st = settings.captions || {};
  const preset = st.preset || 'clean';
  el.className = 'cap ' + preset;
  const size = ({ s: 3.6, m: 4.4, l: 5.4 })[st.size || 'm'] * (preset === 'center' ? 1.35 : 1) * (at ? +at.s || 1 : 1);
  el.style.fontSize = size + 'cqh';
  el.style.fontFamily = 'CapFont, Assistant, sans-serif';
  el.style.fontWeight = 'normal';
  if (at) {
    const half = capHalf(at.x);
    Object.assign(el.style, { left: (at.x - half) * 100 + '%', right: 'auto', width: half * 200 + '%', top: at.y * 100 + '%', bottom: '', transform: 'translateY(-50%)' });
    return;
  }
  Object.assign(el.style, { left: '', right: '', width: '' });
  const pos = preset === 'center' ? 'middle' : (st.position || 'bottom');
  el.style.top = pos === 'top' ? '14cqh' : pos === 'middle' ? '50%' : '';
  el.style.bottom = pos === 'bottom' ? '22cqh' : '';
  el.style.transform = pos === 'middle' ? 'translateY(-50%)' : '';
}
function wordTimes(c) {
  const ws = c.x.split(/\s+/).filter(Boolean);
  if (c.words && c.words.length === ws.length) return c.words.map((w, i) => ({ s: w.s, e: w.e, w: ws[i] }));
  const d = (c.e - c.s) / Math.max(1, ws.length);
  return ws.map((w, i) => ({ s: c.s + i * d, e: c.s + (i + 1) * d, w }));
}
function capInner(c, t, settings) {
  if (!c) return '';
  const preset = settings.captions?.preset || 'clean';
  const accent = settings.captions?.accent || settings.colors?.[0] || '#FD902A';
  if (preset === 'box') return `<span class="bx" style="background:${esc(accent)};color:${textOn(accent)}">${esc(c.x)}</span>`;
  if (preset === 'word') {
    const ws = wordTimes(c); let cur = ws.findIndex((w, i) => t >= w.s && (i === ws.length - 1 || t < ws[i + 1].s)); if (cur < 0) cur = 0;
    return ws.map((w, i) => `<span class="w" style="${i === cur ? 'color:' + esc(accent) : ''}">${esc(w.w)}</span>`).join(' ');
  }
  return esc(c.x);
}

/* ---------- state + routing ---------- */
const S = { settings: null, projects: [], view: null };
let cleanup = () => {};

async function loadState() {
  const st = await api('/state');
  S.settings = st.settings; S.projects = st.projects;
  await ensureCapFont(S.settings);
}

async function route() {
  cleanup(); cleanup = () => {};
  const hash = location.hash.replace(/^#\/?/, '');
  const [path, query] = hash.split('?');
  const parts = path.split('/').filter(Boolean);
  try { await loadState(); } catch (e) { return offline(e); }
  const skipped = (() => { try { return sessionStorage.getItem('heder-skip') === '1'; } catch { return false; } })();
  if (!S.settings.setupDone && !skipped && parts[0] !== 'welcome' && parts[0] !== 'settings') {
    location.replace('#/welcome?next=' + encodeURIComponent('#/' + path)); return;
  }
  if (parts[0] === 'p' && parts[1] && parts[2] === 'ready') return renderReady(parts[1]);
  if (parts[0] === 'p' && parts[1]) return renderRoom(parts[1], new URLSearchParams(query || ''));
  if (parts[0] === 'settings') return renderSettings(false);
  if (parts[0] === 'welcome') return renderSettings(true, new URLSearchParams(query || '').get('next') || '#/');
  return renderList();
}
function offline(e) {
  $('#root').innerHTML = `<div class="empty gut" style="height:100%;align-content:center"><b>החדר סגור כרגע</b><span>${esc(e.message)}</span></div>`;
}
window.addEventListener('hashchange', route);

/* =====================================================================
   LIST
   ===================================================================== */
function renderList() {
  let tab = (() => { try { return sessionStorage.getItem('heder-tab') || 'waiting'; } catch { return 'waiting'; } })();
  let q = '';
  const root = $('#root');
  root.innerHTML = `
  <div class="list-page gut">
    <div class="list-top"><h1>חדר עריכה</h1><button class="ib" id="toSettings" aria-label="הגדרות">${I.gear}</button></div>
    <label class="newvid" for="newIn">${I.plus}<span><b>סרטון חדש</b><small>מעלים מהגלריה, כותבים מה לעשות, וקלוד עורך</small></span><input type="file" id="newIn" accept="video/*" hidden></label>
    <div class="search">${I.search}<input class="field" id="q" placeholder="חיפוש לפי שם" aria-label="חיפוש לפי שם"></div>
    <div class="seg" role="tablist" id="ltabs"></div>
    <div id="cards"></div>
  </div>`;
  $('#toSettings').onclick = () => { location.hash = '#/settings'; };
  $('#q').oninput = (e) => { q = e.target.value.trim(); draw(); };
  $('#newIn').onchange = (e) => { const f = e.target.files[0]; e.target.value = ''; if (f) newVideo(f); };
  function draw() {
    const groups = { waiting: [], sent: [], ready: [] };
    for (const p of S.projects) (groups[p.status] || groups.waiting).push(p);
    const names = { waiting: 'מחכים לך', sent: 'אצל קלוד', ready: 'מוכנים' };
    $('#ltabs').innerHTML = Object.keys(names).map((k) => `<button role="tab" data-t="${k}" aria-selected="${k === tab}">${names[k]}${groups[k].length ? ` <span class="badge">${groups[k].length}</span>` : ''}</button>`).join('');
    $$('#ltabs button').forEach((b) => { b.onclick = () => { tab = b.dataset.t; try { sessionStorage.setItem('heder-tab', tab); } catch {} draw(); }; });
    const list = groups[tab].filter((p) => !q || p.title.includes(q));
    const empty = {
      waiting: ['אין סרטונים שמחכים לך', 'כשקלוד מסיים לערוך סרטון, הוא מופיע כאן לבד. אפשר גם להעלות סרטון משלך ב"סרטון חדש".'],
      sent: ['קלוד לא עובד עכשיו על אף סרטון', 'סרטונים ששלחת לתיקון יופיעו כאן עד שהגרסה החדשה מגיעה.'],
      ready: ['עוד אין סרטונים מוכנים', 'סרטון שלחצת עליו "הסרטון מוכן" נשמר כאן ובתיקייה "מוכנים".'],
    }[tab];
    $('#cards').innerHTML = list.length ? `<div class="cards">${list.map((p) => `
      <button class="card" data-id="${p.id}">
        ${p.thumb ? `<img class="th" src="/media/p/${p.id}/${esc(p.thumb)}" alt="">` : '<div class="th"></div>'}
        <b>${esc(p.title)}</b>
        <span class="meta">גרסה ${p.current} · ${when(p.updatedAt)}</span>
        <span class="pill ${p.status}">${p.status === 'waiting' ? (p.open ? p.open + ' תיקונים פתוחים' : 'מחכה לך') : p.status === 'sent' ? 'קלוד מתקן' : 'מוכן'}</span>
      </button>`).join('')}</div>` : `<div class="empty"><b>${q ? 'לא נמצא סרטון בשם הזה' : empty[0]}</b><span>${q ? '' : empty[1]}</span></div>`;
    $$('#cards .card').forEach((c) => { c.onclick = () => { location.hash = '#/p/' + c.dataset.id; }; });
  }
  draw();
  const t = setInterval(async () => {
    if (document.hidden) return;
    try { const st = await api('/state'); if (JSON.stringify(st.projects) !== JSON.stringify(S.projects)) { S.projects = st.projects; draw(); } } catch {}
  }, 3000);
  cleanup = () => clearInterval(t);
}

/* A new video from the gallery: upload it, then open it in the room with "what to do" ready to fill. */
function uploadVideo(file, onProgress) {
  return new Promise((resolve, reject) => {
    const x = new XMLHttpRequest();
    x.open('POST', '/api/upload?name=' + encodeURIComponent(file.name || 'video.mp4'));
    x.setRequestHeader('X-Heder', '1');
    x.setRequestHeader('Content-Type', file.type || 'application/octet-stream');
    x.upload.onprogress = (e) => { if (e.lengthComputable) onProgress(e.loaded / e.total); };
    x.onload = () => { let d = {}; try { d = JSON.parse(x.responseText); } catch {} x.status < 300 ? resolve(d) : reject(new Error(d.error || 'ההעלאה לא הצליחה')); };
    x.onerror = () => reject(new Error('ההעלאה לא הצליחה. בדוק שהחדר פתוח ונסה שוב.'));
    x.send(file);
  });
}
async function newVideo(file) {
  const scrim = h('<div class="scrim"></div>');
  const box = h(`<div class="sheet modal gut" role="dialog" aria-modal="true" aria-label="מעלה סרטון"><h2>מעלה את הסרטון</h2><p class="hint">${esc(file.name || '')}</p><div class="bar"><i id="upbar"></i></div><p class="hint" id="upst">0%</p></div>`);
  document.body.append(scrim, box);
  try {
    const p = await uploadVideo(file, (r) => { $('#upbar').style.width = Math.round(r * 100) + '%'; $('#upst').textContent = r < 1 ? Math.round(r * 100) + '%' : 'מכין את הסרטון בחדר…'; });
    scrim.remove(); box.remove();
    location.hash = `#/p/${p.id}?brief=1`;
  } catch (e) { scrim.remove(); box.remove(); toast(e.message, 4500); }
}

/* =====================================================================
   ROOM
   ===================================================================== */
const R = {};
function curVer() { return R.p.versions.find((v) => v.n === (R.viewVer || R.p.current)); }
const openFixes = () => R.p.fixes.filter((f) => f.status === 'open');
const openCount = () => openFixes().length + ((R.p.free || '').trim() ? 1 : 0);
const locked = () => R.p.status === 'sent';

const isFresh = () => R.p.origin === 'upload' && R.p.current === 1;
async function renderRoom(id, query) {
  let p;
  try { p = await api('/p/' + id); } catch (e) { $('#root').innerHTML = `<div class="empty gut"><b>הסרטון לא נמצא</b><a class="link" href="#/">לכל הסרטונים</a></div>`; return; }
  Object.assign(R, { p, tab: 'claude', rate: 1, viewVer: null, marking: null, rec: null, audio: {}, typing: false, glSug: null, playUntil: null, queue: null, sel: null, drag: null, zoomDraft: null, guides: null, full: false, calmT: null });
  const root = $('#root');
  root.innerHTML = `
  <div class="room">
    <header class="top gut">
      <button class="ib" id="back" aria-label="לכל הסרטונים">${I.back}</button>
      <div class="ttl"><b id="title"></b><button class="ver" id="ver" aria-label="החלפת גרסה"></button></div>
      <button class="ib" id="toSettings" aria-label="הגדרות">${I.gear}</button>
    </header>
    <div class="verbanner gut" id="verbanner" hidden></div>
    <section class="stagecol">
      <div class="stage"><div class="vw" id="vw">
        <video id="v" playsinline preload="auto"></video>
        <div id="els"></div>
        <div id="rings"></div>
        <div class="cap" id="cap"></div>
        <button class="bigplay" id="tapv" aria-label="נגן או עצור"><span id="bigicon"></span></button>
        <div class="selbox" id="sel" hidden><i class="selh" title="גרור כדי להגדיל או להקטין"></i></div>
        <i class="guide gv" id="gv" hidden></i><i class="guide gh" id="gh" hidden></i>
        <div class="selbar" id="selbar" hidden></div>
        <div class="ztag" id="ztag" hidden></div>
        <div class="markhint coach" id="coach" hidden></div>
        <div class="markhint" id="markhint" hidden>לחץ על המקום בתמונה כדי להראות לקלוד (לא חובה)</div>
        <div class="count" id="count" hidden></div>
        <div class="recb" id="recbadge" hidden><i></i>מקליט</div>
      </div></div>
      <div class="dock">
      <div class="ctrl gut">
        <div class="tc ltr" id="tc"></div>
        <div class="pb">
          <button class="ib" id="fb" aria-label="פריים אחורה">${I.fb}</button>
          <button class="ib main" id="pp" aria-label="נגן"></button>
          <button class="ib" id="ff" aria-label="פריים קדימה">${I.ff}</button>
        </div>
        <div class="spd"><button id="spd" class="ltr" aria-label="מהירות">1×</button><button class="fsb" id="full" aria-label="מסך מלא" title="מסך מלא">${I.expand}</button></div>
      </div>
      <div class="tl gut"><div class="track" id="track" aria-label="ציר הזמן">
        <div class="marks" id="marks"></div><div class="strip" id="strip"></div><div class="vos" id="vos"></div><div class="scenes" id="scenes"></div><div class="head" id="head"></div>
      </div></div>
      </div>
    </section>
    <section class="sidecol">
      <div class="tabs gut"><div class="seg" role="tablist" id="tabs">
        <button role="tab" data-tab="claude" aria-selected="true">לקלוד <span class="badge" id="badge" hidden></span></button>
        <button role="tab" data-tab="caps" aria-selected="false">טקסט</button>
        <button role="tab" data-tab="vo" aria-selected="false">קריינות</button>
      </div></div>
      <div class="panel gut" id="panel"></div>
      <div class="bottom gut" id="bottom"></div>
    </section>
  </div>`;
  R.v = $('#v');
  lastPosKey = ''; lastCapKey = '';
  styleCap($('#cap'), S.settings, R.p.capPos);
  $('#back').onclick = () => { location.hash = '#/'; };
  $('#toSettings').onclick = () => { location.hash = '#/settings'; };
  $('#ver').onclick = versionMenu;
  // Taps, drags and pinches on the picture are handled in setupGestures; this click is only the keyboard (Enter / Space on the button).
  $('#tapv').onclick = (e) => { if (e.detail === 0 && !R.marking) togglePlay(); };
  $('#pp').onclick = () => togglePlay();
  $('#fb').onclick = () => { pause(); seek(R.v.currentTime - 1 / 25); };
  $('#ff').onclick = () => { pause(); seek(R.v.currentTime + 1 / 25); };
  $('#full').onclick = () => setFull(!R.full);
  $('#spd').onclick = () => { R.rate = R.rate === 1 ? 0.5 : 1; R.v.playbackRate = R.rate; $('#spd').textContent = R.rate === 1 ? '1×' : '½×'; };
  $$('#tabs [data-tab]').forEach((b) => { b.onclick = () => { if (R.rec) return; R.tab = b.dataset.tab; $$('#tabs [data-tab]').forEach((x) => x.setAttribute('aria-selected', x === b)); renderPanel(); $('#panel').scrollTop = 0; }; });
  setupTrack();
  const offGestures = setupGestures();
  R.v.addEventListener('ended', () => { if (R.rec) stopRec(); drawFrame(); });
  R.v.addEventListener('play', () => { drawFrame(); wake(); }); R.v.addEventListener('pause', () => { drawFrame(); wake(); });
  $('.stagecol').addEventListener('pointermove', (e) => { if (R.full && e.pointerType === 'mouse') wake(); });
  // the browser left full screen (Esc, the phone's back button) → leave our full screen too.
  // While we're asking to enter, a late "left" from the previous time is ignored.
  const onFsChange = () => {
    if (document.fullscreenElement) { R.fsAsking = false; return; }
    if (R.fsOwnExit) { R.fsOwnExit = false; return; } // we left it ourselves
    if (R.full && !R.fsAsking) setFull(false);
  };
  document.addEventListener('fullscreenchange', onFsChange);
  R.v.addEventListener('seeked', drawFrame);
  R.v.addEventListener('loadedmetadata', () => { if (R.pendingSeek != null) { R.v.currentTime = R.pendingSeek; R.pendingSeek = null; } drawFrame(); });
  loadVideo(false);
  renderAll();

  let raf = 0;
  const loop = () => { if (!R.v.paused) { drawFrame(); playGuards(); } syncTakes(); raf = requestAnimationFrame(loop); };
  raf = requestAnimationFrame(loop);
  const keys = (e) => {
    if (e.target.closest('input,textarea,select,[contenteditable]')) return;
    if (e.code === 'Space') { e.preventDefault(); togglePlay(); }
    if (e.code === 'Escape' && R.full) setFull(false);
    if (e.code === 'KeyF' && !e.ctrlKey && !e.metaKey && !e.altKey) setFull(!R.full);
  };
  document.addEventListener('keydown', keys);
  const poll = setInterval(pollProject, 2000);
  if (query?.get('brief')) { history.replaceState(null, '', '#/p/' + id); if (!locked()) setTimeout(() => briefSheet(), 300); }
  showCoach();
  cleanup = () => { if (R.full) setFull(false); document.removeEventListener('fullscreenchange', onFsChange); cancelAnimationFrame(raf); clearInterval(poll); document.removeEventListener('keydown', keys); offGestures(); stopAllTakes(); if (R.rec) cancelRec(); R.v?.pause(); };
}

function loadVideo(keepTime) {
  const v = curVer();
  const t = keepTime ? R.v.currentTime : 0;
  $('#vw').style.setProperty('--ar', `${v.width}/${v.height}`);
  $('#vw').style.setProperty('--arn', (v.width / v.height).toFixed(4));
  // a wide video doesn't need a tall stage on a phone
  if (v.width > v.height) $('.stage').style.setProperty('--stage-h', `min(42dvh, calc(100vw * ${(v.height / v.width).toFixed(4)} + 8px))`);
  else $('.stage').style.removeProperty('--stage-h');
  R.pendingSeek = t;
  R.v.src = `/media/p/${R.p.id}/${encodeURIComponent(v.file)}`;
  R.v.playbackRate = R.rate;
  $('#strip').style.backgroundImage = v.strip ? `url("/media/p/${R.p.id}/${encodeURIComponent(v.strip)}")` : '';
  stopAllTakes(); R.audio = {};
}
const dur = () => (isFinite(R.v.duration) && R.v.duration > 0 ? R.v.duration : (curVer()?.duration || 1));

function renderAll() { renderHeader(); renderMarks(); renderPanel(); renderBottom(); drawFrame(); }

function renderHeader() {
  $('#title').textContent = R.p.title;
  const n = R.viewVer || R.p.current;
  $('#ver').innerHTML = `גרסה <span>${n}</span>${R.p.versions.length > 1 ? I.down : ''}`;
  const vb = $('#verbanner');
  if (R.viewVer && R.viewVer !== R.p.current) {
    vb.hidden = false;
    vb.innerHTML = `<span>אתה צופה בגרסה ${R.viewVer}, גרסה ישנה</span><button class="link" id="toLatest">חזרה לגרסה ${R.p.current}</button>`;
    $('#toLatest').onclick = () => { R.viewVer = null; loadVideo(true); renderAll(); };
  } else vb.hidden = true;
}

function versionMenu() {
  if (R.p.versions.length < 2) return;
  const scrim = h('<div class="scrim"></div>');
  const box = h(`<div class="sheet gut" role="dialog" aria-modal="true"><h2>איזו גרסה להציג?</h2><div class="chips">${R.p.versions.slice().reverse().map((v) => `<button data-n="${v.n}" aria-pressed="${v.n === (R.viewVer || R.p.current)}">גרסה ${v.n}${v.n === R.p.current ? ' · האחרונה' : ''}</button>`).join('')}</div><p class="hint">הסרטון נשאר באותה שנייה, כדי שיהיה קל להשוות.</p></div>`);
  const close = () => { scrim.remove(); box.remove(); };
  scrim.onclick = close;
  $$('[data-n]', box).forEach((b) => { b.onclick = () => { const n = +b.dataset.n; R.viewVer = n === R.p.current ? null : n; close(); loadVideo(true); renderAll(); }; });
  document.body.append(scrim, box);
}

/* ---------- playback ---------- */
function togglePlay() { if (R.v.paused) play(); else pause(); }
function play() { if (R.v.currentTime >= dur() - 0.05) R.v.currentTime = 0; R.v.play().catch(() => {}); }
function pause() { R.v.pause(); R.playUntil = null; R.queue = null; }
function seek(t) { R.v.currentTime = Math.max(0, Math.min(dur() - 0.02, t)); drawFrame(); }
function playGuards() {
  if (R.playUntil != null && R.v.currentTime >= R.playUntil) {
    if (R.queue && R.queue.length) { const f = R.queue.shift(); R.v.currentTime = Math.max(0, f.t - 0.6); R.playUntil = (f.e || f.t + 2.2); }
    else { R.v.pause(); R.playUntil = null; R.queue = null; }
  }
}
function playFix(f) { R.queue = null; R.v.currentTime = Math.max(0, f.t - 0.6); R.playUntil = f.e || f.t + 2.2; R.v.play().catch(() => {}); }
function playAllFixes(list) { const q = list.filter((f) => f.t != null).sort((a, b) => a.t - b.t); if (!q.length) return; const first = q.shift(); R.queue = q; playFix(first); R.queue = q; }

function onVideoClick(e) {
  if (R.marking) {
    const r = $('#vw').getBoundingClientRect();
    R.marking.point = { x: (e.clientX - r.left) / r.width, y: (e.clientY - r.top) / r.height };
    drawFrame(); return;
  }
  togglePlay();
}

let lastCapKey = '', lastPosKey = '';
function drawFrame() {
  if (!R.v) return;
  const t = R.v.currentTime || 0, d = dur();
  const idx = R.p.caps.findIndex((c) => t >= c.s && t < c.e && c.x.trim());
  const c = R.p.caps[idx];
  const preset = S.settings.captions?.preset;
  const key = idx + '|' + (c ? c.x : '') + (preset === 'word' && c ? '|' + Math.floor(t * 20) : '');
  const pk = JSON.stringify([R.p.capPos, S.settings.captions]);
  if (pk !== lastPosKey) { lastPosKey = pk; styleCap($('#cap'), S.settings, R.p.capPos); }
  if (key !== lastCapKey) { lastCapKey = key; $('#cap').innerHTML = capInner(c, t, S.settings); }
  $('#tc').innerHTML = `<b>${fmt(t)}</b> / ${fmt(d)}`;
  const addT = $('#addT'); if (addT) addT.textContent = fmt(t);
  const recT = $('#recT'); if (recT) recT.textContent = fmt(t);
  $('#head').style.left = Math.min(100, (t / d) * 100) + '%';
  const playing = !R.v.paused;
  $('#pp').innerHTML = playing ? I.pause : I.play; $('#pp').setAttribute('aria-label', playing ? 'עצור' : 'נגן');
  const quiet = playing || R.marking || R.sel; // nothing on top of a text you're moving
  $('#bigicon').innerHTML = quiet ? '' : I.big; $('#bigicon').style.visibility = quiet ? 'hidden' : 'visible';
  // rings: the spot being marked now, or saved spots near this moment
  const pts = [];
  if (R.marking?.point) pts.push(R.marking.point);
  else if (!playing) for (const f of R.p.fixes) if (f.point && f.status !== 'done' && f.t != null && Math.abs(f.t - t) < 0.4) pts.push(f.point);
  $('#rings').innerHTML = pts.map((p) => `<div class="ring" style="left:${p.x * 100}%;top:${p.y * 100}%;transform:translate(-50%,-50%)"></div>`).join('');
  if (R.tab === 'caps') $$('#panel .cl[data-i]').forEach((el) => el.classList.toggle('on', +el.dataset.i === idx));
  const sc = sceneAt(t);
  $$('#scenes button').forEach((b) => b.classList.toggle('on', sc && +b.dataset.si === sc.i));
  drawOverlay(t);
}
function scenes() { return (curVer()?.scenes || []).map((s, i) => ({ ...s, i })); }
function sceneAt(t) { return scenes().find((s) => t >= s.s && t < s.e) || null; }

function setupTrack() {
  const track = $('#track'); let drag = false;
  const scrub = (e) => { const r = track.getBoundingClientRect(); seek(((e.clientX - r.left) / r.width) * dur()); };
  track.addEventListener('pointerdown', (e) => {
    if (R.rec) return;
    const sb = e.target.closest('#scenes button');
    if (sb) { pause(); const s = scenes()[+sb.dataset.si]; if (s) seek(s.s + 0.02); return; }
    drag = true; pause(); track.setPointerCapture(e.pointerId); scrub(e);
  });
  track.addEventListener('pointermove', (e) => { if (drag) scrub(e); });
  track.addEventListener('pointerup', () => { drag = false; });
}

function renderMarks() {
  const d = dur(); const pct = (t) => Math.max(0, Math.min(100, (t / d) * 100)) + '%';
  const m = [];
  for (const f of R.p.fixes) {
    if (f.t == null) continue;
    const done = f.status === 'done' ? ' done' : '';
    if (f.kind === 'range' || f.kind === 'scene' || f.kind === 'move') m.push(`<span class="mk rng${done}" style="left:${pct(f.t)};width:${((f.e - f.t) / d) * 100}%"></span>`);
    else if (f.kind === 'text') m.push(`<span class="mk cp${done}" style="left:${pct(f.t)}"></span>`);
    else m.push(`<span class="mk dot${done}" style="left:${pct(f.t)}"></span>`);
  }
  for (const c of R.p.caps) if (c.x !== c.orig) m.push(`<span class="mk cp" style="left:${pct(c.s)}"></span>`);
  $('#marks').innerHTML = m.join('');
  $('#vos').innerHTML = R.p.takes.map((k) => `<span style="left:${pct(k.s)};width:${((k.e - k.s) / d) * 100}%"></span>`).join('');
  const sc = scenes();
  $('#track').classList.toggle('has-scenes', sc.length > 0);
  $('#scenes').innerHTML = sc.map((s) => `<button data-si="${s.i}" style="left:${pct(s.s)};width:calc(${((s.e - s.s) / d) * 100}% - 3px)" title="${esc(s.name)}" aria-label="סצנה: ${esc(s.name)}">${esc(s.name)}</button>`).join('');
}

/* ---------- on the picture: drag and pinch, like a phone editor ----------
   Captions: the room draws them, so they move and resize right away and the final video has them there.
   Claude's elements (texts.json with a box): dragging one shows it in the new spot and adds a fix for Claude.
   The video itself: pinching it asks Claude for a zoom (the fix sheet opens to say where in the video). */
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const r4 = (v) => Math.round(v * 10000) / 10000;
const coarse = () => matchMedia('(pointer: coarse)').matches;
const frameRect = () => $('#vw').getBoundingClientRect();
const toFrame = (e, r = frameRect()) => ({ x: (e.clientX - r.left) / r.width, y: (e.clientY - r.top) / r.height });
const boxCss = (b) => `left:${b[0] * 100}%;top:${b[1] * 100}%;width:${b[2] * 100}%;height:${b[3] * 100}%`;
const inBox = (p, b, pad = 0.025) => p.x >= b[0] - pad && p.x <= b[0] + b[2] + pad && p.y >= b[1] - pad && p.y <= b[1] + b[3] + pad;
const onCurrent = () => !R.viewVer || R.viewVer === R.p.current;

// where the captions are on screen right now, as [left, top, width, height] of the frame
function capBox() {
  const el = $('#cap'); if (!el || !el.textContent.trim()) return null;
  const rg = document.createRange(); rg.selectNodeContents(el);
  const b = rg.getBoundingClientRect(); if (!b.width) return null;
  const r = frameRect();
  return [(b.left - r.left) / r.width, (b.top - r.top) / r.height, b.width / r.width, b.height / r.height];
}
function capState() {
  if (R.p.capPos) return { ...R.p.capPos };
  const b = capBox(); return { x: 0.5, y: b ? b[1] + b[3] / 2 : 0.75, s: 1 };
}
// Claude's elements that have a box (only on the latest version: a fix is always about it)
const elements = () => (onCurrent() ? (curVer()?.texts || []).filter((x) => x.box) : []);
const moveFix = (id) => R.p.fixes.find((f) => f.kind === 'move' && f.textId === id && f.version === R.p.current && f.status !== 'done');
function elBox(x) {
  if (R.drag?.id === x.id) return R.drag.box;
  const f = moveFix(x.id); return f ? f.box1 : x.box;
}
const elsAt = (t) => elements().filter((x) => t >= x.s && t < x.e);
const elLabel = (x) => (x.kind && x.kind !== 'text' ? x.x : `"${x.x}"`);
// zoom: { z, cx, cy } = how much, and the middle of what's visible (fractions of the picture)
const zState = (r) => ({ z: 1 / r.w, cx: r.x + r.w / 2, cy: r.y + r.h / 2 });
const zRect = (s) => { const w = 1 / s.z; return { z: Math.round(s.z * 100) / 100, x: r4(s.cx - w / 2), y: r4(s.cy - w / 2), w: r4(w), h: r4(w) }; };
const zLabel = (z) => Math.round(z * 10) / 10;
const zClamp = (s) => { const z = clamp(s.z, 1, 5), hw = 0.5 / z; return { z, cx: clamp(s.cx, hw, 1 - hw), cy: clamp(s.cy, hw, 1 - hw) }; };
const zoomFixAt = (t) => (onCurrent() ? R.p.fixes.find((f) => f.zoom && f.status !== 'done' && (f.t == null || (t >= f.t - 0.01 && t < (f.e ?? f.t + 3)))) : null);

function hitAt(p) {
  const cb = capBox(); if (cb && inBox(p, cb)) return { kind: 'cap' };
  const area = (x) => elBox(x)[2] * elBox(x)[3];
  const hits = elsAt(R.v.currentTime).filter((x) => inBox(p, elBox(x), 0.015)).sort((a, b) => area(a) - area(b));
  return hits[0] ? { kind: 'el', id: hits[0].id } : null;
}
function stateOf(tg) {
  if (tg.kind === 'cap') return capState();
  if (tg.kind === 'el') { const x = elements().find((e) => e.id === tg.id); return x ? elBox(x).slice() : null; }
  return R.marking?.zoom || R.zoomDraft || (zoomFixAt(R.v.currentTime) ? zState(zoomFixAt(R.v.currentTime).zoom) : { z: 1, cx: 0.5, cy: 0.5 });
}
// one move: dx/dy = how far the finger(s) went, k = how much bigger, m0 → m1 = the middle of the fingers (for zoom)
function applyMove(tg, base, { dx = 0, dy = 0, k = 1, m0, m1 }) {
  const guides = { v: false, h: false };
  if (tg.kind === 'cap') {
    let x = base.x + dx, y = base.y + dy;
    if (Math.abs(x - 0.5) < 0.025) { x = 0.5; guides.v = true; }
    if (Math.abs(y - 0.5) < 0.02) { y = 0.5; guides.h = true; }
    const hh = (capBox()?.[3] ?? 0.08) / 2;
    R.p.capPos = { x: r4(clamp(x, 0.13, 0.87)), y: r4(clamp(y, Math.min(0.5, hh + 0.01), Math.max(0.5, 1 - hh - 0.01))), s: Math.round(clamp(base.s * k, 0.5, 2.5) * 100) / 100 };
  } else if (tg.kind === 'el') {
    const w = clamp(base[2] * k, 0.03, 1.2), h = base[3] * (w / base[2]);
    let cx = base[0] + base[2] / 2 + dx, cy = base[1] + base[3] / 2 + dy;
    if (Math.abs(cx - 0.5) < 0.025) { cx = 0.5; guides.v = true; }
    if (Math.abs(cy - 0.5) < 0.02) { cy = 0.5; guides.h = true; }
    cx = clamp(cx, 0.02, 0.98); cy = clamp(cy, 0.02, 0.98);
    R.drag = { id: tg.id, box: [cx - w / 2, cy - h / 2, w, h] };
  } else {
    const z = clamp(base.z * k, 1, 5);
    const ux = base.cx - 0.5 / base.z + m0.x / base.z, uy = base.cy - 0.5 / base.z + m0.y / base.z;
    const s = zClamp({ z, cx: ux - m1.x / z + 0.5 / z, cy: uy - m1.y / z + 0.5 / z });
    if (R.marking) R.marking.zoom = s; else R.zoomDraft = s;
  }
  R.guides = guides;
  drawFrame();
}
async function commitMove(tg) {
  R.guides = null;
  if (tg.kind === 'cap') {
    R.sel = { kind: 'cap' };
    await save(['capPos']); renderPanel(); drawFrame();
    if (!R.capTold) { R.capTold = true; toast('הכתוביות במקום החדש. ככה הן ייצאו בסרטון המוכן.'); }
    return;
  }
  if (tg.kind === 'el') {
    const x = elements().find((e) => e.id === tg.id); const box = R.drag?.box;
    R.drag = null; R.sel = { kind: 'el', id: tg.id };
    if (!x || !box) return drawFrame();
    let f = moveFix(x.id);
    const same = Math.abs(box[0] - x.box[0]) < 0.01 && Math.abs(box[1] - x.box[1]) < 0.01 && Math.abs(box[2] / x.box[2] - 1) < 0.03;
    if (same) {
      if (f && f.status === 'open') { R.p.fixes = R.p.fixes.filter((y) => y !== f); await save(['fixes']); renderAll(); toast('חזר למקום, התיקון בוטל'); } else drawFrame();
      return;
    }
    if (f && f.status !== 'open') return drawFrame();
    const k = box[2] / x.box[2];
    const text = `להזיז את ${elLabel(x)}${k > 1.05 ? ' ולהגדיל' : k < 0.95 ? ' ולהקטין' : ''} למקום שסימנתי`;
    const at = Math.round(R.v.currentTime * 100) / 100;
    const isNew = !f;
    if (f) Object.assign(f, { box1: box.map(r4), text, at });
    else { f = { id: nextFixId(), kind: 'move', type: 'move', textId: x.id, version: R.p.current, t: x.s, e: x.e, at, from: x.x, box0: x.box, box1: box.map(r4), text, status: 'open', createdAt: Date.now() }; R.p.fixes.push(f); }
    await save(['fixes']); renderMarks(); renderPanel(); renderBottom(); drawFrame();
    toast(isNew ? `נוסף תיקון לקלוד: להזיז את ${elLabel(x)}. הוא יישלח יחד עם השאר.` : 'התיקון עודכן למקום החדש');
    snapFix({ ...f, t: at }).catch(() => {});
    return;
  }
  // zoom
  if (R.marking) { R.marking.onZoom?.(); drawFrame(); return; }
  const s = R.zoomDraft; R.zoomDraft = null;
  if (!s) return drawFrame();
  const old = zoomFixAt(R.v.currentTime);
  if (old && old.status === 'open') {
    if (s.z < 1.03) { R.p.fixes = R.p.fixes.filter((y) => y !== old); await save(['fixes']); renderAll(); toast('הזום בוטל'); return; }
    old.zoom = zRect(s); old.text = old.text.replace(/×[\d.]+/, '×' + zLabel(s.z));
    await save(['fixes']); renderAll(); toast('הזום עודכן');
    snapFix({ ...old, t: old.t ?? R.v.currentTime }).catch(() => {});
    return;
  }
  if (s.z < 1.03) return drawFrame();
  fixSheet(null, { zoom: s });
}

// while a finger is moving something, the full-screen controls step aside
const busy = (on) => $('.room')?.classList.toggle('busy', on);
function setupGestures() {
  const vw = $('#vw');
  const P = new Map(); // fingers on the picture: id -> { x, y } (screen)
  let g = null;
  const editable = () => !locked() && !R.rec;
  const two = () => { const [a, b] = [...P.values()]; return { m: { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 }, d: Math.hypot(a.x - b.x, a.y - b.y) || 1 }; };
  const fr = (pt) => toFrame({ clientX: pt.x, clientY: pt.y });
  // (re)start from where things are now, whenever a finger is added or lifted
  const rebase = () => {
    if (!g || !g.tg) return;
    g.base = stateOf(g.tg);
    if (P.size >= 2) { const t = two(); g.m0 = fr(t.m); g.d0 = t.d; g.p0 = null; }
    else { const [pt] = [...P.values()]; g.p0 = fr(pt); g.m0 = null; }
  };
  const down = (e) => {
    if (e.target.closest('.selbar')) return;
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    P.set(e.pointerId, { x: e.clientX, y: e.clientY });
    try { vw.setPointerCapture(e.pointerId); } catch {}
    $('#coach').hidden = true;
    if (P.size === 1) {
      g = { sx: e.clientX, sy: e.clientY, t0: performance.now(), moved: false, multi: false, tg: null };
      if (!editable()) return;
      const p = toFrame(e);
      if (R.marking) { if (R.marking.zoom) g.tg = { kind: 'zoom' }; }
      else if (e.target.closest('.selh') && R.sel) { g.tg = R.sel; g.handle = true; }
      else { const hit = hitAt(p); if (hit) g.tg = hit; }
      rebase();
      if (g.handle && g.tg) { const b = g.tg.kind === 'cap' ? capBox() : stateOf(g.tg); g.c = b ? { x: b[0] + b[2] / 2, y: b[1] + b[3] / 2 } : { x: 0.5, y: 0.5 }; g.hd0 = Math.hypot(p.x - g.c.x, p.y - g.c.y) || 0.01; }
    } else if (P.size === 2 && g) {
      g.multi = true; g.handle = false;
      if (!editable()) return;
      if (!g.tg) {
        if (R.marking) { R.marking.zoom = R.marking.zoom || { z: 1, cx: 0.5, cy: 0.5 }; g.tg = { kind: 'zoom' }; }
        else if (R.sel) g.tg = R.sel;
        else if (onCurrent()) g.tg = { kind: 'zoom' };
      }
      if (g.tg) { pause(); g.moved = true; busy(true); }
      rebase();
    }
  };
  const move = (e) => {
    if (!P.has(e.pointerId) || !g) return;
    P.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (!g.moved) {
      if (Math.hypot(e.clientX - g.sx, e.clientY - g.sy) < (e.pointerType === 'mouse' ? 4 : 8)) return;
      g.moved = true; if (g.tg) { pause(); busy(true); }
    }
    if (!g.tg || !g.base) return;
    e.preventDefault();
    if (P.size >= 2 && g.m0) { const t = two(); const m1 = fr(t.m); applyMove(g.tg, g.base, { dx: m1.x - g.m0.x, dy: m1.y - g.m0.y, k: t.d / g.d0, m0: g.m0, m1 }); }
    else if (g.p0) {
      const p = toFrame(e);
      if (g.handle) applyMove(g.tg, g.base, { k: Math.hypot(p.x - g.c.x, p.y - g.c.y) / g.hd0, m0: p, m1: p });
      else applyMove(g.tg, g.base, { dx: p.x - g.p0.x, dy: p.y - g.p0.y, m0: g.p0, m1: p });
    }
  };
  const up = (e) => {
    if (!P.has(e.pointerId)) return;
    P.delete(e.pointerId);
    if (!g) return;
    if (P.size) { rebase(); return; }
    const done = g; g = null; busy(false);
    if (!done.moved && !done.multi && performance.now() - done.t0 < 600 && e.type === 'pointerup') return tap(e);
    if (done.tg && done.moved) commitMove(done.tg);
  };
  const tap = (e) => {
    // full screen while it plays and the controls are hidden: a tap on empty picture only brings them back
    if (R.full && $('.room').classList.contains('calm') && !(editable() && hitAt(toFrame(e)))) return wake();
    if (R.full) wake();
    if (R.marking) { if (!R.marking.zoom) onVideoClick(e); return; }
    const hit = editable() ? hitAt(toFrame(e)) : null;
    if (hit) {
      R.sel = hit; drawFrame();
      if (!R.selTold) { R.selTold = true; toast(coarse() ? 'גוררים כדי להזיז. בשתי אצבעות: גדול או קטן.' : 'גוררים כדי להזיז. הנקודה הכתומה בפינה, או Ctrl + גלגלת: גדול או קטן.', 4000); }
      return;
    }
    if (R.sel) { R.sel = null; drawFrame(); return; }
    togglePlay();
  };
  // a trackpad pinch (and Ctrl + mouse wheel) on a computer
  let wT = null, wTg = null;
  const wheel = (e) => {
    if (!e.ctrlKey) return;
    e.preventDefault();
    if (!editable()) return;
    let tg = R.sel;
    if (R.marking) { R.marking.zoom = R.marking.zoom || { z: 1, cx: 0.5, cy: 0.5 }; tg = { kind: 'zoom' }; }
    if (!tg) { if (!onCurrent()) return; tg = { kind: 'zoom' }; }
    const base = stateOf(tg); if (!base) return;
    pause();
    const p = toFrame(e);
    // a mouse wheel click is ~100, a trackpad pinch sends many small steps: both end up gentle
    applyMove(tg, base, { k: Math.exp(-clamp(e.deltaY, -60, 60) * 0.004), m0: p, m1: p });
    busy(true);
    wTg = tg; clearTimeout(wT); wT = setTimeout(() => { busy(false); commitMove(wTg); }, 450);
  };
  const stopGesture = (e) => e.preventDefault(); // Safari's own page zoom
  vw.addEventListener('pointerdown', down);
  vw.addEventListener('pointermove', move);
  vw.addEventListener('pointerup', up);
  vw.addEventListener('pointercancel', up);
  vw.addEventListener('wheel', wheel, { passive: false });
  vw.addEventListener('gesturestart', stopGesture);
  $('#selbar').addEventListener('click', async (e) => {
    const b = e.target.closest('[data-act]'); if (!b) return;
    const act = b.dataset.act;
    if (act === 'done') { R.sel = null; drawFrame(); return; }
    if (act === 'capreset') { R.p.capPos = null; R.sel = null; await save(['capPos']); renderPanel(); drawFrame(); toast('הכתוביות חזרו למקום הרגיל'); return; }
    if (act === 'undo' && R.sel?.kind === 'el') {
      const f = moveFix(R.sel.id); if (!f || f.status !== 'open') return;
      R.p.fixes = R.p.fixes.filter((y) => y !== f); await save(['fixes']); renderAll(); toast('ההזזה בוטלה');
    }
  });
  return () => { clearTimeout(wT); };
}

// What's drawn over the picture: moved elements, the selection box, guide lines, zoom.
let elsKey = '', selbarKey = '';
function drawOverlay(t) {
  const vw = $('#vw'); if (!vw) return;
  // zoom: the one being made now, or a zoom fix the user asked for, as a preview
  const zf = !R.marking && !R.zoomDraft ? zoomFixAt(t) : null;
  const zs = R.marking?.zoom || R.zoomDraft || (zf ? zState(zf.zoom) : null);
  R.v.style.transform = zs && zs.z > 1.001 ? `translate(${-(zs.z * zs.cx - 0.5) * 100}%,${-(zs.z * zs.cy - 0.5) * 100}%) scale(${zs.z})` : '';
  const zt = $('#ztag');
  zt.hidden = !(zs && zs.z > 1.001);
  if (!zt.hidden) zt.textContent = zf ? `תצוגה: הזום שביקשת ×${zLabel(zf.zoom.z)}` : `זום ×${(Math.round(zs.z * 10) / 10)}`;
  // Claude's elements the user moved: the old place dimmed, a live copy in the new place
  const moved = elsAt(t).filter((x) => moveFix(x.id) || R.drag?.id === x.id);
  const key = moved.map((x) => x.id + elBox(x).join(',')).join('|');
  const host = $('#els');
  if (key !== elsKey) {
    elsKey = key;
    host.innerHTML = moved.map((x) => `<div class="oldbox" style="${boxCss(x.box)}"></div><canvas class="elghost" data-id="${esc(x.id)}" style="${boxCss(elBox(x))}"></canvas>`).join('');
  }
  if (moved.length && R.v.videoWidth) {
    const r = frameRect(), dpr = Math.min(2, devicePixelRatio || 1), v = R.v;
    for (const c of $$('canvas.elghost', host)) {
      const x = moved.find((m) => m.id === c.dataset.id); if (!x) continue;
      const b = elBox(x), cw = Math.max(1, Math.round(b[2] * r.width * dpr)), ch = Math.max(1, Math.round(b[3] * r.height * dpr));
      if (c.width !== cw) c.width = cw; if (c.height !== ch) c.height = ch;
      try { c.getContext('2d').drawImage(v, x.box[0] * v.videoWidth, x.box[1] * v.videoHeight, x.box[2] * v.videoWidth, x.box[3] * v.videoHeight, 0, 0, cw, ch); } catch {}
    }
  }
  // selection
  let sb = null, label = '', acts = '';
  if (R.sel && !R.marking) {
    if (R.sel.kind === 'cap') { sb = capBox(); label = 'כתוביות'; acts = R.p.capPos ? '<button data-act="capreset" aria-label="להחזיר את הכתוביות למקום הרגיל">איפוס</button>' : ''; }
    else { const x = elsAt(t).find((e) => e.id === R.sel.id); if (x) { sb = elBox(x); label = x.x; const f = moveFix(x.id); acts = f && f.status === 'open' ? '<button data-act="undo" aria-label="לבטל את ההזזה">ביטול</button>' : ''; } }
  }
  const sel = $('#sel');
  sel.hidden = !sb;
  if (sb) sel.style.cssText = boxCss([sb[0] - 0.01, sb[1] - 0.008, sb[2] + 0.02, sb[3] + 0.016]);
  const bar = $('#selbar');
  bar.hidden = !sb;
  if (sb) {
    bar.classList.toggle('low', sb[1] < 0.2);
    const k = label + acts;
    if (k !== selbarKey) { selbarKey = k; bar.innerHTML = `<b>${esc(label)}</b>${acts}<button data-act="done">סיום</button>`; }
  }
  $('#gv').hidden = !R.guides?.v; $('#gh').hidden = !R.guides?.h;
}

/* ---------- full screen: watching the video big ----------
   The picture fills the screen; play, time and the timeline float over its bottom and fade away while it plays.
   Where the browser allows it, the browser's own bars hide too, and a wide video turns the phone sideways. */
function setFull(on) {
  if (!!R.full === on || (on && R.rec)) return;
  const room = $('.room'); if (!room) return;
  R.full = on; R.sel = null;
  room.classList.toggle('full', on);
  $('#full').innerHTML = on ? I.shrink : I.expand;
  $('#full').setAttribute('aria-label', on ? 'יציאה ממסך מלא' : 'מסך מלא'); $('#full').title = on ? 'יציאה ממסך מלא' : 'מסך מלא';
  if (on) {
    const el = document.documentElement;
    if (el.requestFullscreen && !document.fullscreenElement) {
      R.fsAsking = true;
      el.requestFullscreen({ navigationUI: 'hide' }).then(() => {
        R.fsAsking = false;
        const v = curVer(); if (coarse() && v && v.width > v.height) screen.orientation?.lock?.('landscape').catch(() => {});
      }).catch(() => { R.fsAsking = false; });
    }
    wake();
  } else {
    try { screen.orientation?.unlock?.(); } catch {}
    if (document.fullscreenElement) { R.fsOwnExit = true; document.exitFullscreen().catch(() => { R.fsOwnExit = false; }); }
    clearTimeout(R.calmT); room.classList.remove('calm');
  }
  drawFrame();
}
// show the controls; while the video plays, they fade out again after a moment
function wake() {
  const room = $('.room'); if (!room || !R.v) return;
  room.classList.remove('calm'); clearTimeout(R.calmT);
  if (R.full && !R.v.paused) R.calmT = setTimeout(() => { if (R.full && !R.v.paused) room.classList.add('calm'); }, 2500);
}

// The first time in the room: one line on what the fingers can do on the picture.
function showCoach() {
  try { if (localStorage.getItem('heder-coach-gest')) return; localStorage.setItem('heder-coach-gest', '1'); } catch { return; }
  const c = $('#coach');
  c.textContent = coarse() ? 'אפשר לגרור טקסט על הסרטון למקום אחר, ולצבוט בשתי אצבעות כדי להגדיל' : 'אפשר לגרור טקסט על הסרטון למקום אחר. Ctrl + גלגלת מגדילה';
  setTimeout(() => { c.hidden = false; }, 900);
  setTimeout(() => { c.hidden = true; }, 7500);
}

/* voiceover takes play along with the video */
function audioFor(k) {
  if (!R.audio[k.id]) { const a = new Audio(`/media/p/${R.p.id}/${k.file}`); a.preload = 'auto'; R.audio[k.id] = a; }
  return R.audio[k.id];
}
function stopAllTakes() { for (const a of Object.values(R.audio || {})) { try { a.pause(); } catch {} } }
function syncTakes() {
  if (!R.v) return;
  const t = R.v.currentTime, playing = !R.v.paused;
  let gain = 1;
  for (const k of R.p.takes) {
    const inside = t >= k.s && t < k.e;
    if (inside) gain *= GAIN[k.mode] ?? 1;
    const a = audioFor(k);
    if (playing && inside && !R.rec) {
      const want = t - k.s;
      if (a.paused) { try { a.currentTime = want; } catch {} a.playbackRate = R.rate; a.play().catch(() => {}); }
      else if (Math.abs(a.currentTime - want) > 0.25) { try { a.currentTime = want; } catch {} }
    } else if (!a.paused) a.pause();
  }
  R.v.volume = R.rec ? 0.3 : gain;
}

/* ---------- saving ---------- */
let chain = Promise.resolve();
function save(fields) {
  chain = chain.then(async () => {
    const body = { rev: R.p.rev };
    for (const k of fields) body[k] = R.p[k];
    try { const np = await api('/p/' + R.p.id, { method: 'PUT', body }); R.p.rev = np.rev; R.p.status = np.status; R.p.ready = np.ready; }
    catch (e) {
      if (e.status === 409 && e.data?.project) { R.p = e.data.project; renderAll(); toast('הסרטון התעדכן בינתיים. השינוי האחרון לא נשמר, נסה שוב.'); }
      else toast(e.message);
    }
  });
  return chain;
}
let saveT = null;
function saveSoon(fields) { clearTimeout(saveT); saveT = setTimeout(() => save(fields), 600); }

async function pollProject() {
  if (document.hidden || R.typing || R.rec || R.marking) return;
  try {
    const r = await api('/p/' + R.p.id + '/rev');
    if (r.rev === R.p.rev) return;
    await chain;
    const np = await api('/p/' + R.p.id);
    const newVer = np.current !== R.p.current;
    R.p = np;
    if (newVer) { R.viewVer = null; loadVideo(false); toast(`גרסה ${np.current} הגיעה מקלוד`, 4000); R.tab = 'claude'; $$('#tabs [data-tab]').forEach((x) => x.setAttribute('aria-selected', x.dataset.tab === 'claude')); }
    S.settings = (await api('/settings'));
    renderAll();
  } catch {}
}

/* ---------- panel ---------- */
function renderPanel() {
  const panel = $('#panel');
  if (R.tab === 'claude') panelClaude(panel);
  else if (R.tab === 'caps') panelCaps(panel);
  else panelVO(panel);
  const n = openCount(); $('#badge').textContent = n; $('#badge').hidden = !n;
}

function whereLabel(f) {
  if (f.kind === 'at') return `ברגע <span class="t ltr">${fmt(f.t)}</span>`;
  if (f.kind === 'range') return `קטע <span class="t ltr">${fmt(f.t)}–${fmt(f.e)}</span>`;
  if (f.kind === 'scene') return `סצנה: <span class="t">${esc(f.scene)}</span>`;
  if (f.kind === 'text') return `טקסט על המסך · <span class="t ltr">${fmt(f.t)}</span>`;
  if (f.kind === 'move') return `על המסך · <span class="t ltr">${fmt(f.at ?? f.t)}</span>`;
  if (f.kind === 'free') return f.brief || (R.p && isFresh()) ? 'מה לעשות עם הסרטון' : 'כתיבה חופשית';
  return 'כל הסרטון';
}
function fixThumb(f) {
  if (f.snap) return `<img class="thumb" src="/media/p/${R.p.id}/${esc(f.snap)}" alt="">`;
  return `<span class="thumb">${f.kind === 'free' ? I.pen : f.kind === 'text' || f.kind === 'move' ? I.text : I.whole}</span>`;
}
const TYPES = [['shorten', 'לקצר', 'לקצר את '], ['lengthen', 'להאריך', 'להאריך את '], ['image', 'להחליף תמונה', 'להחליף את התמונה ב'],
  ['text', 'לשנות טקסט', 'לשנות את הטקסט ל: '], ['move', 'להזיז', 'להזיז את '], ['zoom', 'זום', 'זום: '], ['sound', 'סאונד', 'בסאונד: '],
  ['transition', 'מעבר', 'המעבר כאן: '], ['color', 'צבעים', 'בצבעים: ']];
const typeName = (k) => (TYPES.find((x) => x[0] === k) || [])[1] || '';

function suggestionsHTML() {
  const sg = S.settings.suggestions || [];
  return sg.map((s) => `<div class="banner sugg" data-sid="${s.id}"><span>${s.kind === 'rule' ? `קלוד מציע כלל קבוע לכל הסרטונים: <b>${esc(s.text)}</b>` : `להוסיף למילון: <b>${esc(s.right)}</b>${s.wrong ? ` (במקום ${esc(s.wrong)})` : ''}`}</span><div class="acts"><button class="yes" data-ok="${s.id}">הוסף להגדרות</button><button data-no="${s.id}">לא צריך</button></div></div>`).join('');
}
function bindSuggestions(panel) {
  $$('[data-ok]', panel).forEach((b) => { b.onclick = () => acceptSuggestion(b.dataset.ok, true); });
  $$('[data-no]', panel).forEach((b) => { b.onclick = () => acceptSuggestion(b.dataset.no, false); });
}
async function acceptSuggestion(id, yes) {
  const s = S.settings; const sg = s.suggestions.find((x) => x.id === id); if (!sg) return;
  const patch = { suggestions: s.suggestions.filter((x) => x.id !== id) };
  if (yes && sg.kind === 'rule') patch.rules = [...s.rules, sg.text];
  if (yes && sg.kind === 'glossary') patch.glossary = [...s.glossary, { right: sg.right, wrong: sg.wrong || '' }];
  S.settings = await api('/settings', { method: 'PUT', body: patch });
  toast(yes ? 'נוסף להגדרות. קלוד יעבוד לפי זה בכל סרטון.' : 'בסדר, לא נוסף');
  renderPanel();
}

function panelClaude(panel) {
  const p = R.p;
  const lastDone = p.fixes.filter((f) => f.status === 'done' && f.round === p.round);
  const sent = p.fixes.filter((f) => f.status === 'sent');
  const open = openFixes();
  let html = suggestionsHTML();
  if (locked()) {
    html += isFresh()
      ? `<div class="banner"><b>נשלח לקלוד</b><span class="hint">כדי שקלוד יתחיל לעבוד, כתוב לו בצ'אט: <b>"עבור על התיקונים"</b>. הסרטון הערוך ייכנס לכאן לבד.</span></div>`
      : `<div class="banner"><b>נשלח לקלוד</b><span class="hint">קלוד מתקן עכשיו ${sent.length} ${sent.length === 1 ? 'דבר' : 'דברים'}. החדר יתעדכן לבד כשהגרסה החדשה מוכנה. אם קלוד לא עובד כרגע, כתוב לו: "עבור על התיקונים".</span></div>`;
    html += `<div class="items">${sent.map((f) => itemHTML(f, false)).join('')}</div>`;
    panel.innerHTML = html; bindSuggestions(panel); bindItems(panel); return;
  }
  if (lastDone.length && (p.current > 1)) {
    html += `<div class="sec-h"><span>מה קלוד תיקן בגרסה ${p.current}</span>${lastDone.some((f) => f.t != null) ? '<button class="link" id="playAll">נגן את כל התיקונים</button>' : ''}</div>`;
    html += `<div class="items">${lastDone.map((f) => itemHTML(f, true)).join('')}</div>`;
  }
  if (isFresh() && !(p.free || '').trim()) {
    html += `<div class="banner sugg"><b>זה הסרטון שהעלית</b><span class="hint">כתוב לקלוד מה לעשות איתו. אפשר גם לעצור על רגעים ולהוסיף הערות עליהם.</span><div class="acts"><button class="yes" id="brief">מה לעשות עם הסרטון</button></div></div>`;
  }
  html += `<div class="row2"><button class="ghost hot" id="addfix">${I.plus}<span>${isFresh() ? 'הערה ב-' : 'תיקון ב-'}<span class="ltr" id="addT">${fmt(R.v.currentTime)}</span></span></button><button class="ghost" id="freew">${I.pen}${isFresh() ? 'מה לעשות' : 'כתיבה חופשית'}</button></div>`;
  if (open.length || (p.free || '').trim()) {
    html += `<div class="sec-h"><span>יישלחו לקלוד</span></div><div class="items">${(p.free || '').trim() && isFresh() ? itemHTML({ id: '__free', kind: 'free', text: p.free, brief: true }, false, true) : ''}${open.map((f) => itemHTML(f, false, true)).join('')}${(p.free || '').trim() && !isFresh() ? itemHTML({ id: '__free', kind: 'free', text: p.free }, false, true) : ''}</div>`;
  } else if (!lastDone.length && !isFresh()) {
    html += `<p class="hint">עוצרים על רגע שלא אהבת ולוחצים "+ תיקון". אפשר גם על קטע שלם או על כל הסרטון. הכול נשלח לקלוד יחד, בלחיצה אחת.</p><p class="hint">${coarse() ? 'ועל הסרטון עצמו: גוררים טקסט למקום אחר, וצובטים בשתי אצבעות כדי לבקש זום.' : 'ועל הסרטון עצמו: גוררים טקסט למקום אחר, ו-Ctrl + גלגלת מבקשת זום.'}</p>`;
  }
  panel.innerHTML = html;
  bindSuggestions(panel); bindItems(panel);
  $('#addfix').onclick = () => fixSheet();
  $('#freew').onclick = () => freeSheet();
  if ($('#brief')) $('#brief').onclick = () => briefSheet();
  if ($('#playAll')) $('#playAll').onclick = () => playAllFixes(lastDone);
}
function itemHTML(f, isDone, editable) {
  const what = f.kind === 'text' ? `<s class="muted">${esc(f.from)}</s> ← ${esc(f.to)}` : esc(f.text);
  const files = (f.files || []).map((x) => `<span class="att">${I.clip}${esc(x.name)}</span>`).join('');
  return `<div class="item" role="button" tabindex="0" data-fid="${f.id}">${fixThumb(f)}<div><div class="when">${whereLabel(f)}${f.type ? ` · ${typeName(f.type)}` : ''}</div><div class="what">${what}</div>${files ? `<div class="atts">${files}</div>` : ''}${isDone && f.reply ? `<div class="reply">קלוד: ${esc(f.reply)}</div>` : ''}</div>
    <div style="display:flex;gap:2px">${isDone ? `<button class="small" data-again="${f.id}" aria-label="עדיין לא טוב" title="עדיין לא">${I.pen}</button>` : ''}${editable ? `<button class="small" data-del="${f.id}" aria-label="מחק תיקון">${I.trash}</button>` : ''}</div></div>`;
}
function bindItems(panel) {
  $$('.item', panel).forEach((el) => {
    const go = () => {
      const id = el.dataset.fid;
      if (id === '__free') return freeSheet();
      const f = R.p.fixes.find((x) => x.id === id); if (!f) return;
      if (f.kind === 'text' && f.status === 'open') { R.tab = 'caps'; $$('#tabs [data-tab]').forEach((x) => x.setAttribute('aria-selected', x.dataset.tab === 'caps')); renderPanel(); pause(); seek(f.t + 0.05); return; }
      if (f.kind === 'move' && f.status !== 'done') { pause(); seek((f.at ?? f.t) + 0.01); R.sel = { kind: 'el', id: f.textId }; drawFrame(); return; }
      if (f.status === 'done' && f.t != null) return playFix(f);
      if (f.t != null) { pause(); seek(f.t); }
    };
    el.onclick = (e) => { if (e.target.closest('[data-del],[data-again]')) return; go(); };
    el.onkeydown = (e) => { if (e.key === 'Enter') go(); };
  });
  $$('[data-del]', panel).forEach((b) => { b.onclick = async () => {
    const id = b.dataset.del;
    if (id === '__free') R.p.free = ''; else R.p.fixes = R.p.fixes.filter((f) => f.id !== id);
    await save(['fixes', 'free']); renderAll(); toast('התיקון נמחק');
  }; });
  $$('[data-again]', panel).forEach((b) => { b.onclick = () => { const f = R.p.fixes.find((x) => x.id === b.dataset.again); fixSheet(f); }; });
}

function nextFixId() { return 'f' + (Math.max(0, ...R.p.fixes.map((f) => +String(f.id).replace(/\D/g, '') || 0)) + 1); }

function fixSheet(again, opts = {}) {
  if (locked()) return;
  pause();
  R.sel = null;
  const z0 = opts.zoom || (again?.zoom ? zState(again.zoom) : null);
  const t0 = again?.t ?? R.v.currentTime;
  if (again?.t != null) seek(again.t);
  const scene = again?.kind === 'scene' ? scenes().find((s) => s.name === again.scene) : sceneAt(t0);
  let scope = again ? (again.kind === 'free' || again.kind === 'text' || again.kind === 'move' ? 'all' : again.kind) : z0 ? (scene ? 'scene' : 'all') : 'at';
  if (scope === 'scene' && !scene) scope = 'range';
  let span = again?.e ? Math.max(1, Math.round(again.e - again.t)) : 2;
  let type = z0 ? 'zoom' : again?.type || null;
  const files = [];
  R.marking = { point: z0 ? null : again?.point || null, zoom: z0 };
  const zText = () => `זום ×${zLabel(R.marking.zoom.z)} על מה שסימנתי`;
  let autoText = z0 && !again ? zText() : '';
  $('#markhint').hidden = false; $('#vw').classList.add('marking');
  drawFrame();
  // No click-catching backdrop here: the video above the sheet must stay clickable for marking a spot.
  const scrim = h('<div class="scrim" style="background:transparent;pointer-events:none"></div>');
  const box = h(`<div class="sheet gut" role="dialog" aria-modal="true" aria-label="תיקון לקלוד">
    <h2>${again ? 'מה עדיין לא טוב?' : 'תיקון לקלוד'}</h2>
    <div class="chips" id="scope">
      <button data-s="at">ברגע הזה · <span class="ltr">${fmt(t0)}</span></button>
      ${scene ? `<button data-s="scene">בסצנה: ${esc(scene.name)}</button>` : ''}
      <button data-s="range">קטע מ-<span class="ltr">${fmt(t0)}</span></button>
      <button data-s="all">כל הסרטון</button>
    </div>
    <div class="chips" id="spans" hidden>${[2, 5, 10].map((s) => `<button data-span="${s}">${s} שניות</button>`).join('')}<button data-span="end">עד הסוף</button></div>
    <div class="types" id="types" aria-label="מה לעשות">${TYPES.map(([k, n]) => `<button data-type="${k}">${n}</button>`).join('')}</div>
    <textarea class="field" id="fixtext" placeholder="מה לשנות? אפשר לבחור למעלה, או לכתוב במילים שלך">${esc(autoText)}</textarea>
    <div class="attrow"><label class="ghost attbtn">${I.clip}צרף קובץ<input type="file" id="attin" accept="image/*,video/*,audio/*,.pdf" multiple hidden></label><div class="atts" id="attlist"></div></div>
    <div class="acts"><button class="primary" id="ok">הוסף תיקון</button><button class="secondary" id="cancel">ביטול</button></div>
  </div>`);
  const sync = () => {
    $$('[data-s]', box).forEach((b) => b.setAttribute('aria-pressed', b.dataset.s === scope));
    $('#spans', box).hidden = scope !== 'range';
    $$('[data-span]', box).forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.span === String(span))));
    $$('[data-type]', box).forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.type === type)));
    const zoomy = R.marking.zoom || type === 'zoom';
    $('#markhint').textContent = zoomy ? (coarse() ? 'צובטים ומזיזים את התמונה עד שרואים בדיוק מה שצריך' : 'Ctrl + גלגלת ואז גרירה: עד שרואים בדיוק מה שצריך') : 'לחץ על המקום בתמונה כדי להראות לקלוד (לא חובה)';
    $('#markhint').hidden = scope === 'all' && !zoomy;
    if (scope === 'all') { R.marking.point = null; drawFrame(); }
    $('#attlist', box).innerHTML = files.map((f, i) => `<span class="att">${I.clip}${esc(f.name)}<button data-rm="${i}" aria-label="הסר קובץ">×</button></span>`).join('');
    $$('[data-rm]', box).forEach((b) => { b.onclick = () => { files.splice(+b.dataset.rm, 1); sync(); }; });
  };
  $$('[data-s]', box).forEach((b) => { b.onclick = () => { scope = b.dataset.s; sync(); }; });
  $$('[data-span]', box).forEach((b) => { b.onclick = () => { span = b.dataset.span === 'end' ? 'end' : +b.dataset.span; sync(); }; });
  $$('[data-type]', box).forEach((b) => { b.onclick = () => {
    const ta = $('#fixtext', box); const prev = TYPES.find((x) => x[0] === type);
    type = type === b.dataset.type ? null : b.dataset.type;
    const starter = (TYPES.find((x) => x[0] === type) || [])[2] || '';
    if (!ta.value.trim() || (prev && ta.value === prev[2])) ta.value = starter;
    sync(); ta.focus(); ta.setSelectionRange(ta.value.length, ta.value.length);
  }; });
  // the user pinched the picture while the sheet is open
  R.marking.onZoom = () => {
    const ta = $('#fixtext', box);
    type = 'zoom'; R.marking.point = null;
    if (!ta.value.trim() || ta.value === autoText || ta.value === 'זום: ') { autoText = zText(); ta.value = autoText; }
    sync();
  };
  $('#attin', box).onchange = (e) => {
    for (const f of e.target.files) { if (f.size > 200 * 1024 * 1024) toast('הקובץ ' + f.name + ' גדול מדי (עד 200MB)'); else files.push(f); }
    e.target.value = ''; sync();
  };
  const close = () => { scrim.remove(); box.remove(); R.marking = null; $('#markhint').hidden = true; $('#vw').classList.remove('marking'); $('.room')?.classList.remove('sheeted'); drawFrame(); };
  const zoomNow = () => (R.marking?.zoom && R.marking.zoom.z > 1.02 ? zRect(R.marking.zoom) : null);
  scrim.onclick = close; $('#cancel', box).onclick = close;
  box.addEventListener('keydown', (e) => { if (e.key === 'Escape') close(); });
  $('#ok', box).onclick = async () => {
    const text = $('#fixtext', box).value.trim();
    const starterOnly = TYPES.some((x) => x[2].trim() === text);
    if (!text || (starterOnly && !files.length)) { $('#fixtext', box).focus(); $('#fixtext', box).placeholder = 'כתוב במילה או שתיים מה לשנות'; return; }
    const zoom = zoomNow();
    const f = { id: nextFixId(), kind: scope, text, status: 'open', createdAt: Date.now(), point: scope === 'all' || zoom ? null : R.marking.point };
    if (type) f.type = type;
    if (zoom) f.zoom = zoom;
    if (scope === 'scene') { f.t = scene.s; f.e = scene.e; f.scene = scene.name; f.point = zoom ? null : R.marking.point; }
    else if (scope !== 'all') f.t = Math.round(t0 * 100) / 100;
    if (scope === 'range') f.e = span === 'end' ? Math.round(dur() * 100) / 100 : Math.min(dur(), Math.round((t0 + span) * 100) / 100);
    if (again) f.again = again.id;
    R.p.fixes.push(f);
    close();
    await save(['fixes']);
    renderAll(); toast(files.length ? 'התיקון נוסף. מעלה את הקבצים…' : 'התיקון נוסף. הוא יישלח לקלוד יחד עם השאר.');
    if (f.t != null || f.zoom) { if (Math.abs(R.v.currentTime - t0) > 0.05) seek(t0); await snapFix({ ...f, t: f.t == null || scope === 'scene' ? t0 : f.t }).catch(() => {}); }
    for (const file of files) {
      try { await chain; const np = await api(`/p/${R.p.id}/attach?fix=${f.id}&name=${encodeURIComponent(file.name)}`, { method: 'POST', raw: file, type: file.type || 'application/octet-stream' }); R.p = np; }
      catch (e) { toast(e.message); }
    }
    if (files.length) { renderAll(); toast('הקבצים צורפו לתיקון'); }
  };
  document.body.append(scrim, box);
  sync();
  // in full screen the picture shrinks to the space above the sheet, so you still see what you're marking
  if (R.full) {
    const room = $('.room');
    const fit = () => room.style.setProperty('--sheet-h', box.offsetHeight + 'px');
    fit(); room.classList.add('sheeted');
    if (window.ResizeObserver) new ResizeObserver(fit).observe(box);
  }
  const chosen =$('[data-type][aria-pressed="true"]', box);
  if (chosen) chosen.scrollIntoView({ block: 'nearest', inline: 'center' });
  setTimeout(() => $('#fixtext', box).focus(), 30);
}

async function snapFix(f) {
  const v = R.v; if (!v.videoWidth) return;
  if (Math.abs(v.currentTime - f.t) > 0.05) { v.currentTime = f.t; await new Promise((r) => v.addEventListener('seeked', r, { once: true })); }
  const w = Math.min(720, v.videoWidth), hh = Math.round((w * v.videoHeight) / v.videoWidth);
  const c = document.createElement('canvas'); c.width = w; c.height = hh;
  const g = c.getContext('2d'); g.drawImage(v, 0, 0, w, hh);
  const lw = Math.max(4, w / 90);
  if (f.point) { g.strokeStyle = '#FD902A'; g.lineWidth = lw; g.beginPath(); g.arc(f.point.x * w, f.point.y * hh, w * 0.11, 0, Math.PI * 2); g.stroke(); }
  if (f.box0 && f.box1) {
    const [a, b] = [f.box0, f.box1].map((x) => [x[0] * w, x[1] * hh, x[2] * w, x[3] * hh]);
    g.lineWidth = lw * 0.6; g.setLineDash([lw * 2, lw * 1.4]); g.strokeStyle = '#F6EADC'; g.strokeRect(...a); g.setLineDash([]);
    g.lineWidth = lw; g.strokeStyle = '#FD902A'; g.strokeRect(...b);
    // the arrow runs from the edge of the old box to the edge of the new one, so it never covers the words
    const c1 = [a[0] + a[2] / 2, a[1] + a[3] / 2], c2 = [b[0] + b[2] / 2, b[1] + b[3] / 2], D = Math.hypot(c2[0] - c1[0], c2[1] - c1[1]) || 1;
    const u = [(c2[0] - c1[0]) / D, (c2[1] - c1[1]) / D];
    const out = (bx) => Math.min(Math.abs(u[0]) > 1e-6 ? bx[2] / 2 / Math.abs(u[0]) : Infinity, Math.abs(u[1]) > 1e-6 ? bx[3] / 2 / Math.abs(u[1]) : Infinity) + lw;
    const s1 = out(a), s2 = out(b);
    const p1 = [c1[0] + u[0] * s1, c1[1] + u[1] * s1], p2 = [c2[0] - u[0] * s2, c2[1] - u[1] * s2], L = D - s1 - s2;
    if (L > w * 0.04) {
      const ang = Math.atan2(u[1], u[0]), hd = Math.min(L * 0.35, w * 0.05);
      g.beginPath(); g.moveTo(...p1); g.lineTo(...p2); g.lineTo(p2[0] - hd * Math.cos(ang - 0.45), p2[1] - hd * Math.sin(ang - 0.45)); g.moveTo(...p2); g.lineTo(p2[0] - hd * Math.cos(ang + 0.45), p2[1] - hd * Math.sin(ang + 0.45)); g.stroke();
    }
  }
  if (f.zoom) {
    const z = [f.zoom.x * w, f.zoom.y * hh, f.zoom.w * w, f.zoom.h * hh];
    g.fillStyle = 'rgba(15,13,26,.55)'; g.fillRect(0, 0, w, z[1]); g.fillRect(0, z[1] + z[3], w, hh - z[1] - z[3]); g.fillRect(0, z[1], z[0], z[3]); g.fillRect(z[0] + z[2], z[1], w - z[0] - z[2], z[3]);
    g.lineWidth = lw; g.strokeStyle = '#FD902A'; g.strokeRect(...z);
  }
  const blob = await new Promise((r) => c.toBlob(r, 'image/png'));
  await chain;
  const r = await api(`/p/${R.p.id}/snap?fix=${f.id}`, { method: 'POST', raw: blob, type: 'image/png' });
  R.p.rev = r.rev; const ff = R.p.fixes.find((x) => x.id === f.id); if (ff) ff.snap = r.snap;
  if (R.tab === 'claude') renderPanel();
}

// "What to do with this video": the request for a video the user uploaded themselves.
const ASKS = ['לחתוך לרילס קצר', 'להוסיף כתוביות', 'להוסיף מוזיקה', 'להוריד היסוסים ושתיקות', 'להוסיף כותרת בפתיחה', 'להוסיף את הלוגו שלי בסוף', 'לשפר צבעים ותאורה'];
function briefSheet() {
  if (locked()) return;
  pause();
  const scrim = h('<div class="scrim"></div>');
  const box = h(`<div class="sheet gut" role="dialog" aria-modal="true" aria-label="מה לעשות עם הסרטון"><h2>מה לעשות עם הסרטון?</h2>
    <input class="field" id="btitle" placeholder="שם לסרטון (לא חובה)" value="${esc(R.p.title)}">
    <div class="types wrap">${ASKS.map((a) => `<button data-ask="${esc(a)}">${esc(a)}</button>`).join('')}</div>
    <textarea class="field" id="btext" placeholder="כתוב במילים שלך מה אתה רוצה. למשל: רילס של 30 שניות, אנרגטי, עם הקטע הכי חזק בהתחלה">${esc(R.p.free || '')}</textarea>
    <p class="hint">אפשר גם לסגור, לעצור על רגעים בסרטון ולהוסיף הערות עליהם. הכול נשלח לקלוד יחד.</p>
    <div class="acts"><button class="primary" id="ok">שמור</button><button class="secondary" id="cancel">ביטול</button></div></div>`);
  const ta = $('#btext', box);
  const lines = () => ta.value.split('\n').map((l) => l.trim()).filter(Boolean);
  const sync = () => { const L = lines(); $$('[data-ask]', box).forEach((b) => b.setAttribute('aria-pressed', String(L.includes(b.dataset.ask)))); };
  $$('[data-ask]', box).forEach((b) => { b.onclick = () => {
    const L = lines(); const a = b.dataset.ask;
    ta.value = (L.includes(a) ? L.filter((l) => l !== a) : [...L, a]).join('\n') + (L.includes(a) ? '' : '\n');
    sync(); ta.focus(); ta.setSelectionRange(ta.value.length, ta.value.length);
  }; });
  ta.oninput = sync;
  const close = () => { scrim.remove(); box.remove(); };
  scrim.onclick = close; $('#cancel', box).onclick = close;
  $('#ok', box).onclick = async () => {
    R.p.free = ta.value.trim(); const t = $('#btitle', box).value.trim(); if (t) R.p.title = t;
    close(); await save(['free', 'title']); renderAll();
    if (R.p.free) toast('נשמר. כשתסיים, לחץ "שלח לקלוד".');
  };
  document.body.append(scrim, box);
  sync();
  setTimeout(() => ta.focus(), 30);
}

function freeSheet() {
  if (locked()) return;
  if (isFresh()) return briefSheet();
  pause();
  const scrim = h('<div class="scrim"></div>');
  const box = h(`<div class="sheet gut" role="dialog" aria-modal="true" aria-label="כתיבה חופשית"><h2>כתיבה חופשית</h2>
    <p class="hint">כל מה שבא לך להגיד לקלוד על הסרטון. זה נשלח יחד עם התיקונים.</p>
    <textarea class="field" id="freetext" placeholder="למשל: בסוף להוסיף את הלוגו שלי, והאווירה צריכה להיות יותר אנרגטית">${esc(R.p.free || '')}</textarea>
    <div class="acts"><button class="primary" id="ok">שמור</button><button class="secondary" id="cancel">ביטול</button></div></div>`);
  const close = () => { scrim.remove(); box.remove(); };
  scrim.onclick = close; $('#cancel', box).onclick = close;
  $('#ok', box).onclick = async () => { R.p.free = $('#freetext', box).value; close(); await save(['free']); renderAll(); if (R.p.free.trim()) toast('נשמר. יישלח לקלוד יחד עם התיקונים.'); };
  document.body.append(scrim, box);
  setTimeout(() => $('#freetext', box).focus(), 30);
}

/* captions tab */
function panelCaps(panel) {
  const caps = R.p.caps;
  const texts = (curVer()?.texts || []).filter((x) => !x.kind || x.kind === 'text'); // a logo or sticker can be moved, but has no words to fix
  if (!caps.length && !texts.length) {
    panel.innerHTML = `<div class="empty"><b>אין טקסט לתיקון בסרטון הזה</b><span>אם יש טקסט שצרוב בתמונה, מבקשים מקלוד בלשונית "לקלוד": עוצרים עליו, לוחצים "+ תיקון" ובוחרים "לשנות טקסט".</span></div>`;
    return;
  }
  const st = S.settings.captions;
  const names = { clean: 'נקי', box: 'עם רקע', word: 'מילה מודגשת', center: 'גדול באמצע' };
  const textFix = (x) => R.p.fixes.find((f) => f.kind === 'text' && f.textId === x.id && f.version === R.p.current && f.status !== 'done');
  let html = '';
  if (caps.length) {
    html += `<div class="sec-h"><span>כתוביות</span><span class="hint">מתקנים בעצמך, מיד</span></div>
    <p class="hint">לוחצים על שורה ומתקנים. השינוי מופיע בסרטון מיד, בלי לחכות לקלוד. <a class="link" href="#/settings">עיצוב: ${names[st.preset] || 'נקי'}</a></p>
    <p class="hint">${coarse() ? 'רוצה אותן במקום אחר? גוררים את הכתוביות על הסרטון, ובשתי אצבעות מגדילים או מקטינים.' : 'רוצה אותן במקום אחר? גוררים את הכתוביות על הסרטון. הנקודה הכתומה בפינה, או Ctrl + גלגלת, מגדילה ומקטינה.'}${R.p.capPos ? ' <button class="link" id="capReset">להחזיר למקום הרגיל</button>' : ''}</p>
    ${caps.map((c, i) => `<div class="cl" data-i="${i}"><span class="t ltr">${fmt(c.s)}</span><input id="cap${i}" data-i="${i}" value="${esc(c.x)}" aria-label="כתובית בשנייה ${fmt(c.s)}" ${locked() ? 'disabled' : ''}><span>${c.x !== c.orig ? '<span class="fixed">תוקן</span>' : ''}</span></div>${R.glSug && R.glSug.i === i ? `<div class="gl">להוסיף <b>${esc(R.glSug.right)}</b> למילון, במקום <b>${esc(R.glSug.wrong)}</b>? <button id="glok">הוסף</button><button class="link" id="glno">לא</button></div>` : ''}`).join('')}`;
  }
  if (texts.length) {
    html += `<div class="sec-h"><span>טקסט על המסך</span><span class="hint">קלוד מתקן</span></div>
    <p class="hint">כותרות, מחירים וכיתובים שהם חלק מהעיצוב. מתקנים את המילים כאן, וקלוד מחליף אותן בדיוק בגרסה הבאה.${texts.some((x) => x.box) ? ' אפשר גם לגרור אותם על הסרטון למקום אחר, וקלוד יזיז.' : ''}</p>
    ${texts.filter((x) => !x.kind || x.kind === 'text').map((x) => { const f = textFix(x); return `<div class="cl tx" data-tid="${esc(x.id)}" data-s="${x.s}" data-e="${x.e}"><span class="t ltr">${fmt(x.s)}</span><input id="tx-${esc(x.id)}" data-tid="${esc(x.id)}" value="${esc(f ? f.to : x.x)}" aria-label="טקסט על המסך בשנייה ${fmt(x.s)}" ${locked() || f?.status === 'sent' ? 'disabled' : ''}><span>${f ? `<span class="fixed sendtag">${f.status === 'sent' ? 'נשלח' : 'יישלח לקלוד'}</span>` : ''}</span></div>`; }).join('')}`;
  }
  panel.innerHTML = html;
  if ($('#capReset')) $('#capReset').onclick = async () => { R.p.capPos = null; R.sel = null; await save(['capPos']); renderPanel(); toast('הכתוביות חזרו למקום הרגיל'); };
  $('.cl.tx input', panel).forEach((inp) => {
    const x = texts.find((t) => t.id === inp.dataset.tid);
    inp.onfocus = () => { R.typing = true; pause(); seek(x.s + Math.min(0.3, (x.e - x.s) / 2)); };
    inp.onblur = () => { R.typing = false; };
    inp.onchange = async () => {
      const to = inp.value.trim(); let f = textFix(x);
      if (!to || to === x.x) { if (f) R.p.fixes = R.p.fixes.filter((y) => y !== f); }
      else if (f) { f.to = to; f.text = `לשנות "${x.x}" ל-"${to}"`; }
      else R.p.fixes.push({ id: nextFixId(), kind: 'text', textId: x.id, version: R.p.current, t: x.s, e: x.e, from: x.x, to, text: `לשנות "${x.x}" ל-"${to}"`, status: 'open', createdAt: Date.now() });
      await save(['fixes']); renderMarks(); renderPanel(); renderBottom();
      if (to && to !== x.x) toast('יישלח לקלוד יחד עם שאר התיקונים');
    };
  });
  $$('.cl[data-i] input', panel).forEach((inp) => {
    inp.onfocus = () => { R.typing = true; const c = R.p.caps[+inp.dataset.i]; pause(); seek(c.s + 0.05); };
    inp.onblur = () => { R.typing = false; };
    inp.oninput = () => { const c = R.p.caps[+inp.dataset.i]; c.x = inp.value; lastCapKey = ''; drawFrame(); saveSoon(['caps']); };
    inp.onchange = () => {
      const i = +inp.dataset.i, c = R.p.caps[i];
      R.glSug = oneWordChange(c.orig, c.x, i);
      renderMarks(); renderPanel();
      if (c.x !== c.orig) toast('הכתובית תוקנה. ככה היא תופיע בסרטון המוכן.');
    };
  });
  if ($('#glok')) $('#glok').onclick = async () => {
    const g = R.glSug; R.glSug = null;
    S.settings = await api('/settings', { method: 'PUT', body: { glossary: [...S.settings.glossary, { right: g.right, wrong: g.wrong }] } });
    toast('נוסף למילון. קלוד יכתוב את זה נכון מעכשיו.'); renderPanel();
  };
  if ($('#glno')) $('#glno').onclick = () => { R.glSug = null; renderPanel(); };
  drawFrame();
}
function oneWordChange(a, b, i) {
  const clean = (w) => w.replace(/[.,!?״"':;…]+/g, '');
  const A = a.split(/\s+/).filter(Boolean), B = b.split(/\s+/).filter(Boolean);
  if (A.length !== B.length) return null;
  const diff = A.map((w, k) => [clean(w), clean(B[k])]).filter(([x, y]) => x !== y);
  if (diff.length !== 1 || !diff[0][1]) return null;
  if (S.settings.glossary.some((g) => g.right === diff[0][1])) return null;
  return { i, wrong: diff[0][0], right: diff[0][1] };
}

/* voiceover tab */
function panelVO(panel) {
  const takes = R.p.takes;
  panel.innerHTML = `<div class="recwrap"><button class="recbtn${R.rec ? ' live' : ''}" id="recb" aria-label="${R.rec ? 'עצור הקלטה' : 'הקלט קריינות'}" ${locked() ? 'disabled' : ''}>${R.rec ? I.stop : I.mic}</button>
    <b id="reclbl">${R.rec ? 'מקליט… לחץ לעצירה' : `הקלט מ-<span class="ltr" id="recT">${fmt(R.v.currentTime)}</span>`}</b>
    <span class="hint">הסרטון רץ בזמן שאתה מדבר, בשקט. כדאי עם אוזניות.</span></div>
    ${takes.map((k, i) => `<div class="take"><div class="take-h"><b>קטע ${i + 1} · <span class="ltr">${fmt(k.s)}–${fmt(k.e)}</span></b>
      <button class="small" data-play="${k.id}" aria-label="נגן קטע">${I.play}</button><button class="small" data-kdel="${k.id}" aria-label="מחק קטע">${I.trash}</button></div>
      <span class="hint">מה קורה לקול המקורי בקטע הזה?</span>
      <div class="opts">${['keep', 'lower', 'mute'].map((m) => `<button data-k="${k.id}" data-m="${m}" aria-pressed="${k.mode === m}">${MODE_HE[m]}</button>`).join('')}</div>
      ${k.version && k.version !== R.p.current ? `<span class="warn">הוקלט על גרסה ${k.version}. אם קלוד הזיז דברים, כדאי להקשיב שוב.</span>` : ''}
    </div>`).join('')}`;
  $('#recb').onclick = () => (R.rec ? stopRec() : record());
  $$('[data-m]', panel).forEach((b) => { b.onclick = async () => { const k = R.p.takes.find((x) => x.id === b.dataset.k); k.mode = b.dataset.m; renderPanel(); await save(['takes']); }; });
  $$('[data-play]', panel).forEach((b) => { b.onclick = () => { const k = R.p.takes.find((x) => x.id === b.dataset.play); R.queue = null; seek(k.s); R.playUntil = k.e; R.v.play().catch(() => {}); }; });
  $$('[data-kdel]', panel).forEach((b) => { b.onclick = async () => {
    if (!(await confirmBox({ title: 'למחוק את הקטע?', text: 'ההקלטה תימחק ולא תיכנס לסרטון.', yes: 'למחוק' }))) return;
    R.p.takes = R.p.takes.filter((x) => x.id !== b.dataset.kdel); await save(['takes']); renderAll(); toast('הקטע נמחק');
  }; });
}

async function record() {
  if (locked() || R.rec) return;
  pause();
  let stream;
  try { stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true } }); }
  catch { toast('אין גישה למיקרופון. צריך לאשר את המיקרופון בדפדפן ולנסות שוב.', 4000); return; }
  const mime = ['audio/webm;codecs=opus', 'audio/mp4', 'audio/webm'].find((m) => window.MediaRecorder && MediaRecorder.isTypeSupported(m)) || '';
  const cnt = $('#count'); cnt.hidden = false;
  for (const n of [3, 2, 1]) { cnt.textContent = n; await new Promise((r) => setTimeout(r, 650)); }
  cnt.hidden = true;
  const mr = new MediaRecorder(stream, mime ? { mimeType: mime } : {});
  const chunks = [];
  mr.ondataavailable = (e) => { if (e.data.size) chunks.push(e.data); };
  R.rec = { mr, chunks, stream, s: R.v.currentTime, mime: mr.mimeType || mime || 'audio/webm' };
  mr.start(250);
  R.v.play().catch(() => {});
  $('#recbadge').hidden = false;
  renderPanel();
}
function cancelRec() { try { R.rec.mr.stop(); } catch {} R.rec.stream.getTracks().forEach((t) => t.stop()); R.rec = null; }
async function stopRec() {
  const rec = R.rec; if (!rec) return;
  R.v.pause();
  const e = R.v.currentTime;
  R.rec = null; $('#recbadge').hidden = true;
  await new Promise((resolve) => { rec.mr.onstop = resolve; rec.mr.stop(); });
  rec.stream.getTracks().forEach((t) => t.stop());
  renderPanel();
  if (e - rec.s < 0.3) { toast('ההקלטה קצרה מדי'); return; }
  const blob = new Blob(rec.chunks, { type: rec.mime });
  try {
    await chain;
    const np = await api(`/p/${R.p.id}/take?s=${rec.s.toFixed(2)}&e=${e.toFixed(2)}`, { method: 'POST', raw: blob, type: rec.mime.split(';')[0] });
    R.p = np; renderAll(); toast('הקריינות נשמרה. היא תיכנס לסרטון המוכן.');
  } catch (err) { toast(err.message); }
}

/* bottom bar */
function renderBottom() {
  const b = $('#bottom'); const n = openCount();
  if (locked()) { b.innerHTML = `<button class="primary" disabled>${isFresh() ? 'קלוד עורך…' : 'קלוד מתקן…'}</button>`; return; }
  if (R.p.status === 'ready' && R.p.ready && !n) {
    b.innerHTML = `<button class="primary" id="toReady">לסרטון המוכן</button>`;
    $('#toReady').onclick = () => { location.hash = `#/p/${R.p.id}/ready`; };
    return;
  }
  // One button at a time: anything waiting for Claude → "שלח לקלוד". Nothing → the video is done.
  if (n) {
    b.innerHTML = `<button class="primary" id="send">שלח לקלוד${n > 1 ? ` · ${n} תיקונים` : ''}</button>`;
    $('#send').onclick = sendToClaude;
  } else if (isFresh()) {
    b.innerHTML = `<button class="primary" id="brief2">${I.pen}כתוב מה לעשות עם הסרטון</button>`;
    $('#brief2').onclick = briefSheet;
  } else {
    b.innerHTML = `<button class="primary" id="ready">הסרטון מוכן</button>`;
    $('#ready').onclick = goReady;
  }
}
async function sendToClaude() {
  await chain;
  const fresh = isFresh();
  try {
    R.p = await api(`/p/${R.p.id}/send`, { method: 'POST' }); renderAll();
    toast(fresh ? 'נשלח. עכשיו כתוב לקלוד בצ\'אט: "עבור על התיקונים", והוא יתחיל לערוך.' : 'נשלח לקלוד. החדר יתעדכן לבד כשהגרסה החדשה מוכנה.', 5000);
  }
  catch (e) { toast(e.message); }
}
async function goReady() {
  const n = openCount();
  if (n && !(await confirmBox({ title: `יש ${n} ${n === 1 ? 'תיקון' : 'תיקונים'} שלא נשלחו לקלוד`, text: 'אם תמשיך, הם לא יגיעו לקלוד. להוריד את הסרטון בלי התיקונים האלה?', yes: 'להוריד בכל זאת' }))) return;
  await chain;
  location.hash = `#/p/${R.p.id}/ready`;
}

/* =====================================================================
   READY: one finished video
   ===================================================================== */
async function renderReady(id) {
  let p; try { p = await api('/p/' + id); } catch { location.hash = '#/'; return; }
  const v = p.versions.find((x) => x.n === p.current);
  const root = $('#root');
  root.innerHTML = `<div class="ready gut" style="--ar:${v.width}/${v.height}">
    <div class="media"><video id="final" controls playsinline hidden></video><img id="poster" src="/media/p/${p.id}/${esc(v.thumb || '')}" alt="" style="width:100%;border-radius:14px"></div>
    <div class="col">
      <button class="link" id="back" style="justify-self:start">חזרה לעריכה</button>
      <h1 id="h">מחבר את הסרטון</h1>
      <p class="hint" id="sub">הסרטון של קלוד, הכתוביות והקריינות שלך הופכים לקובץ אחד.</p>
      <div class="bar" id="bar"><i></i></div>
      <div class="acts" id="acts" hidden></div>
      <p class="hint" id="where" hidden></p>
    </div></div>`;
  $('#back').onclick = () => { location.hash = '#/p/' + id; };
  let stop = false; cleanup = () => { stop = true; };
  const show = (pp) => {
    const file = pp.ready.file;
    const url = '/media/ready/' + encodeURIComponent(file);
    $('#poster').hidden = true; const fv = $('#final'); fv.hidden = false; fv.src = url;
    $('#h').textContent = 'הסרטון מוכן';
    $('#sub').textContent = pp.title;
    $('#bar').hidden = true;
    const acts = $('#acts'); acts.hidden = false;
    acts.innerHTML = `<a class="primary" href="${url}" download="${esc(file)}">${I.dl}הורד</a>
      <button class="secondary" id="reveal">${I.folder}פתח את התיקייה</button>
      ${navigator.canShare ? `<button class="secondary" id="share">${I.share}שתף</button>` : ''}`;
    $('#reveal').onclick = () => api(`/p/${id}/reveal`, { method: 'POST' }).catch((e) => toast(e.message));
    if ($('#share')) $('#share').onclick = async () => {
      try {
        const blob = await (await fetch(url)).blob();
        const f = new File([blob], file, { type: 'video/mp4' });
        if (navigator.canShare({ files: [f] })) await navigator.share({ files: [f], title: pp.title });
        else toast('המחשב הזה לא יודע לשתף קבצים. אפשר להוריד ולשתף מהתיקייה.');
      } catch (e) { if (e.name !== 'AbortError') toast('השיתוף לא עבד. אפשר להוריד ולשתף מהתיקייה.'); }
    };
    const w = $('#where'); w.hidden = false; w.innerHTML = `נשמר גם בתיקייה <b>חדר עריכה › מוכנים</b> בשם <b>${esc(file)}</b>.`;
  };
  if (p.status === 'ready' && p.ready?.file) return show(p);
  try { await api(`/p/${id}/export`, { method: 'POST' }); } catch (e) { $('#h').textContent = 'משהו לא עבד'; $('#sub').textContent = e.message; return; }
  for (;;) {
    if (stop) return;
    await new Promise((r) => setTimeout(r, 600));
    let st; try { st = await api(`/p/${id}/export`); } catch { continue; }
    $('#bar i').style.width = Math.round((st.progress || 0) * 100) + '%';
    if (st.state === 'done') { const np = await api('/p/' + id); return show(np); }
    if (st.state === 'error') { $('#h').textContent = 'החיבור לא הצליח'; $('#sub').textContent = 'תגיד לקלוד: "הסרטון המוכן בחדר עריכה לא נוצר", והוא יבדוק מה קרה.'; console.error(st.error); return; }
  }
}

/* =====================================================================
   SETTINGS (one-time wizard, or the full page)
   ===================================================================== */
const FONTS = [
  ['Assistant', 800], ['Heebo', 800], ['Rubik', 700], ['Noto Sans Hebrew', 800], ['Secular One', 400], ['Suez One', 400],
  ['Varela Round', 400], ['Frank Ruhl Libre', 700], ['Karantina', 700], ['Amatic SC', 700], ['IBM Plex Sans Hebrew', 700], ['Alef', 700],
];
let previewFontsLoaded = false;
function loadPreviewFonts() {
  if (previewFontsLoaded) return; previewFontsLoaded = true;
  const fam = FONTS.filter(([f]) => f !== 'Assistant').map(([f, w]) => `family=${encodeURIComponent(f).replace(/%20/g, '+')}:wght@${w}`).join('&');
  document.head.append(h(`<link rel="stylesheet" href="https://fonts.googleapis.com/css2?${fam}&display=swap">`));
}

function renderSettings(wizard, next) {
  loadPreviewFonts();
  let step = 0;
  const root = $('#root');
  const titles = ['הלוגו והצבעים שלך', 'פונטים', 'איך ייראו הכתוביות?', 'סגנון העריכה שלך', 'כללים קבועים ומילון'];
  const builders = [secLogo, secFonts, secCaps, secEditing, secRules];
  const putS = async (patch) => { S.settings = await api('/settings', { method: 'PUT', body: patch }); return S.settings; };

  function draw() {
    if (wizard) {
      root.innerHTML = `<div class="set-page gut">
        <div class="set-top"><h1>בוא נכיר את המותג שלך</h1><button class="link" id="skipAll">דלג על הכל</button></div>
        <span class="steps">שלב ${step + 1} מתוך 5 · פעם אחת, ואפשר לשנות אחר כך</span>
        <div class="prog">${[0, 1, 2, 3, 4].map((i) => `<i class="${i <= step ? 'on' : ''}"></i>`).join('')}</div>
        <div id="sec"></div></div>
        <div class="wiz-bottom gut"><div class="in"><button class="primary" id="next">${step === 4 ? 'סיימתי' : 'הבא'}</button>${step > 0 ? '<button class="secondary" id="prev">הקודם</button>' : ''}<button class="secondary" id="skip">דלג</button></div></div>`;
      $('#sec').append(builders[step](titles[step]));
      $('#skipAll').onclick = finish;
      $('#next').onclick = () => (step === 4 ? finish() : (step++, draw(), scrollTo(0, 0)));
      $('#skip').onclick = () => (step === 4 ? finish() : (step++, draw(), scrollTo(0, 0)));
      if ($('#prev')) $('#prev').onclick = () => { step--; draw(); scrollTo(0, 0); };
    } else {
      root.innerHTML = `<div class="set-page gut"><div class="set-top"><button class="ib" id="back" aria-label="חזרה">${I.back}</button><h1>הגדרות</h1></div>
        <p class="hint">קלוד קורא את ההגדרות לפני כל עריכה. כל שינוי נשמר מיד.</p><div id="secs" style="display:grid;gap:16px"></div></div>`;
      $('#back').onclick = () => history.length > 1 ? history.back() : (location.hash = '#/');
      builders.forEach((b, i) => $('#secs').append(b(titles[i])));
    }
  }
  async function finish() {
    try { sessionStorage.setItem('heder-skip', '1'); } catch {}
    await putS({ setupDone: true });
    location.hash = next || '#/';
  }

  function secLogo(title) {
    const s = S.settings;
    const el = h(`<section class="sect"><h2>${title}</h2>
      <p class="hint">מעלים לוגו, והחדר שולף ממנו את הצבעים. אפשר לשנות כל צבע.</p>
      <div class="logo-row"><div class="logo-box" id="logoBox">${s.logo ? '' : 'אין לוגו'}</div>
        <label class="secondary" style="cursor:pointer">העלה לוגו<input type="file" accept="image/*" id="logoIn" hidden></label></div>
      <h3>צבעי המותג</h3>
      <div class="swatches">${s.colors.map((c, i) => `<label class="sw"><input type="color" value="${esc(c)}" data-i="${i}" aria-label="צבע ${i + 1}">${i === 0 ? 'ראשי' : 'צבע ' + (i + 1)}</label>`).join('')}</div>
      <p class="hint">הצבע הראשי משמש גם להדגשה בכתוביות.</p></section>`);
    const box = $('#logoBox', el);
    if (s.logo) box.style.backgroundImage = `url("/media/assets/${encodeURIComponent(s.logo)}")`;
    $('#logoIn', el).onchange = async (e) => {
      const file = e.target.files[0]; if (!file) return;
      try {
        await api('/settings/logo', { method: 'POST', raw: file, type: file.type || 'image/png' });
        const colors = await colorsFromImage(URL.createObjectURL(file));
        const st = await putS(colors.length ? { colors: [...colors, ...S.settings.colors].slice(0, 4), captions: { ...S.settings.captions, accent: colors[0] } } : {});
        box.textContent = ''; box.style.backgroundImage = `url("/media/assets/${encodeURIComponent(st.logo)}")`;
        $$('.sw input', el).forEach((inp, i) => { inp.value = st.colors[i]; });
        toast('הלוגו נשמר, והצבעים נשלפו ממנו');
      } catch (err) { toast(err.message); }
    };
    $$('.sw input', el).forEach((inp) => { inp.onchange = async () => {
      const colors = [...S.settings.colors]; colors[+inp.dataset.i] = inp.value;
      await putS({ colors, captions: { ...S.settings.captions, accent: colors[0] } });
    }; });
    return el;
  }

  function secFonts(title) {
    const s = S.settings;
    const cur = s.fonts.captions;
    const el = h(`<section class="sect"><h2>${title}</h2>
      <h3>פונט לכתוביות</h3>
      <div class="fonts">${FONTS.map(([f, w]) => `<button class="fontc" data-f="${esc(f)}" data-w="${w}" aria-pressed="${cur.family === f && cur.source !== 'upload'}"><span class="s" style="font-family:'${esc(f)}',Assistant;font-weight:${w}">ככה ייראו הכתוביות</span><small>${esc(f)}</small></button>`).join('')}</div>
      <div class="logo-row"><label class="secondary" style="cursor:pointer">העלה פונט של המותג<input type="file" accept=".ttf,.otf" id="fontIn" hidden></label>
        <span class="hint" id="fontNote">${cur.source === 'upload' ? 'בשימוש: הפונט שהעלית, ' + esc(cur.family) : ''}</span></div>
      <h3>פונט לכותרות בסרטונים</h3>
      <select class="field" id="titleFont">${FONTS.map(([f, w]) => `<option value="${esc(f)}|${w}" ${s.fonts.titles.family === f ? 'selected' : ''}>${esc(f)}</option>`).join('')}</select>
      <p class="hint">הפונט של החדר עצמו נשאר תמיד Assistant. הבחירה כאן היא לסרטונים שלך.</p></section>`);
    $$('.fontc', el).forEach((b) => { b.onclick = async () => {
      $$('.fontc', el).forEach((x) => x.setAttribute('aria-pressed', x === b));
      $('#fontNote', el).textContent = b.dataset.f === 'Assistant' ? '' : 'מוריד את הפונט…';
      try {
        S.settings = await api('/settings/font', { method: 'POST', body: { which: 'captions', family: b.dataset.f, weight: +b.dataset.w } });
        await ensureCapFont(S.settings); $('#fontNote', el).textContent = '';
        toast('הפונט נשמר לכתוביות');
      } catch (e) { $('#fontNote', el).textContent = ''; toast(e.message, 4000); }
    }; });
    $('#fontIn', el).onchange = async (e) => {
      const file = e.target.files[0]; if (!file) return;
      try {
        S.settings = await api(`/settings/font-upload?which=captions&name=${encodeURIComponent(file.name)}`, { method: 'POST', raw: file, type: 'font/ttf' });
        await ensureCapFont(S.settings);
        $$('.fontc', el).forEach((x) => x.setAttribute('aria-pressed', 'false'));
        $('#fontNote', el).textContent = 'בשימוש: הפונט שהעלית, ' + S.settings.fonts.captions.family;
        toast('הפונט שלך נשמר');
      } catch (err) { toast(err.message, 4000); }
    };
    $('#titleFont', el).onchange = async (e) => {
      const [family, w] = e.target.value.split('|');
      try { S.settings = await api('/settings/font', { method: 'POST', body: { which: 'titles', family, weight: +w } }); toast('נשמר'); } catch (err) { toast(err.message); }
    };
    return el;
  }

  function secCaps(title) {
    const s = S.settings;
    const st = { ...s.captions };
    const bg = S.projects[0]?.thumb ? `/media/p/${S.projects[0].id}/${S.projects[0].thumb}` : '';
    const el = h(`<section class="sect"><h2>${title}</h2><div class="set-grid"><div style="display:grid;gap:14px">
      <div><div class="opt-label">סגנון</div><div class="chips" data-k="preset">${[['clean', 'נקי'], ['box', 'עם רקע'], ['word', 'מילה מודגשת'], ['center', 'גדול באמצע']].map(([k, n]) => `<button data-v="${k}">${n}</button>`).join('')}</div></div>
      <div><div class="opt-label">גודל</div><div class="chips" data-k="size">${[['s', 'קטן'], ['m', 'בינוני'], ['l', 'גדול']].map(([k, n]) => `<button data-v="${k}">${n}</button>`).join('')}</div></div>
      <div><div class="opt-label">מיקום</div><div class="chips" data-k="position">${[['top', 'למעלה'], ['middle', 'באמצע'], ['bottom', 'למטה']].map(([k, n]) => `<button data-v="${k}">${n}</button>`).join('')}</div></div>
      <p class="hint">למטה, מעל הכיתוב של אינסטגרם וטיקטוק, זה המקום הבטוח לרוב הסרטונים.</p></div>
      <div class="preview">${bg ? `<img src="${bg}" alt="">` : ''}<div class="cap" id="pcap"></div></div></div></section>`);
    const paint = () => {
      for (const grp of $$('[data-k]', el)) for (const b of $$('button', grp)) b.setAttribute('aria-pressed', String(st[grp.dataset.k] === b.dataset.v));
      const tmp = { ...S.settings, captions: st };
      styleCap($('#pcap', el), tmp);
      $('#pcap', el).innerHTML = capInner({ s: 0, e: 3, x: 'ככה ייראו הכתוביות שלך' }, 0.8, tmp);
    };
    for (const grp of $$('[data-k]', el)) for (const b of $$('button', grp)) b.onclick = async () => { st[grp.dataset.k] = b.dataset.v; paint(); await putS({ captions: st }); };
    paint();
    return el;
  }

  function secEditing(title) {
    const e = structuredClone(S.settings.editing);
    const el = h(`<section class="sect"><h2>${title}</h2>
      <div><div class="opt-label">קצב</div><div class="chips" data-k="pace">${[['fast', 'מהיר'], ['calm', 'רגוע'], ['any', 'לא משנה לי']].map(([k, n]) => `<button data-v="${k}">${n}</button>`).join('')}</div></div>
      <div><div class="opt-label">מוזיקה</div><div class="chips" data-k="music">${[['energetic', 'אנרגטית'], ['calm', 'רגועה'], ['none', 'בלי מוזיקה'], ['any', 'לא משנה לי']].map(([k, n]) => `<button data-v="${k}">${n}</button>`).join('')}</div></div>
      <label class="check"><input type="checkbox" id="fill" ${e.cutFillers ? 'checked' : ''}>להוריד "אממ", היסוסים ושתיקות ארוכות</label>
      <div class="opt-label">מה יופיע בסוף כל סרטון</div>
      <label class="check"><input type="checkbox" id="endLogo" ${e.endCard?.logo ? 'checked' : ''}>הלוגו שלי</label>
      <input class="field" id="endText" placeholder="משפט קבוע (לא חובה). למשל: עקבו לעוד טיפים" value="${esc(e.endCard?.text || '')}"></section>`);
    const paint = () => { for (const grp of $$('[data-k]', el)) for (const b of $$('button', grp)) b.setAttribute('aria-pressed', String(e[grp.dataset.k] === b.dataset.v)); };
    for (const grp of $$('[data-k]', el)) for (const b of $$('button', grp)) b.onclick = async () => { e[grp.dataset.k] = b.dataset.v; paint(); await putS({ editing: e }); };
    $('#fill', el).onchange = async (ev) => { e.cutFillers = ev.target.checked; await putS({ editing: e }); };
    $('#endLogo', el).onchange = async (ev) => { e.endCard = { ...e.endCard, logo: ev.target.checked }; await putS({ editing: e }); };
    $('#endText', el).onchange = async (ev) => { e.endCard = { ...e.endCard, text: ev.target.value.trim() }; await putS({ editing: e }); };
    paint();
    return el;
  }

  function secRules(title) {
    const el = h(`<section class="sect"><h2>${title}</h2>
      <div id="sugg" style="display:grid;gap:8px"></div>
      <h3>כללים שקלוד שומר בכל סרטון</h3>
      <div class="lst" id="rules"></div>
      <div class="addrow"><input class="field" id="ruleIn" placeholder="למשל: אף פעם לא לכסות את הפנים"><button class="secondary" id="ruleAdd">הוסף</button></div>
      <h3>מילון: שמות ומילים שהכתוביות טועות בהם</h3>
      <div class="lst" id="gls"></div>
      <div class="addrow"><input class="field" id="glRight" placeholder="איך נכון לכתוב"><input class="field" id="glWrong" placeholder="במקום (לא חובה)"><button class="secondary" id="glAdd">הוסף</button></div></section>`);
    const paint = () => {
      const s = S.settings;
      $('#sugg', el).innerHTML = suggestionsHTML(); bindSuggestionsSettings();
      $('#rules', el).innerHTML = s.rules.length ? s.rules.map((r, i) => `<div class="rowi"><span>${esc(r)}</span><button class="small" data-r="${i}" aria-label="מחק כלל">${I.trash}</button></div>`).join('') : '<p class="hint">עוד אין כללים.</p>';
      $('#gls', el).innerHTML = s.glossary.length ? s.glossary.map((g, i) => `<div class="rowi"><span><b>${esc(g.right)}</b>${g.wrong ? ` <span class="muted">במקום ${esc(g.wrong)}</span>` : ''}</span><button class="small" data-g="${i}" aria-label="מחק מהמילון">${I.trash}</button></div>`).join('') : '<p class="hint">המילון ריק.</p>';
      $$('[data-r]', el).forEach((b) => { b.onclick = async () => { await putS({ rules: S.settings.rules.filter((_, i) => i !== +b.dataset.r) }); paint(); }; });
      $$('[data-g]', el).forEach((b) => { b.onclick = async () => { await putS({ glossary: S.settings.glossary.filter((_, i) => i !== +b.dataset.g) }); paint(); }; });
    };
    function bindSuggestionsSettings() {
      $$('[data-ok]', el).forEach((b) => { b.onclick = async () => { await acceptSuggestionS(b.dataset.ok, true); paint(); }; });
      $$('[data-no]', el).forEach((b) => { b.onclick = async () => { await acceptSuggestionS(b.dataset.no, false); paint(); }; });
    }
    $('#ruleAdd', el).onclick = async () => { const v = $('#ruleIn', el).value.trim(); if (!v) return; await putS({ rules: [...S.settings.rules, v] }); $('#ruleIn', el).value = ''; paint(); };
    $('#ruleIn', el).onkeydown = (e) => { if (e.key === 'Enter') $('#ruleAdd', el).click(); };
    $('#glAdd', el).onclick = async () => { const r = $('#glRight', el).value.trim(); if (!r) return; await putS({ glossary: [...S.settings.glossary, { right: r, wrong: $('#glWrong', el).value.trim() }] }); $('#glRight', el).value = ''; $('#glWrong', el).value = ''; paint(); };
    paint();
    return el;
  }
  async function acceptSuggestionS(id, yes) {
    const s = S.settings; const sg = s.suggestions.find((x) => x.id === id); if (!sg) return;
    const patch = { suggestions: s.suggestions.filter((x) => x.id !== id) };
    if (yes && sg.kind === 'rule') patch.rules = [...s.rules, sg.text];
    if (yes && sg.kind === 'glossary') patch.glossary = [...s.glossary, { right: sg.right, wrong: sg.wrong || '' }];
    await putS(patch);
  }
  draw();
}

// Pull up to 3 brand colors out of a logo: skip transparent, near-white and near-black pixels, then take the most common distinct hues.
function colorsFromImage(src) {
  return new Promise((resolve) => {
    const img = new Image();
    img.onload = () => {
      const c = document.createElement('canvas'); c.width = c.height = 64;
      const g = c.getContext('2d'); g.drawImage(img, 0, 0, 64, 64);
      let data; try { data = g.getImageData(0, 0, 64, 64).data; } catch { return resolve([]); }
      const buckets = new Map();
      for (let i = 0; i < data.length; i += 4) {
        const [r, gg, b, a] = [data[i], data[i + 1], data[i + 2], data[i + 3]];
        if (a < 200) continue;
        const mx = Math.max(r, gg, b), mn = Math.min(r, gg, b);
        if (mx > 240 && mn > 225) continue; if (mx < 20) continue;
        const key = (r >> 4) + ',' + (gg >> 4) + ',' + (b >> 4);
        const e = buckets.get(key) || { n: 0, r: 0, g: 0, b: 0 }; e.n++; e.r += r; e.g += gg; e.b += b; buckets.set(key, e);
      }
      const sorted = [...buckets.values()].sort((a, b) => b.n - a.n).map((e) => [e.r / e.n, e.g / e.n, e.b / e.n]);
      const out = [];
      for (const col of sorted) { if (out.every((o) => Math.hypot(o[0] - col[0], o[1] - col[1], o[2] - col[2]) > 60)) out.push(col); if (out.length === 3) break; }
      resolve(out.map((c) => '#' + c.map((v) => Math.round(v).toString(16).padStart(2, '0')).join('')));
    };
    img.onerror = () => resolve([]);
    img.src = src;
  });
}

route();
