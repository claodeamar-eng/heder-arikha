// Captions: read what Claude hands over (JSON, SRT or VTT), and turn the room's captions into an ASS file for ffmpeg.
import fs from 'node:fs';

const ts = (s) => {
  const m = String(s).trim().replace(',', '.').match(/(?:(\d+):)?(\d+):(\d+(?:\.\d+)?)/);
  if (!m) return NaN;
  return (+(m[1] || 0)) * 3600 + (+m[2]) * 60 + (+m[3]);
};
const r2 = (n) => Math.round(n * 100) / 100;

export function parseCaptionsFile(file) {
  const raw = fs.readFileSync(file, 'utf8').replace(/^﻿/, '');
  const lower = file.toLowerCase();
  if (lower.endsWith('.json')) return fromJson(JSON.parse(raw));
  return fromSrtVtt(raw);
}

function fromJson(j) {
  const arr = Array.isArray(j) ? j : (j.lines || j.captions || j.segments || []);
  return arr.map((l) => {
    if (Array.isArray(l)) return { s: +l[0], e: +l[1], x: String(l[2] ?? '') };
    const words = Array.isArray(l.words) ? l.words.map((w) => Array.isArray(w)
      ? { s: +w[0], e: +w[1], w: String(w[2]) }
      : { s: +(w.start ?? w.s), e: +(w.end ?? w.e), w: String(w.text ?? w.word ?? w.w ?? '') }) : undefined;
    return { s: +(l.start ?? l.s), e: +(l.end ?? l.e), x: String(l.text ?? l.x ?? '').trim(), ...(words ? { words } : {}) };
  }).filter((l) => isFinite(l.s) && isFinite(l.e) && l.e > l.s && l.x)
    .map((l) => ({ ...l, s: r2(l.s), e: r2(l.e) }));
}

function fromSrtVtt(raw) {
  const out = [];
  for (const block of raw.split(/\r?\n\r?\n+/)) {
    const lines = block.split(/\r?\n/).filter(Boolean);
    const i = lines.findIndex((x) => x.includes('-->'));
    if (i < 0) continue;
    const [a, b] = lines[i].split('-->');
    const text = lines.slice(i + 1).join(' ').replace(/<[^>]+>/g, '').trim();
    const s = ts(a), e = ts(b.split(/\s+/).filter(Boolean)[0]);
    if (isFinite(s) && isFinite(e) && e > s && text) out.push({ s: r2(s), e: r2(e), x: text });
  }
  return out;
}

// Scenes: [{"start":0,"end":2.8,"name":"פתיחה"}, ...]  (or {"scenes":[...]})
export function parseScenesFile(file) {
  const j = JSON.parse(fs.readFileSync(file, 'utf8').replace(/^﻿/, ''));
  const arr = Array.isArray(j) ? j : (j.scenes || []);
  return arr.map((x) => ({ s: r2(+(x.start ?? x.s)), e: r2(+(x.end ?? x.e)), name: String(x.name ?? x.title ?? '').trim() }))
    .filter((x) => isFinite(x.s) && isFinite(x.e) && x.e > x.s && x.name).sort((a, b) => a.s - b.s);
}

