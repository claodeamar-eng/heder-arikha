// Where everything lives. User-facing files go in Documents/חדר עריכה; internal state in its hidden .data folder.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

export const PLUGIN_ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
export const WEB_DIR = path.join(PLUGIN_ROOT, 'web');
export const FONTS_DIR = path.join(PLUGIN_ROOT, 'fonts');
export const VERSION = JSON.parse(fs.readFileSync(path.join(PLUGIN_ROOT, '.claude-plugin', 'plugin.json'), 'utf8')).version || '0.0.0';

const CACHE = path.join(os.homedir(), '.heder-arikha.json');

function documentsDir() {
  try {
    const c = JSON.parse(fs.readFileSync(CACHE, 'utf8'));
    if (c.documents && fs.existsSync(c.documents)) return c.documents;
  } catch {}
  let docs = '';
  if (process.platform === 'win32') {
    try {
      docs = execFileSync('powershell.exe', ['-NoProfile', '-NonInteractive', '-Command',
        "[Console]::OutputEncoding=[Text.Encoding]::UTF8; [Environment]::GetFolderPath('MyDocuments')"],
        { encoding: 'utf8', windowsHide: true, timeout: 15000 }).trim();
    } catch {}
  }
  if (!docs || !fs.existsSync(docs)) {
    const guess = path.join(os.homedir(), 'Documents');
    docs = fs.existsSync(guess) ? guess : os.homedir();
  }
  try { fs.writeFileSync(CACHE, JSON.stringify({ documents: docs })); } catch {}
  return docs;
}

export const ROOT = process.env.HEDER_HOME || path.join(documentsDir(), 'חדר עריכה');
export const READY_DIR = path.join(ROOT, 'מוכנים');
export const DATA_DIR = path.join(ROOT, '.data');
export const PROJECTS_DIR = path.join(DATA_DIR, 'projects');
export const ASSETS_DIR = path.join(DATA_DIR, 'assets');
export const SESSIONS_DIR = path.join(DATA_DIR, 'sessions');
export const SETTINGS_FILE = path.join(DATA_DIR, 'settings.json');
export const SERVER_FILE = path.join(DATA_DIR, 'server.json');

export function ensureDirs() {
  for (const d of [ROOT, READY_DIR, DATA_DIR, PROJECTS_DIR, ASSETS_DIR, path.join(ASSETS_DIR, 'fonts'), SESSIONS_DIR]) {
    fs.mkdirSync(d, { recursive: true });
  }
}

export function writeJsonAtomic(file, obj) {
  const tmp = file + '.' + process.pid + '.tmp';
  fs.writeFileSync(tmp, JSON.stringify(obj, null, 2));
  fs.renameSync(tmp, file);
}

export function readJson(file, fallback = null) {
  try { return JSON.parse(fs.readFileSync(file, 'utf8')); } catch { return fallback; }
}
