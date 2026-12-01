// "הסרטון מוכן": joins Claude's clean video, the room's captions and the user's voiceover into one MP4, with ffmpeg.
import fs from 'node:fs';
import path from 'node:path';
import { spawn } from 'node:child_process';
import { FONTS_DIR, ASSETS_DIR, READY_DIR } from './paths.mjs';
import { projDir, getSettings } from './store.mjs';
import { buildAss } from './captions.mjs';

const GAIN = { keep: 1, lower: 0.25, mute: 0 };
const jobs = new Map(); // id -> { state, progress, file, error }

export const exportStatus = (id) => jobs.get(id) || { state: 'idle', progress: 0 };

// Which font file and ASS family name the captions use.
export function captionFont(settings) {
  const f = settings.fonts?.captions || {};
  if (f.file && fs.existsSync(path.join(ASSETS_DIR, 'fonts', f.file))) {
    return { files: [path.join(ASSETS_DIR, 'fonts', f.file)], family: f.assFamily || f.family, bold: false };
  }
  const w = +f.weight || 800;
  if (w >= 800) return { files: [path.join(FONTS_DIR, 'Assistant_800ExtraBold.ttf')], family: 'Assistant ExtraBold', bold: false };
  if (w >= 700) return { files: [path.join(FONTS_DIR, 'Assistant_700Bold.ttf')], family: 'Assistant', bold: true };
  if (w >= 600) return { files: [path.join(FONTS_DIR, 'Assistant_600SemiBold.ttf')], family: 'Assistant SemiBold', bold: false };
  return { files: [path.join(FONTS_DIR, 'Assistant_400Regular.ttf')], family: 'Assistant', bold: false };
}

const safeName = (s) => String(s || 'סרטון').replace(/[\\/:*?"<>|]+/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 80) || 'סרטון';

export function startExport(p, onDone) {
  const cur = jobs.get(p.id);
  if (cur && cur.state === 'running') return cur;
  const job = { state: 'running', progress: 0, file: null, error: null, started: Date.now() };
  jobs.set(p.id, job);
  run(p, job).then((file) => { job.state = 'done'; job.progress = 1; job.file = file; onDone?.(file); })
    .catch((e) => { job.state = 'error'; job.error = String(e.message || e).slice(-1200); });
  return job;
}

async function run(p, job) {
  const dir = projDir(p.id);
  const v = p.versions.find((x) => x.n === p.current);
  const work = path.join(dir, 'export');
  fs.rmSync(work, { recursive: true, force: true });
  fs.mkdirSync(path.join(work, 'fonts'), { recursive: true });
  const settings = getSettings();
  const font = captionFont(settings);
  for (const f of font.files) fs.copyFileSync(f, path.join(work, 'fonts', path.basename(f)));

  const caps = (p.caps || []).filter((c) => c.x && c.x.trim());
  const style = { ...settings.captions, accent: settings.captions.accent || settings.colors?.[0] };
  const args = ['-v', 'error', '-y', '-progress', 'pipe:1', '-nostats', '-i', path.join(dir, v.file)];
  const takes = (p.takes || []).filter((t) => fs.existsSync(path.join(dir, t.file)));
  takes.forEach((t) => args.push('-i', path.join(dir, t.file)));

  const fc = [];
  if (caps.length) {
    fs.writeFileSync(path.join(work, 'captions.ass'), buildAss(caps, style, font, v.width, v.height, p.capPos || null));
    fc.push('[0:v]subtitles=captions.ass:fontsdir=fonts[vout]');
  } else fc.push('[0:v]null[vout]');

  if (takes.length) {
    const env = takes.filter((t) => GAIN[t.mode] !== 1)
      .map((t) => `if(between(t,${t.s.toFixed(2)},${t.e.toFixed(2)}),${GAIN[t.mode] ?? 0.25},1)`).join('*') || '1';
    fc.push(v.hasAudio ? `[0:a]volume='${env}':eval=frame[a0]` : `anullsrc=r=48000:cl=stereo,atrim=0:${v.duration}[a0]`);
    takes.forEach((t, i) => {
      const ms = Math.round(t.s * 1000);
      fc.push(`[${i + 1}:a]aresample=48000,adelay=${ms}|${ms},volume=${(t.gain ?? 1).toFixed(2)}[t${i}]`);
    });
    fc.push(`[a0]${takes.map((_, i) => `[t${i}]`).join('')}amix=inputs=${takes.length + 1}:normalize=0:duration=first[aout]`);
  }
  args.push('-filter_complex', fc.join(';'), '-map', '[vout]');
  if (takes.length) args.push('-map', '[aout]'); else if (v.hasAudio) args.push('-map', '0:a');
  args.push('-c:v', 'libx264', '-preset', 'medium', '-crf', '18', '-pix_fmt', 'yuv420p', '-c:a', 'aac', '-b:a', '192k', '-movflags', '+faststart', 'out.mp4');

  await new Promise((resolve, reject) => {
    const ff = spawn('ffmpeg', args, { cwd: work, windowsHide: true });
    let err = '';
    ff.stdout.on('data', (d) => {
      const m = String(d).match(/out_time_ms=(\d+)/g);
      if (m) job.progress = Math.min(0.99, (+m.at(-1).split('=')[1] / 1e6) / (v.duration || 1));
    });
    ff.stderr.on('data', (d) => { err += d; });
    ff.on('error', reject);
    ff.on('close', (code) => (code === 0 ? resolve() : reject(new Error(err || 'ffmpeg ' + code))));
  });

  fs.mkdirSync(READY_DIR, { recursive: true });
  let name = safeName(p.title) + '.mp4', i = 2;
  const prev = p.ready?.file;
  while (fs.existsSync(path.join(READY_DIR, name)) && name !== prev) name = `${safeName(p.title)} (${i++}).mp4`;
  fs.copyFileSync(path.join(work, 'out.mp4'), path.join(READY_DIR, name));
  return name;
}
