#!/usr/bin/env node
/**
 * Batch 5 Processor (Ghibli, Stop-Motion, Akira, Disney/Pixar, Wuxia & Classic Action/Acting)
 */

import fs from 'node:fs/promises';
import path from 'node:path';
import os from 'node:os';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { fileURLToPath } from 'node:url';
import dotenv from 'dotenv';

const execFileAsync = promisify(execFile);
const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');
dotenv.config({ path: path.join(ROOT, '.env.local') });

const JSON_PATH = path.join(ROOT, 'public', 'data', 'movieclips-verbs.json');
const RAW_PATH =
  'C:\\Users\\micha\\.gemini\\antigravity\\brain\\6c2ebaee-19cd-4310-86b5-1b0c85ea4848\\scratch\\batch5_raw.json';
const API_KEY = (process.env.BUNNY_API_KEY || '').trim();
const LIBRARY_ID = (process.env.BUNNY_LIBRARY_ID || process.env.NEXT_PUBLIC_BUNNY_LIBRARY_ID || '').trim();
const STREAM_HOST = (process.env.NEXT_PUBLIC_BUNNY_STREAM_HOST || 'vz-cdfeb679-25c.b-cdn.net')
  .trim()
  .replace(/^https?:\/\//, '')
  .replace(/\/$/, '');
const COLLECTION_ID = '58167c76-5b0d-447d-aa11-27d69adf44cd';
const CLIP_SECONDS = 8;
const CONCURRENCY = 2;

const even = (n) => Math.max(2, Math.floor(n / 2) * 2);

const BATCH5_CURATED = [
  ['moSFlvxnbgk', 'FX / VFX', 'Frozen — Elsa Ice Magic & Singing', ['magic-fx', 'singing', 'strutting', '3d-animation'], '3D Animation'],
  ['MluOuNU38dE', 'Locomotion', 'Moana — Toddler Walking & Ocean Water FX', ['walking', 'toddler-walk', 'water-vfx', '3d-animation'], '3D Animation'],
  ['4LhIen5ALww', 'Acting', 'Coco — Guitar Strumming & Singing Acting', ['playing-guitar', 'singing', 'hand-acting', '3d-animation'], '3D Animation'],
  ['jrmZIgVoQw4', 'Locomotion', 'Wallace & Gromit — Stop-Motion Train Chase', ['chasing', 'prop-interaction', 'slapstick', 'stop-motion'], 'Stop Motion'],
  ['BgXDYiHhp5Y', 'Acting', 'Lilo & Stitch — Classic 2D Sibling Acting', ['gesturing', 'teasing', 'reacting', '2d-animation'], '2D Animation'],
  ['rubRpPgbY_w', 'FX / VFX', 'Akira — 1988 Hand-Drawn Motorcycle Chase', ['driving', 'sliding', 'light-trails', '2d-animation'], '2D Animation'],
  ['Um-PlX6oPBQ', 'Body Mechanics', 'The Lego Movie — Master Builder Stepped Action', ['building', 'flipping', 'stepped-motion', '3d-animation'], '3D Animation'],
  ['R4_TpYjS_Cs', 'Acting', 'Turning Red — Stylized 3D Panic & Transformation', ['panicking', 'transforming', 'exaggerating', '3d-animation'], '3D Animation'],
  ['vPOgiR5aUWE', 'Creature', 'My Neighbor Totoro — Rain Bus Stop & Catbus', ['jumping', 'splashing', 'creature-locomotion', '2d-animation'], '2D Animation'],
  ['WUNi11V49I8', 'Creature', 'Finding Nemo — Underwater Shark Chase', ['swimming', 'chasing', 'lunging', '3d-animation'], '3D Animation'],
  ['mD9dpzvdKyo', 'Acting', 'Fantastic Mr. Fox — Stop-Motion Ensemble Acting', ['gesturing', 'speaking', 'stop-motion', 'character-acting'], 'Stop Motion'],
  ['bMQ0xwAE-X8', 'Acting', 'The Road to El Dorado — 2D Comedic Acting', ['arguing', 'gesturing', 'comedic-acting', '2d-animation'], '2D Animation'],
  ['DzkhVVFRIIg', 'Combat', 'Crouching Tiger, Hidden Dragon — Sword Duel', ['sword-fight', 'parrying', 'martial-arts', 'wire-fu'], 'Live Action'],
  ['B8j5IA0L_MI', 'Combat', 'The Raid — Hallway Martial Arts Choreography', ['martial-arts', 'kicking', 'punching', 'grappling'], 'Live Action'],
  ['VwIIDzrVVdc', 'Combat', 'Oldboy — Side-Scrolling Corridor Brawl', ['brawling', 'swinging', 'stumbling', 'exhaustion'], 'Live Action'],
  ['fuEG_PSb_Ts', 'Locomotion', 'Hot Fuzz — Comedic Fence Vault & Crash', ['jumping', 'vaulting', 'crashing', 'slapstick'], 'Live Action'],
  ['LVpnmOXvBR0', 'FX / VFX', 'Die Hard — Rooftop Jump & Fireball Explosion', ['jumping', 'exploding', 'fire', 'swinging'], 'Live Action'],
  ['dKJa-KQNjQU', 'FX / VFX', 'Speed — Highway Gap Bus Jump Stunt', ['jumping', 'crashing', 'vehicle-stunt', 'action'], 'Live Action'],
  ['bSi7h_A-Jrc', 'Combat', 'The Fifth Element — Leeloo Agile Martial Arts', ['kicking', 'flipping', 'dodging', 'martial-arts'], 'Live Action'],
  ['4kmOp1fSr4g', 'Lip Sync', 'Knives Out — Benoit Blanc Donut Monologue', ['monologue', 'lip-sync', 'gesturing', 'speaking'], 'Live Action'],
  ['ppunAo8ckBc', 'Acting', 'Catch Me If You Can — Confident Classroom Acting', ['walking', 'speaking', 'posing', 'character-acting'], 'Live Action'],
  ['qw0kuEG7NR8', 'Acting', 'American Beauty — Dinner Table Outburst', ['throwing', 'shouting', 'rage', 'character-acting'], 'Live Action'],
  ['kvMCtCgDLtg', 'Acting', 'Nightcrawler — Intense Unblinking Delivery', ['intimidating', 'staring', 'lip-sync', 'micro-expressions'], 'Live Action'],
  ['EQCf1YAzPsg', 'Acting', 'Eternal Sunshine — Emotional Breakdown Acting', ['crying', 'reacting', 'emotional-acting', 'close-up'], 'Live Action'],
];

function formatTimestamp(sec) {
  const s = Math.max(0, Math.floor(sec));
  return `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`;
}

async function uploadMp4ToBunny(mp4Path, title) {
  const createRes = await fetch(`https://video.bunnycdn.com/library/${LIBRARY_ID}/videos`, {
    method: 'POST',
    headers: { AccessKey: API_KEY, 'Content-Type': 'application/json', Accept: 'application/json' },
    body: JSON.stringify({ title: `[B5] ${title}`.slice(0, 120), collectionId: COLLECTION_ID }),
  });
  if (!createRes.ok) throw new Error(`Bunny create failed (${createRes.status})`);
  const { guid } = await createRes.json();
  const buf = await fs.readFile(mp4Path);
  const putRes = await fetch(`https://video.bunnycdn.com/library/${LIBRARY_ID}/videos/${guid}`, {
    method: 'PUT',
    headers: { AccessKey: API_KEY, 'Content-Type': 'application/octet-stream' },
    body: buf,
  });
  if (!putRes.ok) throw new Error(`Bunny upload failed (${putRes.status})`);
  return guid;
}

async function findPeakWindow(url, fallbackDur) {
  try {
    const { stdout } = await execFileAsync(
      'uvx',
      ['yt-dlp', '--skip-download', '--dump-json', url],
      { timeout: 30_000, maxBuffer: 15 * 1024 * 1024 }
    );
    const info = JSON.parse(stdout);
    const totalDur = Number(info.duration || fallbackDur || 150);
    const minStart = Math.min(10, Math.max(3, Math.floor(totalDur * 0.08)));
    const endBuf = totalDur > 90 ? 26 : 6;
    const maxStart = Math.max(minStart + 3, totalDur - endBuf - CLIP_SECONDS);

    const heatmap = Array.isArray(info.heatmap) ? info.heatmap : [];
    const valid = heatmap.filter(
      (p) => typeof p?.start_time === 'number' && p.start_time >= minStart && p.start_time <= maxStart
    );
    if (valid.length > 0) {
      valid.sort((a, b) => (b.value || 0) - (a.value || 0));
      const startSec = Math.max(minStart, Math.floor(valid[0].start_time - 1));
      return { startSec, endSec: Math.min(totalDur, startSec + CLIP_SECONDS), peakSource: 'heatmap' };
    }
    const startSec = Math.floor(Math.min(maxStart, Math.max(minStart, totalDur * 0.4)));
    return { startSec, endSec: Math.min(totalDur, startSec + CLIP_SECONDS), peakSource: 'midpoint' };
  } catch {
    const totalDur = Number(fallbackDur || 120);
    const startSec = Math.max(8, Math.floor(totalDur * 0.4));
    return { startSec, endSec: Math.min(totalDur, startSec + CLIP_SECONDS), peakSource: 'fallback' };
  }
}

async function probeDimensions(filePath) {
  const { stdout } = await execFileAsync('ffprobe', [
    '-v', 'error', '-select_streams', 'v:0', '-show_entries', 'stream=width,height', '-of', 'json', filePath,
  ]);
  const s = JSON.parse(stdout)?.streams?.[0] || {};
  return { width: Number(s.width || 1280), height: Number(s.height || 720) };
}

function parseBestCrop(stderr) {
  const matches = [...stderr.matchAll(/crop=(\d+):(\d+):(\d+):(\d+)/g)];
  if (!matches.length) return null;
  const tail = matches.slice(Math.floor(matches.length / 3));
  const counts = new Map();
  for (const m of tail) {
    const k = `${m[1]}:${m[2]}:${m[3]}:${m[4]}`;
    counts.set(k, (counts.get(k) || 0) + 1);
  }
  let best = null, bestCnt = -1;
  for (const [k, cnt] of counts.entries()) {
    if (cnt > bestCnt) { bestCnt = cnt; best = k; }
  }
  const [w, h, x, y] = best.split(':').map(Number);
  return { w, h, x, y };
}

async function detectCleanCrop(inFile, origW, origH, isMovieclips) {
  const rightRun = await execFileAsync('ffmpeg', [
    '-i', inFile, '-vf', 'crop=iw/2:ih:iw/2:0,cropdetect=26:2:0', '-f', 'null', '-',
  ], { maxBuffer: 10 * 1024 * 1024 }).catch((e) => e);
  const rightCrop = parseBestCrop(rightRun.stderr || '');

  const topRun = await execFileAsync('ffmpeg', [
    '-i', inFile, '-vf', 'crop=iw:ih/2:0:0,cropdetect=26:2:0', '-f', 'null', '-',
  ], { maxBuffer: 10 * 1024 * 1024 }).catch((e) => e);
  const topCrop = parseBestCrop(topRun.stderr || '');

  let yTop = rightCrop ? rightCrop.y : 0;
  let yBottomBar = rightCrop ? origH - (rightCrop.y + rightCrop.h) : 0;
  let xLeft = topCrop ? topCrop.x : 0;
  let xRightBar = topCrop ? origW - (topCrop.x + topCrop.w) : 0;

  if (origH - yTop - yBottomBar < origH * 0.55) { yTop = 0; yBottomBar = 0; }
  if (origW - xLeft - xRightBar < origW * 0.65) { xLeft = 0; xRightBar = 0; }

  if (yTop >= 8) yTop += 2;
  if (yBottomBar >= 8) yBottomBar += 2;
  if (xLeft >= 8) xLeft += 2;
  if (xRightBar >= 8) xRightBar += 2;

  let finalBottomTrim = yBottomBar;
  if (isMovieclips) {
    finalBottomTrim = Math.max(yBottomBar, Math.round(84 * (origH / 720)));
  }

  const cropX = even(xLeft);
  const cropY = even(yTop);
  const cropW = even(origW - cropX - xRightBar);
  const cropH = even(origH - cropY - finalBottomTrim);
  return { cropW, cropH, cropX, cropY };
}

async function processOne(spec, idx, total, rawById, allClips, tmpDir) {
  const [vid, category, cleanTitle, verbs, medium] = spec;
  if (allClips.some((c) => c.video_id === vid && c.bunnyGuid)) {
    console.log(`  [${idx + 1}/${total}] Skip: ${cleanTitle}`);
    return false;
  }
  const raw = rawById.get(vid);
  if (!raw) return false;

  const cutFile = path.join(tmpDir, `cut_${vid}.mp4`);
  const cleanFile = path.join(tmpDir, `clean_${vid}.mp4`);
  const isMovieclips = String(raw.channel || '').toLowerCase().includes('movieclips') ||
    String(raw.channel || '').toLowerCase().includes('fandango');

  try {
    const { startSec, endSec, peakSource } = await findPeakWindow(raw.url, raw.duration_seconds);
    const section = `*${formatTimestamp(startSec)}-${formatTimestamp(endSec)}`;

    await execFileAsync(
      'uvx',
      [
        'yt-dlp',
        '--js-runtimes', 'node',
        '--remote-components', 'ejs:github',
        '-f', 'bestvideo[height<=720][ext=mp4]+bestaudio[ext=m4a]/best[height<=720][ext=mp4]/best[height<=720]',
        '--download-sections', section,
        '--force-keyframes-at-cuts',
        '--merge-output-format', 'mp4',
        '-o', cutFile,
        raw.url,
      ],
      { timeout: 60_000, maxBuffer: 10 * 1024 * 1024 }
    );

    const { width: origW, height: origH } = await probeDimensions(cutFile);
    const { cropW, cropH, cropX, cropY } = await detectCleanCrop(cutFile, origW, origH, isMovieclips);
    const vf = cropW < origW || cropH < origH ? `crop=${cropW}:${cropH}:${cropX}:${cropY}` : 'null';

    await execFileAsync('ffmpeg', [
      '-y', '-i', cutFile, '-vf', vf, '-r', '24',
      '-c:v', 'libx264', '-preset', 'fast', '-crf', '21', '-pix_fmt', 'yuv420p',
      '-c:a', 'aac', '-b:a', '128k', '-movflags', '+faststart', cleanFile,
    ], { timeout: 60_000, maxBuffer: 10 * 1024 * 1024 });

    const stat = await fs.stat(cleanFile);
    if (stat.size < 15_000) throw new Error('Cleaned file too small');

    const guid = await uploadMp4ToBunny(cleanFile, cleanTitle);
    const bunnyThumb = `https://${STREAM_HOST}/${guid}/thumbnail.jpg`;

    allClips.push({
      video_id: vid,
      title: cleanTitle,
      channel: raw.channel,
      url: raw.url,
      duration: raw.duration,
      duration_seconds: raw.duration_seconds,
      views: raw.views,
      thumbnail: bunnyThumb,
      category,
      subCategory: medium,
      medium,
      verbs,
      tags: Array.from(new Set([...verbs, medium.toLowerCase().replace(/\s+/g, '-'), '24fps', 'cinema-reference'])),
      studyNotes: '',
      bunnyGuid: guid,
      videoUrl: `https://${STREAM_HOST}/${guid}/original`,
      hlsUrl: `https://${STREAM_HOST}/${guid}/playlist.m3u8`,
      bunnyThumbnailUrl: bunnyThumb,
      clipStart: formatTimestamp(startSec),
      clipEnd: formatTimestamp(endSec),
      clipStartSeconds: startSec,
      clipDuration: Math.max(1, Math.round(endSec - startSec)),
      peakSource,
      width: cropW,
      height: cropH,
      cleaned: true,
      cleanFilter: vf,
      batch: 5,
    });

    console.log(
      `  [${idx + 1}/${total}] ✅ ${formatTimestamp(startSec)}-${formatTimestamp(endSec)} (${cropW}x${cropH}, ${(stat.size / 1024).toFixed(0)} KB) -> ${guid} | ${cleanTitle}`
    );
    return true;
  } catch (err) {
    console.log(`  [${idx + 1}/${total}] ❌ ${cleanTitle}: ${err.message.split('\n')[0]}`);
    return false;
  } finally {
    await fs.rm(cutFile, { force: true }).catch(() => {});
    await fs.rm(cleanFile, { force: true }).catch(() => {});
  }
}

async function main() {
  const rawList = JSON.parse(await fs.readFile(RAW_PATH, 'utf8'));
  const rawById = new Map(rawList.map((r) => [r.video_id, r]));
  const allClips = JSON.parse(await fs.readFile(JSON_PATH, 'utf8'));

  console.log(`🎬 Batch 5: processing ${BATCH5_CURATED.length} clips (concurrency=${CONCURRENCY})...\n`);
  const tmpDir = await fs.mkdtemp(path.join(os.tmpdir(), 'animref-b5-'));

  let cursor = 0, added = 0;
  try {
    const workers = Array.from({ length: CONCURRENCY }, async () => {
      while (cursor < BATCH5_CURATED.length) {
        const idx = cursor++;
        const ok = await processOne(BATCH5_CURATED[idx], idx, BATCH5_CURATED.length, rawById, allClips, tmpDir);
        if (ok) {
          added++;
          await fs.writeFile(JSON_PATH, JSON.stringify(allClips, null, 2), 'utf8');
        }
      }
    });
    await Promise.all(workers);
  } finally {
    await fs.rm(tmpDir, { recursive: true, force: true }).catch(() => {});
  }

  await fs.writeFile(JSON_PATH, JSON.stringify(allClips, null, 2), 'utf8');
  console.log(`\n🎉 Batch 5 Uploaded! Added ${added}/${BATCH5_CURATED.length} clips -> Total: ${allClips.length}`);
}

main().catch((err) => {
  console.error('❌ Batch 5 failed:', err);
  process.exit(1);
});
