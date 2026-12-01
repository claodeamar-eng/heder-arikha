#!/usr/bin/env node
// Claude's command line for the room. Run: node room.mjs <command> ...
import fs from 'node:fs';
import path from 'node:path';
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { SERVER_FILE, ROOT, READY_DIR, ASSETS_DIR, FONTS_DIR, VERSION, ensureDirs, readJson } from './lib/paths.mjs';
import { createProject, addVersion, getProject, saveProject, listProjects, getSettings, saveSettings, projDir, applyReplies } from './lib/store.mjs';
import { toClaudeJson } from './lib/captions.mjs';
import { captionFont } from './lib/exporter.mjs';
import { openUrl, hasTool } from './lib/media.mjs';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const ROOM = path.join(HERE, 'room.mjs');
const argv = process.argv.slice(2);
const cmd = argv[0];
const flags = {}; const pos = [];
for (let i = 1; i < argv.length; i++) {
  const a = argv[i];
  if (a.startsWith('--')) { const k = a.slice(2); const nx = argv[i + 1]; if (nx === undefined || nx.startsWith('--')) flags[k] = true; else { flags[k] = nx; i++; } }
  else pos.push(a);
}
const fmt = (t) => { t = Math.max(0, +t || 0); const m = Math.floor(t / 60); const s = (t % 60).toFixed(2).padStart(5, '0'); return `${m}:${s}`; };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const die = (msg, code = 1) => { console.error(msg); process.exit(code); };

async function ping(port) {
  try { const r = await fetch(`http://127.0.0.1:${port}/api/ping`, { signal: AbortSignal.timeout(1500) }); const j = await r.json(); return j.app === 'heder-arikha' ? j : null; } catch { return null; }
}

async function ensureServer() {
  ensureDirs();
  const info = readJson(SERVER_FILE);
  if (info?.port) {
    const p = await ping(info.port);
    if (p && p.version === VERSION) return info.port;
    if (p && p.version !== VERSION) { try { process.kill(p.pid); } catch {} await sleep(500); }
  }
  if (!(await hasTool('ffmpeg')) || !(await hasTool('ffprobe'))) die('חסר ffmpeg במחשב. התקן אותו (Windows: winget install Gyan.FFmpeg · Mac: brew install ffmpeg) ונסה שוב.');
  try { fs.rmSync(SERVER_FILE, { force: true }); } catch {}
  const child = spawn(process.execPath, [path.join(HERE, 'server.mjs')], { detached: true, stdio: 'ignore', windowsHide: true });
  child.unref();
  for (let i = 0; i < 40; i++) {
    await sleep(250);
    const s = readJson(SERVER_FILE);
    if (s?.port && await ping(s.port)) return s.port;
  }
  die('החדר לא עלה. נסה שוב: node "' + ROOM + '" start');
}
const roomUrl = (port, hash = '') => `http://127.0.0.1:${port}/${hash ? '#/' + hash : ''}`;

