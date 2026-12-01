// Stop: if Claude rendered a new video in this session and never opened it in the room, remind it once.
import fs from 'node:fs';
import path from 'node:path';
import { SESSIONS_DIR, ROOT, PROJECTS_DIR, readJson, writeJsonAtomic } from './lib/paths.mjs';

const VIDEO = /\.(mp4|mov|m4v|webm)$/i;
const SKIP = new Set(['node_modules', '.git', '.cache', 'cache', 'tmp', 'temp', '__pycache__', '.venv', 'venv', 'dist', 'build']);

function registeredSources() {
  const set = new Set();
  try {
    for (const id of fs.readdirSync(PROJECTS_DIR)) {
      const p = readJson(path.join(PROJECTS_DIR, id, 'project.json'));
      for (const s of p?.sources || []) set.add(path.resolve(s).toLowerCase());
    }
  } catch {}
  return set;
}

function findNewVideos(dir, since, depth = 0, acc = [], budget = { n: 20000 }) {
  if (depth > 4 || budget.n <= 0) return acc;
  let entries = [];
  try { entries = fs.readdirSync(dir, { withFileTypes: true }); } catch { return acc; }
  for (const e of entries) {
    if (--budget.n <= 0) break;
    if (e.name.startsWith('.') || SKIP.has(e.name.toLowerCase())) continue;
    const full = path.join(dir, e.name);
    if (e.isDirectory()) { if (path.resolve(full) !== path.resolve(ROOT)) findNewVideos(full, since, depth + 1, acc, budget); }
    else if (VIDEO.test(e.name)) {
      try { const st = fs.statSync(full); if (st.mtimeMs > since && st.size > 300 * 1024) acc.push(full); } catch {}
    }
  }
  return acc;
}

let input = '';
process.stdin.on('data', (d) => { input += d; });
process.stdin.on('end', () => {
  try {
    const j = JSON.parse(input || '{}');
    if (j.stop_hook_active) return;
    const id = String(j.session_id || '').replace(/[^a-zA-Z0-9-]/g, '');
    const cwd = j.cwd || process.cwd();
    if (!id || !cwd) return;
    const file = path.join(SESSIONS_DIR, id + '.json');
    const sess = readJson(file, null) || { start: Date.now() - 2 * 3600e3, notified: [] };
    const known = registeredSources();
    const fresh = findNewVideos(cwd, sess.start)
      .filter((f) => !known.has(path.resolve(f).toLowerCase()) && !sess.notified.includes(f));
    if (!fresh.length) return;
    sess.notified.push(...fresh);
    fs.mkdirSync(SESSIONS_DIR, { recursive: true });
    writeJsonAtomic(file, sess);
    const list = fresh.slice(0, 5).map((f) => '- ' + f).join('\n');
    process.stdout.write(JSON.stringify({
      decision: 'block',
      reason: `חדר עריכה: new video files were created in this session and were not opened in the review room:\n${list}\n` +
        'If one of them is the finished video for the user, open it now with the heder-arikha skill (room.mjs open, with --captions if it has spoken captions) and wait for their feedback. ' +
        'If they are drafts or intermediate files, ignore this and finish your answer.',
    }));
  } catch {}
});
