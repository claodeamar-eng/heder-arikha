// Projects and settings on disk. One folder per video project, one JSON file that both the room and Claude read.
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { PROJECTS_DIR, SETTINGS_FILE, ensureDirs, writeJsonAtomic, readJson } from './paths.mjs';
import { parseCaptionsFile, applyGlossary, toClaudeJson, parseScenesFile, parseTextsFile, normBox } from './captions.mjs';
import { probe, thumbnail, filmstrip } from './media.mjs';

export const DEFAULT_SETTINGS = {
  setupDone: false,
  logo: null,                       // file name inside assets/
  colors: ['#FD902A', '#0F0D1A', '#F6EADC', '#6B2F86'],
  fonts: {
    captions: { family: 'Assistant', weight: 800, file: null, source: 'builtin' },
    titles: { family: 'Assistant', weight: 800, file: null, source: 'builtin' },
  },
  captions: { preset: 'clean', size: 'm', position: 'bottom', color: '#FFFFFF', accent: '#FD902A' },
  editing: { pace: 'any', music: 'any', cutFillers: true, endCard: { logo: false, text: '' } },
  rules: [],
  glossary: [],                    // { right, wrong? }
  suggestions: [],                 // { id, kind: 'rule'|'glossary', text, right, wrong, from }
};

export function getSettings() {
  ensureDirs();
  const s = readJson(SETTINGS_FILE, {});
  return deepMerge(structuredClone(DEFAULT_SETTINGS), s || {});
}
export function saveSettings(patch) {
  const cur = getSettings();
  const allowed = ['setupDone', 'logo', 'colors', 'fonts', 'captions', 'editing', 'rules', 'glossary', 'suggestions'];
  for (const k of allowed) if (k in patch) cur[k] = patch[k];
  writeJsonAtomic(SETTINGS_FILE, cur);
  return cur;
}
function deepMerge(a, b) {
  for (const [k, v] of Object.entries(b)) {
    if (v && typeof v === 'object' && !Array.isArray(v) && a[k] && typeof a[k] === 'object' && !Array.isArray(a[k])) deepMerge(a[k], v);
    else a[k] = v;
  }
  return a;
}

export const projDir = (id) => path.join(PROJECTS_DIR, id);
const projFile = (id) => path.join(projDir(id), 'project.json');
const safeId = (id) => /^[a-z0-9-]{4,40}$/.test(id || '');

export function getProject(id) {
  if (!safeId(id)) return null;
  return readJson(projFile(id));
}
export function saveProject(p) {
  p.rev = (p.rev || 0) + 1;
  p.updatedAt = Date.now();
  writeJsonAtomic(projFile(p.id), p);
  return p;
}
export function listProjects() {
  ensureDirs();
  return fs.readdirSync(PROJECTS_DIR).map((id) => getProject(id)).filter(Boolean)
    .sort((a, b) => b.updatedAt - a.updatedAt);
}
export function summary(p) {
  const v = p.versions.find((x) => x.n === p.current) || p.versions.at(-1);
  return {
    id: p.id, title: p.title, status: p.status, current: p.current, versions: p.versions.length,
    updatedAt: p.updatedAt, thumb: v?.thumb, origin: p.origin || 'claude', open: p.fixes.filter((f) => f.status === 'open').length + (p.free ? 1 : 0),
    duration: v?.duration,
  };
}

function newId() {
  const d = new Date();
  return `${d.getFullYear()}${String(d.getMonth() + 1).padStart(2, '0')}${String(d.getDate()).padStart(2, '0')}-${crypto.randomBytes(3).toString('hex')}`;
}

async function importVersion(p, n, video, captionsFile, extra = {}) {
  const dir = projDir(p.id);
  const ext = (path.extname(video) || '.mp4').toLowerCase();
  const file = `v${n}${ext}`;
  fs.copyFileSync(video, path.join(dir, file));
  const meta = await probe(path.join(dir, file));
  const thumb = `v${n}.jpg`;
  try { await thumbnail(path.join(dir, file), path.join(dir, thumb), Math.min(1, meta.duration / 3)); } catch {}
  const strip = `v${n}.strip.jpg`;
  try { await filmstrip(path.join(dir, file), path.join(dir, strip), meta.duration); } catch {}
  let caps = [];
  if (captionsFile) caps = parseCaptionsFile(captionsFile);
  caps = applyGlossary(caps, getSettings().glossary);
  if (captionsFile) fs.writeFileSync(path.join(dir, `v${n}.captions.json`), JSON.stringify(toClaudeJson(caps), null, 2));
  const scenes = extra.scenes ? parseScenesFile(extra.scenes) : [];
  const texts = (extra.texts ? parseTextsFile(extra.texts) : []).map((x) => { const box = normBox(x.box, meta.width, meta.height); const { box: _b, ...rest } = x; return box ? { ...rest, box } : rest; });
  return { version: { n, file, thumb, strip: fs.existsSync(path.join(dir, strip)) ? strip : null, ...meta, source: path.resolve(video), captions: captionsFile ? `v${n}.captions.json` : null, scenes, texts, createdAt: Date.now() }, caps };
}

export async function createProject({ video, captions, title, scenes, texts, origin = 'claude' }) {
  ensureDirs();
  const id = newId();
  fs.mkdirSync(path.join(projDir(id), 'snaps'), { recursive: true });
  fs.mkdirSync(path.join(projDir(id), 'takes'), { recursive: true });
  const p = {
    id, title: title || path.basename(video, path.extname(video)), createdAt: Date.now(), updatedAt: Date.now(), rev: 0,
    status: 'waiting', round: 0, handledRound: 0, current: 1, versions: [], fixes: [], free: '', caps: [], takes: [],
    ready: null, sources: [], origin,
  };
  const { version, caps } = await importVersion(p, 1, video, captions, { scenes, texts });
  p.versions.push(version);
  if (origin === 'claude') p.sources.push(version.source);
  p.caps = caps.map((c) => ({ ...c, orig: c.x }));
  saveProject(p);
  return p;
}

// Claude delivers a new version. Corrections the user made by hand are carried over when Claude's text still has the old wording.
export async function addVersion(id, { video, captions, replies, scenes, texts }) {
  const p = getProject(id);
  if (!p) throw new Error('אין פרויקט כזה: ' + id);
  const n = p.versions.length + 1;
  const corrections = p.caps.filter((c) => c.x !== c.orig).map((c) => [c.orig, c.x]);
  const { version, caps } = await importVersion(p, n, video, captions, { scenes, texts });
  p.versions.push(version);
  p.sources.push(version.source);
  p.current = n;
  if (captions) {
    const fix = new Map(corrections);
    p.caps = caps.map((c) => (fix.has(c.x) ? { ...c, x: fix.get(c.x), orig: c.x } : { ...c, orig: c.x }));
  }
  if (replies) applyReplies(p, replies);
  for (const f of p.fixes) if (f.status === 'sent') f.status = 'done';
  p.status = 'waiting';
  p.ready = null;
  saveProject(p);
  return p;
}

export function applyReplies(p, replies) {
  for (const [key, text] of Object.entries(replies || {})) {
    if (key === 'free') { const f = p.fixes.filter((x) => x.kind === 'free').at(-1); if (f) f.reply = String(text); continue; }
    const f = p.fixes.find((x) => x.id === key);
    if (f) f.reply = String(text);
  }
}

export function nextFixId(p) {
  const nums = p.fixes.map((f) => +String(f.id).replace(/\D/g, '') || 0);
  return 'f' + (Math.max(0, ...nums) + 1);
}