// On-screen elements that are part of the design (titles, prices, calls to action, a logo):
// [{"id":"title","start":0.2,"end":2.8,"text":"...","box":[x,y,w,h]}]. box = where it sits, as fractions of the frame
// (or pixels, fixed later by normBox). kind "logo" / "image" / "sticker" = movable, but not a text to correct.
export function parseTextsFile(file) {
  const j = JSON.parse(fs.readFileSync(file, 'utf8').replace(/^﻿/, ''));
  const arr = Array.isArray(j) ? j : (j.texts || j.lines || j.elements || []);
  return arr.map((x, i) => {
    const o = { id: String(x.id ?? 'x' + (i + 1)), s: r2(+(x.start ?? x.s)), e: r2(+(x.end ?? x.e)), x: String(x.text ?? x.x ?? x.label ?? '').trim() };
    const b = Array.isArray(x.box) ? x.box : x.box && typeof x.box === 'object' ? [x.box.x, x.box.y, x.box.w ?? x.box.width, x.box.h ?? x.box.height] : null;
    if (b && b.length === 4 && b.every((v) => isFinite(+v)) && +b[2] > 0 && +b[3] > 0) o.box = b.map(Number);
    if (x.kind && x.kind !== 'text') o.kind = String(x.kind);
    return o;
  }).filter((x) => isFinite(x.s) && isFinite(x.e) && x.e > x.s && x.x).sort((a, b) => a.s - b.s);
}
// Boxes in pixels become fractions of the frame; anything outside the frame is clipped.
export function normBox(b, W, H) {
  if (!b) return undefined;
  let [x, y, w, h] = b;
  if (Math.max(x, y, w, h) > 1.5) { x /= W; y /= H; w /= W; h /= H; }
  const c = (v) => Math.max(0, Math.min(1, v));
  const x1 = c(x), y1 = c(y), x2 = c(x + w), y2 = c(y + h);
  if (x2 - x1 < 0.005 || y2 - y1 < 0.005) return undefined;
  return [x1, y1, x2 - x1, y2 - y1].map((v) => Math.round(v * 10000) / 10000);
}

export function toClaudeJson(caps) {
  return { lines: caps.map((c) => ({ start: c.s, end: c.e, text: c.x, ...(c.words ? { words: c.words.map((w) => ({ start: w.s, end: w.e, text: w.w })) } : {}) })) };
}

// Replace known wrong spellings from the user's dictionary.
export function applyGlossary(caps, glossary = []) {
  const pairs = glossary.filter((g) => g && g.wrong && g.right);
  if (!pairs.length) return caps;
  return caps.map((c) => {
    let x = c.x;
    for (const g of pairs) {
      // whole words only, so a short fix never changes the inside of a longer word
      const pat = g.wrong.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
      x = x.replace(new RegExp(`(?<![\\p{L}\\p{M}])${pat}(?![\\p{L}\\p{M}])`, 'gu'), g.right);
    }
    return x === c.x ? c : { ...c, x };
  });
}

// ---------- ASS ----------
const SIZE = { s: 0.036, m: 0.044, l: 0.054 };
const hex = (h, fallback = '#FFFFFF') => (/^#?[0-9a-f]{6}$/i.test(h || '') ? h.replace('#', '') : fallback.replace('#', ''));
const assColor = (h, alpha = 0) => {
  const x = hex(h);
  return '&H' + alpha.toString(16).padStart(2, '0').toUpperCase() + x.slice(4, 6) + x.slice(2, 4) + x.slice(0, 2) + '&';
};
const lum = (h) => {
  const x = hex(h); const c = [0, 2, 4].map((i) => parseInt(x.slice(i, i + 2), 16) / 255)
    .map((v) => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4));
  return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2];
};
export const textOn = (bg) => (lum(bg) > 0.4 ? '#0F0D1A' : '#FFFFFF');
const assTime = (t) => {
  t = Math.max(0, t);
  const h = Math.floor(t / 3600), m = Math.floor((t % 3600) / 60), s = Math.floor(t % 60), cs = Math.floor((t % 1) * 100 + 1e-6);
  return `${h}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}.${String(cs).padStart(2, '0')}`;
};
const esc = (s) => String(s).replace(/\\/g, '\\\\').replace(/[{}]/g, '').replace(/\n/g, '\\N');

