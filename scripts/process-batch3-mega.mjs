#!/usr/bin/env node
/**
 * Batch 3 Mega Processor (Animated Movies + Live-Action Masterclass Acting & Action)
 * Cuts 8s heatmap peak moments, cleanly crops black bars (and Movieclips logos),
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
  'C:\\Users\\micha\\.gemini\\antigravity\\brain\\6c2ebaee-19cd-4310-86b5-1b0c85ea4848\\scratch\\batch3_mega_raw.json';
const API_KEY = (process.env.BUNNY_API_KEY || '').trim();
const LIBRARY_ID = (process.env.BUNNY_LIBRARY_ID || process.env.NEXT_PUBLIC_BUNNY_LIBRARY_ID || '').trim();
const STREAM_HOST = (process.env.NEXT_PUBLIC_BUNNY_STREAM_HOST || 'vz-cdfeb679-25c.b-cdn.net')
  .trim()
  .replace(/^https?:\/\//, '')
  .replace(/\/$/, '');
const COLLECTION_NAME = 'AnimRef - Animated & Cinema Masterclasses';
const CLIP_SECONDS = 8;
const CONCURRENCY = 2;

const even = (n) => Math.max(2, Math.floor(n / 2) * 2);

// [video_id, category, cleanTitle, verbs, medium]
const BATCH3_CURATED = [
  // Feature Animation (20)
  ['3YG4h5GbTqU', 'Body Mechanics', 'Ratatouille — Remy Cooking & Kitchen Agility', ['cooking', 'scurrying', 'prop-interaction', '3d-animation'], '3D Animation'],
  ['GgiK-HWKPjw', 'Acting', 'Ratatouille — Colette Kitchen Acting & Chopping', ['chopping', 'gesturing', 'speaking', '3d-animation'], '3D Animation'],
  ['t5v2qBBD-gE', 'Locomotion', 'The Incredibles — Dash Super-Speed Water Run', ['running', 'sprinting', 'super-speed', 'splashing', '3d-animation'], '3D Animation'],
  ['reTz59nkhBw', 'Acting', 'The Incredibles — Family Dinner Table Argument', ['arguing', 'gesturing', 'reacting', '3d-animation'], '3D Animation'],
  ['1o8GWhoD53I', 'Combat', 'Puss in Boots: The Last Wish — Puss vs Death Duel', ['sword-fight', 'parrying', 'dodging', 'stepped-motion', '3d-animation'], '3D Animation'],
  ['VEuAbbxflXk', 'Acting', 'Puss in Boots: The Last Wish — Panic Attack', ['panicking', 'breathing', 'crying', '3d-animation'], '3D Animation'],
  ['yoS74R-qKIY', 'Locomotion', 'Spider-Man: Into the Spider-Verse — Leap of Faith', ['falling', 'diving', 'swinging', 'stepped-motion', '3d-animation'], '3D Animation'],
  ['iXdeU6vDC2k', 'Locomotion', 'Coraline — Stop-Motion Tunnel Crawl', ['crawling', 'sneaking', 'exploring', 'stop-motion'], 'Stop Motion'],
  ['Sny4Rvr5Yag', 'Creature', 'Coraline — Other Mother Stop-Motion Confrontation', ['lunging', 'transforming', 'reacting', 'stop-motion'], 'Stop Motion'],
  ['a_hsjTExzbw', 'Acting', 'Megamind — Theatrical Villain Presentation', ['strutting', 'posing', 'gesturing', '3d-animation'], '3D Animation'],
  ['I-3K-uU9TL0', 'Body Mechanics', 'Tangled — Frying Pan Prop Comedy', ['swinging', 'hitting', 'reacting', 'slapstick', '3d-animation'], '3D Animation'],
  ['UHK850Vl_po', 'Locomotion', 'Monsters, Inc. — Door Vault Aerial Chase', ['chasing', 'hanging', 'jumping', 'swinging', '3d-animation'], '3D Animation'],
  ['5gRuRLxPLUQ', 'Locomotion', 'The Bad Guys — Stylized Heist Chase', ['driving', 'dodging', 'gesturing', '3d-animation'], '3D Animation'],
  ['9nuoxJyUdfQ', 'Acting', 'Toy Story — Woody & Buzz Argument Brawl', ['arguing', 'grappling', 'slapstick', '3d-animation'], '3D Animation'],
  ['4aUC1VZQE1E', 'Acting', 'Zootopia — Flash the Sloth Slow-Motion Laugh', ['laughing', 'slow-motion', 'reacting', '3d-animation'], '3D Animation'],
  ['pE0ijQ6F9SI', 'Locomotion', 'Big Hero 6 — Low-Battery Waddling Baymax', ['walking', 'waddling', 'swaying', 'comedic-walk', '3d-animation'], '3D Animation'],
  ['TbpR2Oli3pg', 'Locomotion', 'Tarzan — 2D Tree Surfing & Vine Swinging', ['swinging', 'sliding', 'leaping', '2d-animation'], '2D Animation'],
  ['nmJCCDLGKvU', 'Acting', 'Rango — Saloon Confrontation Acting', ['posing', 'gesturing', 'reacting', '3d-animation'], '3D Animation'],
  ['p3WKQol1-FY', 'Acting', 'Klaus — Jesper Expressive 2D Acting', ['gesturing', 'reacting', 'speaking', '2d-animation'], '2D Animation'],
  ['n-W7ai3NGmU', 'Acting', 'Encanto — Mirabel & Bruno Secret Passage', ['sneaking', 'reacting', 'gesturing', '3d-animation'], '3D Animation'],
  // Live-Action Masterclass Acting & Lip Sync (10)
  ['Pfcy15ZUE2c', 'Acting', 'Goodfellas — Funny How Tension Escalation', ['arguing', 'laughing', 'intimidating', 'lip-sync'], 'Live Action'],
  ['oRG2jlQWCsY', 'Lip Sync', 'Good Will Hunting — Park Bench Monologue', ['monologue', 'lip-sync', 'speaking', 'storytelling'], 'Live Action'],
  ['RPORRudmQv0', 'Lip Sync', 'The Wolf of Wall Street — High-Energy Phone Pitch', ['speaking', 'persuading', 'gesturing', 'lip-sync'], 'Live Action'],
  ['FDFdroN7d0w', 'Acting', 'Marriage Story — Kitchen Argument Escalation', ['arguing', 'shouting', 'crying', 'pacing'], 'Live Action'],
  ['opbi7d42s8E', 'Lip Sync', 'No Country for Old Men — Coin Toss Tension', ['speaking', 'intimidating', 'lip-sync', 'micro-expressions'], 'Live Action'],
  ['E5hJF0QRPnA', 'Lip Sync', 'Inglourious Basterds — Farm Interrogation', ['speaking', 'interrogating', 'prop-interaction', 'lip-sync'], 'Live Action'],
  ['GBvBu5ErSSo', 'Acting', 'Whiplash — Not Quite My Tempo Escalation', ['shouting', 'drumming', 'rage', 'slapping'], 'Live Action'],
  ['s_hFTR6qyEo', 'Acting', 'There Will Be Blood — Milkshake Physical Monologue', ['shouting', 'pacing', 'gesturing', 'rage'], 'Live Action'],
  ['6-_tIPShuwQ', 'Lip Sync', 'The Social Network — Rapid-Fire Deposition', ['speaking', 'arguing', 'lip-sync', 'micro-expressions'], 'Live Action'],
  ['JMyRACgn4ZI', 'Acting', 'The Godfather — Act Like a Man Confrontation', ['slapping', 'shouting', 'gesturing', 'acting'], 'Live Action'],
  // Live-Action Action, Parkour, Combat, Ballet & Creature (11)
  ['UtjGTrVwRr4', 'FX / VFX', 'Mad Max: Fury Road — Desert Convoy Chase', ['chasing', 'exploding', 'stunts', 'action'], 'Live Action'],
  ['fhrNgXJ__n8', 'Combat', 'The Matrix — Neo vs Morpheus Dojo Martial Arts', ['martial-arts', 'kicking', 'blocking', 'flipping'], 'Live Action'],
  ['8DajVKAkL50', 'Body Mechanics', 'The Matrix — Bullet-Time Backbend Dodge', ['dodging', 'slow-motion', 'falling', 'acrobatics'], 'Live Action'],
  ['egwR6gS9UMM', 'Combat', 'Mission: Impossible Fallout — Bathroom Brawl', ['punching', 'grappling', 'slamming', 'impact-reaction'], 'Live Action'],
  ['jxmrYgQbdT8', 'Locomotion', 'Casino Royale — Madagascar Parkour Chase', ['parkour', 'jumping', 'vaulting', 'running', 'climbing'], 'Live Action'],
  ['XfmSv0z205s', 'Body Mechanics', 'Swan Lake — Black Swan 32 Fouetté Ballet Spins', ['dancing', 'spinning', 'ballet', 'balancing'], 'Live Action'],
  ['0HoogBke26M', 'Creature', 'Jurassic Park — T-Rex Breakout & Roar', ['stomping', 'roaring', 'lunging', 'creature-locomotion'], 'Live Action'],
  ['kCXOuYGKSoo', 'Body Mechanics', 'Step Up 2 — Rain Street Dance Choreography', ['dancing', 'splashing', 'flipping', 'rhythm'], 'Live Action'],
  ['6ORYWlZxdEA', 'Combat', 'Jackie Chan First Strike — Ladder Prop Fight', ['martial-arts', 'prop-combat', 'dodging', 'flipping'], 'Live Action'],
  ['YpcIEvvHqC4', 'Combat', 'Jackie Chan Mr. Nice Guy — Construction Stunt Fight', ['martial-arts', 'vaulting', 'dodging', 'slapstick'], 'Live Action'],
  ['ZQaBYT4MxWU', 'Combat', 'The Matrix — Lobby Cartwheel & Pillar Shootout', ['cartwheel', 'flipping', 'shooting', 'acrobatics'], 'Live Action'],
];

function formatTimestamp(sec) {
  const s = Math.max(0, Math.floor(sec));
  return `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`;
}

async function getOrCreateCollection() {
  const listRes = await fetch(
    `https://video.bunnycdn.com/library/${LIBRARY_ID}/collections?page=1&itemsPerPage=100&search=${encodeURIComponent(COLLECTION_NAME)}`,
    { headers: { AccessKey: API_KEY, Accept: 'application/json' } }
  );
  if (listRes.ok) {
    const data = await listRes.json();
    const match = (data?.items || []).find((c) => c?.name?.toLowerCase() === COLLECTION_NAME.toLowerCase());
    if (match?.guid) return match.guid;
  }
  const createRes = await fetch(`https://video.bunnycdn.com/library/${LIBRARY_ID}/collections`, {
    method: 'POST',
    headers: { AccessKey: API_KEY, 'Content-Type': 'application/json', Accept: 'application/json' },
    body: JSON.stringify({ name: COLLECTION_NAME }),
  });
  if (!createRes.ok) throw new Error(`Collection create failed (${createRes.status})`);
  return (await createRes.json()).guid;
}

async function uploadMp4ToBunny(mp4Path, title, collectionId) {
  const createRes = await fetch(`https://video.bunnycdn.com/library/${LIBRARY_ID}/videos`, {
    method: 'POST',
    headers: { AccessKey: API_KEY, 'Content-Type': 'application/json', Accept: 'application/json' },
    body: JSON.stringify({ title: `[B3] ${title}`.slice(0, 120), collectionId }),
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

async function processOne(spec, idx, total, rawById, allClips, collectionId, tmpDir) {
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

    const guid = await uploadMp4ToBunny(cleanFile, cleanTitle, collectionId);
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
      batch: 3,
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
  const collectionId = await getOrCreateCollection();

  console.log(`🎬 Batch 3: processing ${BATCH3_CURATED.length} clips (collection=${collectionId}, concurrency=${CONCURRENCY})...\n`);
  const tmpDir = await fs.mkdtemp(path.join(os.tmpdir(), 'animref-b3-'));

  let cursor = 0, added = 0;
  try {
    const workers = Array.from({ length: CONCURRENCY }, async () => {
      while (cursor < BATCH3_CURATED.length) {
        const idx = cursor++;
        const ok = await processOne(BATCH3_CURATED[idx], idx, BATCH3_CURATED.length, rawById, allClips, collectionId, tmpDir);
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
  console.log(`\n🎉 Batch 3 Uploaded! Added ${added}/${BATCH3_CURATED.length} clips -> Total in movieclips-verbs.json: ${allClips.length}`);
}

main().catch((err) => {
  console.error('❌ Batch 3 failed:', err);
  process.exit(1);
});
