// SessionStart: remember when this session began, so the Stop hook only looks at videos made since then.
import fs from 'node:fs';
import path from 'node:path';
import { SESSIONS_DIR } from './lib/paths.mjs';

let input = '';
process.stdin.on('data', (d) => { input += d; });
process.stdin.on('end', () => {
  try {
    const j = JSON.parse(input || '{}');
    const id = String(j.session_id || '').replace(/[^a-zA-Z0-9-]/g, '');
    if (!id) return;
    fs.mkdirSync(SESSIONS_DIR, { recursive: true });
    const file = path.join(SESSIONS_DIR, id + '.json');
    if (!fs.existsSync(file)) fs.writeFileSync(file, JSON.stringify({ start: Date.now(), notified: [] }));
    // tidy up sessions older than a week
    const week = Date.now() - 7 * 864e5;
    for (const f of fs.readdirSync(SESSIONS_DIR)) {
      const p = path.join(SESSIONS_DIR, f);
      try { if (fs.statSync(p).mtimeMs < week) fs.rmSync(p); } catch {}
    }
  } catch {}
});