// style = settings.captions; font = { family, bold } resolved by the caller
// Captions the user moved on the video: their center (x, y) and size (s). The text wraps inside a band around x that stays in the frame.
export const capHalf = (x) => Math.max(0.1, Math.min(0.42, x - 0.03, 0.97 - x));
export function buildAss(caps, style = {}, font = { family: 'Assistant ExtraBold', bold: false }, W = 1080, H = 1920, at = null) {
  const preset = style.preset || 'clean';
  let size = (SIZE[style.size] || SIZE.m) * H;
  if (preset === 'center') size *= 1.35;
  if (at) size *= Math.max(0.4, Math.min(3, +at.s || 1));
  const half = at ? capHalf(at.x) : 0;
  const ml = at ? Math.round((at.x - half) * W) : 0, mr = at ? Math.round((1 - at.x - half) * W) : 0;
  const lead = at ? `{\\an5\\pos(${Math.round(at.x * W)},${Math.round(at.y * H)})}` : '';
  const pos = preset === 'center' ? 'middle' : (style.position || 'bottom');
  const align = pos === 'top' ? 8 : pos === 'middle' ? 5 : 2;
  const marginV = Math.round(pos === 'top' ? H * 0.14 : pos === 'middle' ? 0 : H * 0.22);
  const accent = style.accent || '#FD902A';
  const textColor = style.color || '#FFFFFF';
  let primary = assColor(textColor), outline = assColor('#000000', 0x30), back = assColor('#000000', 0x80);
  let borderStyle = 1, outlineW = Math.max(2, size * 0.07), shadow = Math.max(1, size * 0.04);
  if (preset === 'box') {
    borderStyle = 3; primary = assColor(textOn(accent)); outline = assColor(accent); back = assColor(accent, 0xFF);
    outlineW = Math.round(size * 0.22); shadow = 0;
  }
  const lines = [
    '[Script Info]', 'ScriptType: v4.00+', `PlayResX: ${W}`, `PlayResY: ${H}`, 'WrapStyle: 0', 'ScaledBorderAndShadow: yes', '',
    '[V4+ Styles]',
    'Format: Name, Fontname, Fontsize, PrimaryColour, SecondaryColour, OutlineColour, BackColour, Bold, Italic, Underline, StrikeOut, ScaleX, ScaleY, Spacing, Angle, BorderStyle, Outline, Shadow, Alignment, MarginL, MarginR, MarginV, Encoding',
    `Style: Cap,${font.family},${Math.round(size)},${primary},${primary},${outline},${back},${font.bold ? -1 : 0},0,0,0,100,100,0,0,${borderStyle},${Math.round(outlineW)},${Math.round(shadow)},${align},${Math.round(W * 0.08)},${Math.round(W * 0.08)},${marginV},177`,
    '', '[Events]', 'Format: Layer, Start, End, Style, Name, MarginL, MarginR, MarginV, Effect, Text',
  ];
  for (const c of caps) {
    if (!c.x || !c.x.trim()) continue;
    if (preset === 'word') {
      const words = wordTimes(c);
      words.forEach((w, i) => {
        const end = i < words.length - 1 ? words[i + 1].s : c.e;
        const txt = words.map((x, j) => (j === i ? `{\\c${assColor(accent)}}${esc(x.w)}{\\c${primary}}` : esc(x.w))).join(' ');
        lines.push(`Dialogue: 0,${assTime(Math.max(c.s, w.s))},${assTime(end)},Cap,,${ml},${mr},0,,${lead}${txt}`);
      });
    } else {
      lines.push(`Dialogue: 0,${assTime(c.s)},${assTime(c.e)},Cap,,${ml},${mr},0,,${lead}${esc(c.x)}`);
    }
  }
  return lines.join('\n') + '\n';
}

// Word timings: from the line if the words still match its text, otherwise spread evenly.
export function wordTimes(c) {
  const ws = c.x.split(/\s+/).filter(Boolean);
  if (c.words && c.words.length === ws.length) return c.words.map((w, i) => ({ s: w.s, e: w.e, w: ws[i] }));
  const d = (c.e - c.s) / ws.length;
  return ws.map((w, i) => ({ s: c.s + i * d, e: c.s + (i + 1) * d, w }));
}
