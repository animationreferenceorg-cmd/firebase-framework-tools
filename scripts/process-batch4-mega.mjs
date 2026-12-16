#!/usr/bin/env node
/**
 * Batch 4 Mega Processor (Arcane, Ghibli, Disney 2D, Pixar, LAIKA + Classic Live Action)
 * Cuts 8s heatmap peaks, cleanly crops black bars (and Movieclips logos),
 * uploads to Bunny Stream, and appends to public/data/movieclips-verbs.json.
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
  'C:\\Users\\micha\\.gemini\\antigravity\\brain\\6c2ebaee-19cd-4310-86b5-1b0c85ea4848\\scratch\\batch4_mega_raw.json';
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

const BATCH4_CURATED = [
  // Animated Feature Masterpieces (18)
  ['vGfJeW_CcFY', 'Body Mechanics', 'Mulan — 2D Martial Arts & Pole Climb Training', ['climbing', 'martial-arts', 'training', '2d-animation'], '2D Animation'],
  ['OkscEokV238', 'Combat', 'Arcane — Ekko vs Jinx Bridge Fight', ['combat', 'dodging', 'stepped-motion', 'stylized-3d'], '3D Animation'],
  ['kUNMucznycE', 'Combat', 'Arcane — Vi vs Sevika Heavyweight Bar Brawl', ['boxing', 'punching', 'impact-reaction', 'stylized-3d'], '3D Animation'],
  ['RwtAu-CowiI', 'Acting', 'Inside Out 2 — Anxiety Panic Attack Whirlwind', ['panicking', 'spinning', 'breathing', '3d-animation'], '3D Animation'],
  ['D4dT2eBWI2M', 'Locomotion', 'The Iron Giant — Heroic 2D Flight Takeoff', ['flying', 'soaring', '2d-animation', 'heroic'], '2D Animation'],
  ['xVgxeuK7i90', 'FX / VFX', 'Up — Floating Balloon House Takeoff', ['floating', 'rising', 'balloons', '3d-animation'], '3D Animation'],
  ['RKXsnbQt5M4', 'Combat', 'Princess Mononoke — Ashitaka Horseback Archery', ['archery', 'galloping', 'shooting', '2d-animation'], '2D Animation'],
  ['NPW3mvAN0Rc', 'Body Mechanics', 'WALL-E — Zero-Gravity Space Dance', ['floating', 'dancing', 'zero-gravity', '3d-animation'], '3D Animation'],
  ['ZHlyY1WSzug', 'Creature', 'The Wild Robot — Teaching Goose Takeoff & Flight', ['flying', 'running', 'flapping', '3d-animation'], '3D Animation'],
  ['zvvrluxpFVI', 'Locomotion', 'Hercules — Dynamic 2D Heroic Action Montage', ['running', 'leaping', 'punching', '2d-animation'], '2D Animation'],
  ['5IFLz4CETj4', 'Creature', 'The Lion King — Wildebeest Stampede Run', ['running', 'galloping', 'stampede', '2d-animation'], '2D Animation'],
  ['W5szC4XgR1s', 'Locomotion', 'Spirited Away — Chihiro Bathhouse Locomotion', ['running', 'walking', '2d-animation', 'ghibli'], '2D Animation'],
  ['1ainH4-EuwU', 'Locomotion', 'Treasure Planet — 2D Solar Surfer Gliding', ['surfing', 'gliding', 'flying', '2d-animation'], '2D Animation'],
  ['clVblcweapQ', 'Combat', 'Kubo and the Two Strings — Stop-Motion Combat', ['combat', 'leaping', 'magic-fx', 'stop-motion'], 'Stop Motion'],
  ['pxQ6I5Y267E', 'Creature', 'The Prince of Egypt — 2D Chariot Horse Race', ['galloping', 'chasing', 'horse', '2d-animation'], '2D Animation'],
  // Live-Action Masterclasses (16)
  ['cGo5rXUAH2o', 'Lip Sync', 'The Shawshank Redemption — Red Parole Monologue', ['monologue', 'lip-sync', 'speaking', 'subtle-acting'], 'Live Action'],
  ['YbBiXPVKuTA', 'Acting', 'Gladiator — Are You Not Entertained Confrontation', ['shouting', 'throwing', 'sword-fight', 'acting'], 'Live Action'],
  ['x2WK_eWihdU', 'Lip Sync', 'Pulp Fiction — Ezekiel 25:17 Intensity Speech', ['monologue', 'lip-sync', 'shouting', 'intimidating'], 'Live Action'],
  ['MdwuW8n3JYA', 'Acting', 'The Truman Show — Cheerful Greeting & Physical Comedy', ['walking', 'waving', 'smiling', 'comedic-acting'], 'Live Action'],
  ['osBAPfCAPT8', 'Combat', 'Everything Everywhere All at Once — Fanny Pack Fight', ['martial-arts', 'prop-combat', 'spinning', 'dodging'], 'Live Action'],
  ['6XMuUVw7TOM', 'Locomotion', 'Baby Driver — Rhythmic Opening Coffee Walk', ['walking', 'strutting', 'dancing', 'rhythm'], 'Live Action'],
  ['j8XGmZ8HDIU', 'Body Mechanics', 'Footloose — Energetic Warehouse Dance & Gymnastics', ['dancing', 'flipping', 'jumping', 'spinning'], 'Live Action'],
  ['swloMVFALXw', 'Body Mechanics', 'Singin’ in the Rain — Classic Umbrella Tap Dance', ['dancing', 'splashing', 'swinging', 'balancing'], 'Live Action'],
  ['uLt7lXDCHQ0', 'Combat', 'The Bourne Ultimatum — Bourne vs Desh Tight Brawl', ['grappling', 'punching', 'blocking', 'martial-arts'], 'Live Action'],
  ['vdnA-ESWcPs', 'Acting', 'Raiders of the Lost Ark — Sword vs Gun Comedic Beat', ['sword-fight', 'reacting', 'comedic-timing', 'shooting'], 'Live Action'],
  ['c6XHLe94SJA', 'Locomotion', 'Raiders of the Lost Ark — Rolling Boulder Sprint', ['running', 'sprinting', 'diving', 'chasing'], 'Live Action'],
  ['tnRoda7Ke2w', 'Body Mechanics', 'Free Solo — Real El Capitan Rock Climbing', ['climbing', 'scaling', 'gripping', 'balancing'], 'Live Action'],
  ['tJS8hHv8OIY', 'Combat', 'Scott Pilgrim — Stylized Comic-Book Fight', ['kicking', 'flipping', 'martial-arts', 'stylized-combat'], 'Live Action'],
];

function formatTimestamp(sec) {
  const s = Math.max(0, Math.floor(sec));
  return `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`;
}

async function uploadMp4ToBunny(mp4Path, title) {
  const createRes = await fetch(`https://video.bunnycdn.com/library/${LIBRARY_ID}/videos`, {
    method: 'POST',
    headers: { AccessKey: API_KEY, 'Content-Type': 'application/json', Accept: 'application/json' },
    body: JSON.stringify({ title: `[B4] ${title}`.slice(0, 120), collectionId: COLLECTION_ID }),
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
    console.log(`  [${idx + 1}/${total}] Skip (already uploaded): ${cleanTitle}`);
    return false;
  }
  const raw = rawById.get(vid);
  if (!raw) {
    console.log(`  [${idx + 1}/${total}] Missing raw for ${vid}`);
    return false;
  }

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
      batch: 4,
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
  if (!API_KEY || !LIBRARY_ID) {
    console.error('❌ Missing BUNNY_API_KEY or BUNNY_LIBRARY_ID');
    process.exit(1);
  }
  const rawList = JSON.parse(await fs.readFile(RAW_PATH, 'utf8'));
  const rawById = new Map(rawList.map((r) => [r.video_id, r]));
  const allClips = JSON.parse(await fs.readFile(JSON_PATH, 'utf8'));

  console.log(`🎬 Batch 4: processing ${BATCH4_CURATED.length} clips (concurrency=${CONCURRENCY})...\n`);
  const tmpDir = await fs.mkdtemp(path.join(os.tmpdir(), 'animref-b4-'));

  let cursor = 0, added = 0;
  try {
    const workers = Array.from({ length: CONCURRENCY }, async () => {
      while (cursor < BATCH4_CURATED.length) {
        const idx = cursor++;
        const ok = await processOne(BATCH4_CURATED[idx], idx, BATCH4_CURATED.length, rawById, allClips, tmpDir);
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
  console.log(`\n🎉 Batch 4 Uploaded! Added ${added}/${BATCH4_CURATED.length} clips -> Total in movieclips-verbs.json: ${allClips.length}`);
}

main().catch((err) => {
  console.error('❌ Batch 4 failed:', err);
  process.exit(1);
});