function feedbackText(p) {
  const dir = projDir(p.id);
  const v = p.versions.find((x) => x.n === p.current);
  const round = p.fixes.filter((f) => f.round === p.round && f.status === 'sent');
  const working = path.join(dir, 'captions-working.json');
  fs.writeFileSync(working, JSON.stringify(toClaudeJson(p.caps), null, 2));
  const L = [];
  L.push(`# חדר עריכה · round ${p.round} · "${p.title}" (project ${p.id})`);
  L.push(`Current video (version ${p.current}): ${path.join(dir, v.file)}  [${v.width}x${v.height}, ${v.duration}s]`);
  const fresh = p.origin === 'upload' && p.current === 1;
  if (fresh) {
    L.push('**This is the user\'s own video, uploaded from their gallery. It is a new editing job, not a fix: edit it according to the requests below.**');
    L.push('Read the room settings first (ROOM settings) and follow them. Deliver a clean video + captions/scenes/texts files as usual.');
  } else if (v.source) L.push(`Original file you rendered: ${v.source}`);
  L.push('');
  L.push(fresh ? '## What the user wants (do all of it, then reply to each by id)' : '## Fixes for you (apply every one, then reply to each by id)');
  const TYPES = { shorten: 'shorten', lengthen: 'lengthen', image: 'replace an image', text: 'change text', move: 'move something', zoom: 'zoom / reframe', sound: 'sound/music', transition: 'transition', color: 'colors' };
  const pc = (v) => Math.round(v * 1000) / 10 + '%';
  const boxTxt = (b) => `x=${pc(b[0])} y=${pc(b[1])} w=${pc(b[2])} h=${pc(b[3])}`;
  for (const f of round) {
    let where = f.kind === 'at' ? `at ${fmt(f.t)}` : f.kind === 'range' ? `range ${fmt(f.t)}–${fmt(f.e)}`
      : f.kind === 'scene' ? `scene "${f.scene}" (${fmt(f.t)}–${fmt(f.e)})`
      : f.kind === 'text' ? `on-screen text ${fmt(f.t)}–${fmt(f.e)}`
      : f.kind === 'move' ? `on-screen element "${f.from}" (id ${f.textId}, ${fmt(f.t)}–${fmt(f.e)})` : f.kind === 'free' ? (fresh ? 'the user\'s request for the whole video' : 'free writing (whole video)') : 'whole video';
    let line = f.kind === 'text'
      ? `- [${f.id}] ${where}: change the text "${f.from}" to exactly "${f.to}"`
      : f.kind === 'move' && f.box0 && f.box1
        ? `- [${f.id}] ${where}: the user dragged it on the video. Move it (and resize it) so it sits exactly in the new box, and keep everything else about it.
  now: ${boxTxt(f.box0)} → new: ${boxTxt(f.box1)} (top-left corner + size, fractions of the frame)${Math.abs(f.box1[2] / f.box0[2] - 1) > 0.03 ? ` · size ×${(f.box1[2] / f.box0[2]).toFixed(2)}` : ''}${f.note ? `
  the user added: "${f.note}"` : ''}`
        : `- [${f.id}] ${where}${f.type ? ` (${TYPES[f.type] || f.type})` : ''}: "${f.text}"`;
    if (f.zoom) line += `
  zoom: the user pinched the video. Reframe to ×${f.zoom.z} so the frame shows only this part of the current picture: ${boxTxt([f.zoom.x, f.zoom.y, f.zoom.w, f.zoom.h])} (orange rectangle in the frame image). A smooth punch-in is fine.`;
    if (f.files?.length) line += `\n  files the user attached (use them): ${f.files.map((x) => path.join(dir, x.file)).join(' | ')}`;
    if (f.point) line += ` · marked spot x=${Math.round(f.point.x * 100)}% y=${Math.round(f.point.y * 100)}% of the frame`;
    if (f.snap) line += `\n  frame image (look at it): ${path.join(dir, f.snap)}`;
    if (f.again) line += `\n  (the user says your previous fix for ${f.again} is still not right)`;
    L.push(line);
  }
  if (p.capPos) L.push('', `Captions (the room draws them) now sit with their center at x=${pc(p.capPos.x)} y=${pc(p.capPos.y)} of the frame, size ×${(+p.capPos.s || 1).toFixed(2)}. Keep titles and graphics away from that spot.`);
  const corr = p.caps.filter((c) => c.x !== c.orig);
  if (corr.length) {
    L.push('', '## Captions the user corrected by hand (keep these exact texts in your next captions file)');
    for (const c of corr) L.push(`- ${fmt(c.s)} "${c.orig}" → "${c.x}"`);
  }
  if (p.caps.length) L.push('', `Working captions with the user's corrections: ${working}`);
  const takes = (p.takes || []);
  if (takes.length) {
    L.push('', '## Voiceover the user recorded (the room mixes it on export: do NOT bake it into your video)');
    for (const t of takes) L.push(`- ${fmt(t.s)}–${fmt(t.e)}, original audio: ${t.mode} · ${path.join(dir, t.file)}`);
    L.push('If a fix moves anything before these times, say so in that fix\'s reply so the user can re-record.');
  }
  L.push('', '## When the new version is rendered (clean video, captions NOT burned in)');
  L.push(`1. Write replies JSON, one short Hebrew sentence per fix id, e.g. {${round.map((f) => `"${f.id}":"..."`).join(',')}}`);
  L.push(`2. node "${ROOM}" version ${p.id} "<new video>" --captions "<captions.json>" --scenes "<scenes.json>" --texts "<texts.json>" --replies "<replies.json>"   (leave out --scenes/--texts if the video has none)`);
  L.push(`3. node "${ROOM}" wait ${p.id}`);
  return L.join('\n');
}

