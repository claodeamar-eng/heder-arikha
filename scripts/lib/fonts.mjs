// Caption fonts: download a Hebrew Google font as TTF, or accept the user's own file, and read its real name for ffmpeg.
import fs from 'node:fs';
import path from 'node:path';
import { ASSETS_DIR } from './paths.mjs';

const FONT_DIR = path.join(ASSETS_DIR, 'fonts');

// Reads the "full name" (name ID 4) and family (ID 1) from a TTF/OTF file.
export function fontNames(file) {
  const b = fs.readFileSync(file);
  const num = b.readUInt16BE(4);
  let off = -1;
  for (let i = 0; i < num; i++) {
    const r = 12 + i * 16;
    if (b.toString('latin1', r, r + 4) === 'name') { off = b.readUInt32BE(r + 8); break; }
  }
  if (off < 0) return {};
  const count = b.readUInt16BE(off + 2), strOff = off + b.readUInt16BE(off + 4);
  const out = {};
  for (let i = 0; i < count; i++) {
    const r = off + 6 + i * 12;
    const platform = b.readUInt16BE(r), id = b.readUInt16BE(r + 6), len = b.readUInt16BE(r + 8), o = b.readUInt16BE(r + 10);
    if (![1, 4].includes(id) || out[id]) continue;
    const raw = b.subarray(strOff + o, strOff + o + len);
    if (platform === 3 || platform === 0) {
      let s = ''; for (let k = 0; k + 1 < raw.length; k += 2) s += String.fromCharCode(raw.readUInt16BE(k));
      out[id] = s;
    } else if (platform === 1) out[id] = raw.toString('latin1');
  }
  return { family: out[1], full: out[4] };
}

export async function downloadGoogleFont(family, weight = 700) {
  fs.mkdirSync(FONT_DIR, { recursive: true });
  const fileName = `${family.replace(/[^A-Za-z0-9]+/g, '')}-${weight}.ttf`;
  const dest = path.join(FONT_DIR, fileName);
  if (!fs.existsSync(dest)) {
    const css = await (await fetch(`https://fonts.googleapis.com/css2?family=${encodeURIComponent(family)}:wght@${weight}&subset=hebrew`, { headers: { 'User-Agent': 'curl/8' } })).text();
    const urls = [...css.matchAll(/url\((https:[^)]+)\)/g)].map((m) => m[1]);
    if (!urls.length) throw new Error('לא הצלחתי להוריד את הפונט ' + family);
    // Prefer the file whose block mentions the Hebrew range.
    const blocks = css.split('@font-face');
    const heb = blocks.find((bl) => /U\+0590/i.test(bl));
    const url = (heb && heb.match(/url\((https:[^)]+)\)/)?.[1]) || urls[0];
    const buf = Buffer.from(await (await fetch(url)).arrayBuffer());
    fs.writeFileSync(dest, buf);
  }
  const n = fontNames(dest);
  return { family, weight, file: fileName, assFamily: n.full || n.family || family, source: 'google' };
}

export function saveUploadedFont(buf, originalName) {
  fs.mkdirSync(FONT_DIR, { recursive: true });
  const ext = (path.extname(originalName || '') || '.ttf').toLowerCase();
  if (!['.ttf', '.otf'].includes(ext)) throw new Error('אפשר להעלות רק קובץ פונט מסוג TTF או OTF');
  const fileName = 'custom-' + Date.now() + ext;
  const dest = path.join(FONT_DIR, fileName);
  fs.writeFileSync(dest, buf);
  const n = fontNames(dest);
  if (!n.family) { fs.rmSync(dest, { force: true }); throw new Error('הקובץ הזה לא נראה כמו פונט תקין'); }
  return { family: n.family, weight: 400, file: fileName, assFamily: n.full || n.family, source: 'upload' };
}
