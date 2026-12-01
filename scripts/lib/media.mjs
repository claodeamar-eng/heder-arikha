// Small wrappers around ffmpeg/ffprobe and the operating system.
import { execFile, spawn } from 'node:child_process';
import path from 'node:path';

export function run(cmd, args, opts = {}) {
  return new Promise((resolve, reject) => {
    execFile(cmd, args, { windowsHide: true, maxBuffer: 64 * 1024 * 1024, ...opts }, (err, stdout, stderr) => {
      if (err) { err.stderr = String(stderr || ''); return reject(err); }
      resolve({ stdout: String(stdout), stderr: String(stderr) });
    });
  });
}

export async function hasTool(name) {
  try { await run(name, ['-version']); return true; } catch { return false; }
}

export async function probe(file) {
  const { stdout } = await run('ffprobe', ['-v', 'error', '-show_entries', 'format=duration:stream=codec_type,width,height', '-of', 'json', file]);
  const j = JSON.parse(stdout);
  const v = (j.streams || []).find((s) => s.codec_type === 'video') || {};
  return {
    duration: Math.round((+j.format?.duration || 0) * 100) / 100,
    width: v.width || 1080, height: v.height || 1920,
    hasAudio: (j.streams || []).some((s) => s.codec_type === 'audio'),
  };
}

export async function thumbnail(video, out, at = 1) {
  await run('ffmpeg', ['-v', 'error', '-y', '-ss', String(at), '-i', video, '-frames:v', '1', '-vf', 'scale=270:-2', '-q:v', '5', out]);
}

// Ten small frames side by side, for the timeline.
export async function filmstrip(video, out, duration) {
  const n = 10, rate = n / Math.max(1, duration);
  await run('ffmpeg', ['-v', 'error', '-y', '-i', video, '-vf', `fps=${rate.toFixed(4)},scale=72:-2,tile=${n}x1`, '-frames:v', '1', '-q:v', '6', out]);
}

export function openUrl(url) {
  if (process.platform === 'win32') spawn('cmd.exe', ['/c', 'start', '""', url.replace(/&/g, '^&')], { detached: true, stdio: 'ignore', windowsHide: true }).unref();
  else if (process.platform === 'darwin') spawn('open', [url], { detached: true, stdio: 'ignore' }).unref();
  else spawn('xdg-open', [url], { detached: true, stdio: 'ignore' }).unref();
}

export function reveal(file) {
  if (process.platform === 'win32') spawn('explorer.exe', ['/select,', path.normalize(file)], { detached: true, stdio: 'ignore' }).unref();
  else if (process.platform === 'darwin') spawn('open', ['-R', file], { detached: true, stdio: 'ignore' }).unref();
  else spawn('xdg-open', [path.dirname(file)], { detached: true, stdio: 'ignore' }).unref();
}