const commands = {
  async start() { const port = await ensureServer(); console.log(roomUrl(port)); },

  async open() {
    const video = pos[0];
    if (!video || !fs.existsSync(video)) die('צריך נתיב לסרטון קיים: room.mjs open <video> [--captions file] [--title "..."]');
    for (const k of ['captions', 'scenes', 'texts', 'replies']) if (flags[k] && !fs.existsSync(flags[k])) die(`הקובץ לא נמצא (--${k}): ${flags[k]}`);
    const port = await ensureServer();
    const extra = { captions: flags.captions, scenes: flags.scenes, texts: flags.texts };
    let p;
    if (flags.project) p = await addVersion(flags.project, { video, ...extra, replies: flags.replies ? readJson(flags.replies, {}) : null });
    else p = await createProject({ video, ...extra, title: flags.title });
    if (!flags['no-browser']) openUrl(roomUrl(port, 'p/' + p.id));
    const v = p.versions.at(-1);
    console.log(`Opened in the room: ${roomUrl(port, 'p/' + p.id)}\nproject: ${p.id} · version ${p.current} · captions: ${p.caps.length} lines · scenes: ${v.scenes?.length || 0} · on-screen texts: ${v.texts?.length || 0}`);
    console.log(`Next: node "${ROOM}" wait ${p.id}`);
  },

  async version() {
    const [id, video] = pos;
    if (!id || !video) die('room.mjs version <project> <video> [--captions file] [--replies file]');
    flags.project = id; pos.splice(0, 2, video);
    return commands.open();
  },

  async wait() {
    const id = pos[0]; if (!id) die('room.mjs wait <project>');
    const limit = (+flags.timeout || 540) * 1000; const t0 = Date.now();
    for (;;) {
      const p = getProject(id); if (!p) die('אין פרויקט כזה: ' + id);
      if (p.status === 'sent' && p.round > (p.handledRound || 0)) {
        p.handledRound = p.round; saveProject(p);
        console.log(feedbackText(p)); return;
      }
      if (p.status === 'ready') { console.log(`The user approved "${p.title}" and downloaded the final video: ${path.join(READY_DIR, p.ready?.file || '')}\nNothing left to do for this video.`); return; }
      if (Date.now() - t0 > limit) {
        console.log(`Still waiting for the user to press "שלח לקלוד" on "${p.title}". Run the same wait command again to keep waiting. If the user is done for now, stop and tell them to say "עבור על התיקונים" when they have sent their fixes.`);
        process.exit(3);
      }
      await sleep(1500);
    }
  },

  async feedback() {
    const p = getProject(pos[0]); if (!p) die('אין פרויקט כזה');
    console.log(feedbackText(p));
  },

  async pending() {
    const list = listProjects();
    const sent = list.filter((p) => p.status === 'sent');
    if (!sent.length) { console.log('No fixes are waiting for Claude.'); }
    for (const p of sent) { p.handledRound = p.round; saveProject(p); console.log(feedbackText(p) + '\n\n---\n'); }
    const waiting = list.filter((p) => p.status === 'waiting');
    if (waiting.length) console.log(`Waiting for the user (no fixes sent yet): ${waiting.map((p) => `${p.title} [${p.id}]`).join(', ')}`);
  },

  async reply() {
    const p = getProject(pos[0]); if (!p) die('אין פרויקט כזה');
    const replies = flags.json ? readJson(flags.json, {}) : { [flags.fix]: flags.text };
    applyReplies(p, replies); saveProject(p); console.log('saved');
  },

  async settings() {
    const s = getSettings();
    const font = captionFont(s);
    const L = ['# הגדרות חדר עריכה (follow these in every video edit)'];
    if (!s.setupDone) L.push('The user has not finished the one-time settings yet. Use sensible defaults; the room asks them on first open.');
    L.push(`Brand colors: ${s.colors.join(', ')}`);
    if (s.logo) L.push(`Logo file: ${path.join(ASSETS_DIR, s.logo)}`);
    L.push(`Caption font: ${s.fonts.captions.family} ${s.fonts.captions.weight} (file: ${font.files[0]}) · title font: ${s.fonts.titles.family} ${s.fonts.titles.weight}${s.fonts.titles.file ? ' (' + path.join(ASSETS_DIR, 'fonts', s.fonts.titles.file) + ')' : ' (' + path.join(FONTS_DIR, 'Assistant_800ExtraBold.ttf') + ')'}`);
    L.push(`Captions are drawn by the room (style: ${s.captions.preset}, size ${s.captions.size}, ${s.captions.position}). Deliver a clean video and a captions file; never burn captions in.`);
    const e = s.editing;
    L.push(`Editing style: pace=${e.pace}, music=${e.music}, remove "um"/silences=${e.cutFillers ? 'yes' : 'no'}${e.endCard?.logo || e.endCard?.text ? `, end card: ${e.endCard.logo ? 'logo' : ''}${e.endCard.text ? ' + "' + e.endCard.text + '"' : ''}` : ''}`);
    if (s.rules.length) { L.push('Permanent rules from the user:'); s.rules.forEach((r) => L.push('- ' + r)); }
    if (s.glossary.length) { L.push('Spell these exactly in captions:'); s.glossary.forEach((g) => L.push(`- ${g.right}${g.wrong ? ` (not "${g.wrong}")` : ''}`)); }
    console.log(L.join('\n'));
  },

  async suggest() {
    const s = getSettings();
    const id = 's' + Date.now().toString(36);
    if (flags.rule) s.suggestions.push({ id, kind: 'rule', text: String(flags.rule) });
    else if (flags.right) s.suggestions.push({ id, kind: 'glossary', right: String(flags.right), wrong: flags.wrong ? String(flags.wrong) : '' });
    else die('room.mjs suggest --rule "..."  |  --right "..." [--wrong "..."]');
    saveSettings({ suggestions: s.suggestions }); console.log('The room will ask the user to approve it.');
  },

  async status() {
    const info = readJson(SERVER_FILE); const up = info?.port && await ping(info.port);
    const list = listProjects();
    console.log(`room: ${up ? roomUrl(info.port) : 'not running'} · folder: ${ROOT}`);
    for (const p of list.slice(0, 15)) console.log(`- ${p.title} [${p.id}] v${p.current} · ${p.status}`);
  },

  async url() {
    const port = await ensureServer();
    const u = roomUrl(port, flags.settings ? 'settings' : pos[0] ? 'p/' + pos[0] : '');
    if (!flags['no-browser']) openUrl(u);
    console.log(u);
  },

  async stop() {
    const info = readJson(SERVER_FILE); const p = info?.port && await ping(info.port);
    if (p) { try { process.kill(p.pid); } catch {} console.log('stopped'); } else console.log('not running');
  },
};

if (!commands[cmd]) {
  console.log(`room.mjs commands: start · open <video> [--captions f] [--title t] · version <project> <video> [--captions f] [--replies f] · wait <project> · feedback <project> · pending · reply <project> --fix f1 --text "..." · settings · suggest --rule "..." · status · url [project] · stop`);
  process.exit(cmd ? 1 : 0);
}
commands[cmd]().catch((e) => die(String(e.stack || e)));
