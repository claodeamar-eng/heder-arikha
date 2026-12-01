// The room's local server. Listens on 127.0.0.1 only; the browser page and Claude's CLI both talk to it.
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { WEB_DIR, READY_DIR, ASSETS_DIR, DATA_DIR, SERVER_FILE, VERSION, ensureDirs, writeJsonAtomic } from './lib/paths.mjs';
import { getProject, saveProject, listProjects, summary, getSettings, saveSettings, projDir, nextFixId, createProject } from './lib/store.mjs';
import { startExport, exportStatus } from './lib/exporter.mjs';
import { downloadGoogleFont, saveUploadedFont } from './lib/fonts.mjs';
import { reveal } from './lib/media.mjs';

ensureDirs();
const MIME = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.mjs': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8', '.json': 'application/json; charset=utf-8', '.svg': 'image/svg+xml',
  '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.webp': 'image/webp', '.ttf': 'font/ttf', '.otf': 'font/otf',
  '.woff2': 'font/woff2', '.mp4': 'video/mp4', '.mov': 'video/quicktime', '.webm': 'video/webm', '.m4a': 'audio/mp4',
  '.ogg': 'audio/ogg', '.wav': 'audio/wav', '.webmanifest': 'application/manifest+json',
};

const send = (res, code, body, type = 'application/json; charset=utf-8') => {
  res.writeHead(code, { 'Content-Type': type, 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff' });
  res.end(typeof body === 'string' || Buffer.isBuffer(body) ? body : JSON.stringify(body));
};
const fail = (res, code, msg) => send(res, code, { error: msg });

function readBody(req, limit = 300 * 1024 * 1024) {
  return new Promise((resolve, reject) => {
    const chunks = []; let n = 0;
    req.on('data', (c) => { n += c.length; if (n > limit) { reject(new Error('הקובץ גדול מדי')); req.destroy(); } else chunks.push(c); });
    req.on('end', () => resolve(Buffer.concat(chunks)));
    req.on('error', reject);
  });
}
const json = async (req) => { const b = await readBody(req, 5 * 1024 * 1024); return b.length ? JSON.parse(b.toString('utf8')) : {}; };

// Files with Range support, so the video can seek.
function serveFile(req, res, file) {
  let st;
  try { st = fs.statSync(file); if (!st.isFile()) throw 0; } catch { return fail(res, 404, 'לא נמצא'); }
  const type = MIME[path.extname(file).toLowerCase()] || 'application/octet-stream';
  const range = req.headers.range && req.headers.range.match(/bytes=(\d*)-(\d*)/);
  const base = { 'Content-Type': type, 'Accept-Ranges': 'bytes', 'Cache-Control': 'no-cache', 'X-Content-Type-Options': 'nosniff' };
  if (range) {
    let start = range[1] ? +range[1] : st.size - +range[2];
    let end = range[1] && range[2] ? +range[2] : st.size - 1;
    if (!range[1]) end = st.size - 1;
    if (start >= st.size || start > end) { res.writeHead(416, { 'Content-Range': `bytes */${st.size}` }); return res.end(); }
    res.writeHead(206, { ...base, 'Content-Range': `bytes ${start}-${end}/${st.size}`, 'Content-Length': end - start + 1 });
    if (req.method === 'HEAD') return res.end();
    return fs.createReadStream(file, { start, end }).pipe(res);
  }
  res.writeHead(200, { ...base, 'Content-Length': st.size });
  if (req.method === 'HEAD') return res.end();
  fs.createReadStream(file).pipe(res);
}
const inside = (root, rel) => {
  const f = path.resolve(root, '.' + path.sep + rel);
  return f.startsWith(path.resolve(root) + path.sep) ? f : null;
};

// Fields the page may change on a project.
const EDITABLE = ['fixes', 'free', 'caps', 'takes', 'title', 'capPos'];

async function api(req, res, parts, url) {
  const [, , a, b, c, d] = parts; // '', 'api', ...
  const M = req.method;

  if (a === 'ping') return send(res, 200, { ok: true, app: 'heder-arikha', version: VERSION, pid: process.pid });
  if (a === 'state' && M === 'GET') return send(res, 200, { settings: getSettings(), projects: listProjects().map(summary) });

  if (a === 'settings') {
    if (!b && M === 'GET') return send(res, 200, getSettings());
    if (!b && M === 'PUT') return send(res, 200, saveSettings(await json(req)));
    if (b === 'logo' && M === 'POST') {
      const ext = ({ 'image/png': '.png', 'image/jpeg': '.jpg', 'image/webp': '.webp', 'image/svg+xml': '.svg' })[req.headers['content-type']] || '.png';
      const name = 'logo-' + Date.now() + ext;
      fs.writeFileSync(path.join(ASSETS_DIR, name), await readBody(req, 20 * 1024 * 1024));
      return send(res, 200, saveSettings({ logo: name }));
    }
    if (b === 'font' && M === 'POST') {
      const body = await json(req);
      const which = body.which === 'titles' ? 'titles' : 'captions';
      const s = getSettings();
      if (body.family === 'Assistant') s.fonts[which] = { family: 'Assistant', weight: body.weight || 800, file: null, source: 'builtin' };
      else s.fonts[which] = await downloadGoogleFont(body.family, body.weight || 700);
      return send(res, 200, saveSettings({ fonts: s.fonts }));
    }
    if (b === 'font-upload' && M === 'POST') {
      const which = url.searchParams.get('which') === 'titles' ? 'titles' : 'captions';
      const f = saveUploadedFont(await readBody(req, 30 * 1024 * 1024), url.searchParams.get('name') || 'font.ttf');
      const s = getSettings(); s.fonts[which] = f;
      return send(res, 200, saveSettings({ fonts: s.fonts }));
    }
  }

  // The user brings their own video (from the gallery or a folder). Streamed to disk, so big files are fine.
  if (a === 'upload' && M === 'POST') {
    const name = String(url.searchParams.get('name') || 'סרטון.mp4').replace(/[\\/:*?"<>|]+/g, ' ').trim().slice(-80) || 'video.mp4';
    const up = path.join(DATA_DIR, 'uploads'); fs.mkdirSync(up, { recursive: true });
    const tmp = path.join(up, Date.now().toString(36) + '-' + name);
    const LIMIT = 4 * 1024 ** 3; let n = 0;
    await new Promise((resolve, reject) => {
      const out = fs.createWriteStream(tmp);
      req.on('data', (c) => { n += c.length; if (n > LIMIT) { req.destroy(); out.destroy(); reject(new Error('הסרטון גדול מדי (עד 4GB)')); } });
      req.pipe(out); out.on('finish', resolve); out.on('error', reject); req.on('error', reject);
    });
    try {
      const title = String(url.searchParams.get('title') || '').trim() || name.replace(/\.[^.]+$/, '');
      const p = await createProject({ video: tmp, title, origin: 'upload' });
      return send(res, 200, p);
    } catch (e) { return fail(res, 400, 'לא הצלחתי לפתוח את הסרטון הזה. אולי הוא פגום, או בפורמט שלא נתמך.'); }
    finally { fs.rmSync(tmp, { force: true }); }
  }

  if (a === 'p' && b) {
    const p = getProject(b);
    if (!p) return fail(res, 404, 'הסרטון לא נמצא');
    if (!c && M === 'GET') return send(res, 200, p);
    if (c === 'rev' && M === 'GET') return send(res, 200, { rev: p.rev, status: p.status, current: p.current });
    if (!c && M === 'PUT') {
      const body = await json(req);
      if (body.rev != null && body.rev !== p.rev) return send(res, 409, { error: 'stale', project: p });
      if (p.status === 'sent') return fail(res, 409, 'קלוד כבר עובד על הסרטון הזה');
      for (const k of EDITABLE) if (k in body) p[k] = body[k];
      for (const f of p.fixes) if (!f.id) f.id = nextFixId(p);
      if (p.status === 'ready' && ('caps' in body || 'takes' in body || 'capPos' in body)) { p.status = 'waiting'; p.ready = null; }
      return send(res, 200, saveProject(p));
    }
    if (c === 'snap' && M === 'POST') {
      const fix = String(url.searchParams.get('fix') || '').replace(/[^a-z0-9]/gi, '');
      if (!fix) return fail(res, 400, 'חסר מספר תיקון');
      fs.mkdirSync(path.join(projDir(p.id), 'snaps'), { recursive: true });
      const name = `snaps/${fix}-${Date.now()}.png`;
      fs.writeFileSync(path.join(projDir(p.id), name), await readBody(req, 15 * 1024 * 1024));
      const f = p.fixes.find((x) => x.id === fix);
      if (f) { f.snap = name; saveProject(p); }
      return send(res, 200, { snap: name, rev: p.rev });
    }
    if (c === 'attach' && M === 'POST') {
      const fix = String(url.searchParams.get('fix') || '').replace(/[^a-z0-9]/gi, '');
      const f = p.fixes.find((x) => x.id === fix);
      if (!f) return fail(res, 400, 'קודם מוסיפים את התיקון, ואז מצרפים קובץ');
      const raw = String(url.searchParams.get('name') || 'file').replace(/[\\/:*?"<>|]+/g, ' ').trim().slice(-80) || 'file';
      fs.mkdirSync(path.join(projDir(p.id), 'attachments'), { recursive: true });
      const name = `attachments/${fix}-${Date.now().toString(36)}-${raw}`;
      fs.writeFileSync(path.join(projDir(p.id), name), await readBody(req, 200 * 1024 * 1024));
      f.files = [...(f.files || []), { file: name, name: raw }];
      return send(res, 200, saveProject(p));
    }
    if (c === 'take' && M === 'POST') {
      const s = +url.searchParams.get('s'), e = +url.searchParams.get('e');
      const ext = /mp4|aac|m4a/.test(req.headers['content-type'] || '') ? '.m4a' : /ogg/.test(req.headers['content-type'] || '') ? '.ogg' : '.webm';
      fs.mkdirSync(path.join(projDir(p.id), 'takes'), { recursive: true });
      const id = 't' + Date.now().toString(36);
      const file = `takes/${id}${ext}`;
      fs.writeFileSync(path.join(projDir(p.id), file), await readBody(req, 100 * 1024 * 1024));
      p.takes.push({ id, file, s: Math.max(0, s || 0), e: Math.max(s + 0.2, e || s + 1), mode: 'lower', gain: 1, version: p.current });
      if (p.status === 'ready') { p.status = 'waiting'; p.ready = null; }
      return send(res, 200, saveProject(p));
    }
    if (c === 'send' && M === 'POST') {
      const open = p.fixes.filter((f) => f.status === 'open');
      if (!open.length && !(p.free || '').trim()) return fail(res, 400, 'אין תיקונים לשליחה');
      p.round += 1;
      for (const f of open) { f.status = 'sent'; f.round = p.round; }
      if ((p.free || '').trim()) p.fixes.push({ id: nextFixId(p), kind: 'free', text: p.free.trim(), status: 'sent', round: p.round, createdAt: Date.now() });
      p.free = '';
      p.status = 'sent';
      p.sentAt = Date.now();
      return send(res, 200, saveProject(p));
    }
    if (c === 'export') {
      if (M === 'POST') {
        startExport(p, (file) => {
          const q = getProject(p.id);
          q.status = 'ready'; q.ready = { file, at: Date.now(), version: q.current };
          saveProject(q);
        });
        return send(res, 200, exportStatus(p.id));
      }
      return send(res, 200, exportStatus(p.id));
    }
    if (c === 'reveal' && M === 'POST') {
      if (p.ready?.file) reveal(path.join(READY_DIR, p.ready.file));
      return send(res, 200, { ok: true });
    }
    if (c === 'suggest' && d && M === 'POST') { /* reserved */ }
  }
  return fail(res, 404, 'לא נמצא');
}

const server = http.createServer(async (req, res) => {
  try {
    const host = (req.headers.host || '').split(':')[0];
    if (!['127.0.0.1', 'localhost'].includes(host)) return fail(res, 403, 'גישה רק מהמחשב הזה');
    const url = new URL(req.url, 'http://x');
    const parts = url.pathname.split('/').map(decodeURIComponent);
    if (parts[1] === 'api') {
      // Mutations need a custom header, so other websites can't post to the room.
      if (req.method !== 'GET' && req.method !== 'HEAD' && req.headers['x-heder'] !== '1') return fail(res, 403, 'בקשה לא מורשית');
      return await api(req, res, parts, url);
    }
    if (parts[1] === 'media') {
      const kind = parts[2];
      if (kind === 'p') { const dir = projDir(parts[3]); const f = inside(dir, parts.slice(4).join('/')); return f ? serveFile(req, res, f) : fail(res, 404, ''); }
      if (kind === 'ready') { const f = inside(READY_DIR, parts.slice(3).join('/')); return f ? serveFile(req, res, f) : fail(res, 404, ''); }
      if (kind === 'assets') { const f = inside(ASSETS_DIR, parts.slice(3).join('/')); return f ? serveFile(req, res, f) : fail(res, 404, ''); }
      return fail(res, 404, '');
    }
    const rel = url.pathname === '/' ? 'index.html' : url.pathname.slice(1);
    const f = inside(WEB_DIR, rel);
    if (f && fs.existsSync(f) && fs.statSync(f).isFile()) return serveFile(req, res, f);
    return serveFile(req, res, path.join(WEB_DIR, 'index.html'));
  } catch (e) {
    fail(res, 500, String(e.message || e));
  }
});

const ports = [4580, 4581, 4582, 4583, 4584, 4585];
function listen(i = 0) {
  server.once('error', (e) => { if (e.code === 'EADDRINUSE' && i < ports.length - 1) listen(i + 1); else { console.error(e); process.exit(1); } });
  server.listen(ports[i], '127.0.0.1', () => {
    writeJsonAtomic(SERVER_FILE, { port: ports[i], pid: process.pid, version: VERSION, startedAt: Date.now() });
    console.log('heder-arikha on http://127.0.0.1:' + ports[i]);
  });
}
listen();
