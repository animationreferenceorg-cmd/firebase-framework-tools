#!/usr/bin/env node
/**
 * Batch 2 Movieclips 8s Key-Moment Cutter + Black-Bar/Fandango Cleaner + Bunny Uploader
 *
 * Cuts 8-second heatmap peak moments for 49 new curated Movieclips scenes,
 * cleanly crops all black bars and removes any Fandango/Movieclips logo in one pass,
 * uploads directly to Bunny Stream, and appends to public/data/movieclips-verbs.json.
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
const RAW_PATH = rPath(
  'C:\\Users\\micha\\.gemini\\antigravity\\brain\\6c2ebaee-19cd-4310-86b5-1b0c85ea4848\\scratch\\movieclips_batch2_raw.json'
);
const API_KEY = (process.env.BUNNY_API_KEY || '').trim();
const LIBRARY_ID = (process.env.BUNNY_LIBRARY_ID || process.env.NEXT_PUBLIC_BUNNY_LIBRARY_ID || '').trim();
const STREAM_HOST = (process.env.NEXT_PUBLIC_BUNNY_STREAM_HOST || 'vz-cdfeb679-25c.b-cdn.net')
  .trim()
  .replace(/^https?:\/\//, '')
  .replace(/\/$/, '');
const COLLECTION_ID = 'a2e75f6a-5279-4815-a6da-e0814e2c5435';
const CLIP_SECONDS = 8;
const CONCURRENCY = 2;

function rPath(p) {
  return p;
}
const even = (n) => Math.max(2, Math.floor(n / 2) * 2);

const BATCH2_CURATED = [
  // Locomotion
  ['rDGRAHBojWE', 'Locomotion', 'Swagger Walk Cycle', ['walking', 'strutting', 'swagger', 'dancing'], 'Exaggerated confident strut walk cycle with bold hip/shoulder leads and rhythmic arm swings.'],
  ['pJCgeOAKXyg', 'Locomotion', 'Heroic March', ['walking', 'marching', 'blocking', 'striding'], 'Determined forward march with weighty stride, shield bracing, and heroic silhouette.'],
  ['bSMxl1V8FSg', 'Locomotion', 'Stumble to Sprint', ['running', 'sprinting', 'stumbling', 'accelerating'], 'Transition from awkward leg-brace running into a smooth, full-stride sprint.'],
  ['2PjZAeiU7uM', 'Locomotion', 'Brisk Walk & Crowd', ['walking', 'hurrying', 'pacing', 'carrying'], 'Fast purposeful office walking, urgent pacing, and natural crowd navigation.'],
  ['zErzJxN84iw', 'Locomotion', 'Web Swinging Arcs', ['swinging', 'flying', 'soaring', 'flipping'], 'Pendulum web-swinging momentum, mid-air pose arcs, and acrobatic trajectory shifts.'],
  ['qW2syroSQTs', 'Locomotion', 'Skateboard Chase', ['skating', 'pushing', 'carving', 'balancing'], 'Skateboarding push cycle, low center of gravity, carving turns, and vehicle grab.'],
  ['psB3Ta-5XWY', 'Locomotion', 'Acrobatic Skateboarding', ['skating', 'jumping', 'flipping', 'landing'], 'Dynamic skateboard ollies, aerial flips, and agile weight absorption on landing.'],
  ['X-KDt-G1pJ0', 'Locomotion', 'Zero-G Hallway', ['tumbling', 'wall-walking', 'grappling', 'falling'], 'Shifting gravity mechanics, rotating hallway footing, and mid-air body orientation.'],
  // Body Mechanics
  ['yRhRZB-nqOU', 'Body Mechanics', 'Heavy Bracing & Pull', ['pulling', 'bracing', 'straining', 'dragging'], 'Extreme full-body resistance, anchored feet, muscle tension, and heavy deceleration.'],
  ['Pt6VzQ_0k_I', 'Body Mechanics', 'Aerial Flip Kick', ['flipping', 'kicking', 'balancing', 'landing'], 'High-flying backflip kick with clean anticipation, mid-air twist, and martial arts landing.'],
  ['jM7Eou4bV-Q', 'Body Mechanics', 'Reflexive Dodging', ['dodging', 'flipping', 'ducking', 'punching'], 'Sharp athletic reflexes, quick torso evasions, and effortless backflip recovery.'],
  ['r8-BFx3xFJ4', 'Body Mechanics', 'Standing Backflip', ['flipping', 'jumping', 'landing', 'crouching'], 'Crisp standing backflip anticipation, tuck, rotation, and grounded superhero landing.'],
  ['4Prc1UfuokY', 'Body Mechanics', 'Power Front Kick', ['kicking', 'pushing', 'lunging', 'shouting'], 'Dramatic anticipation, forward weight drive, and explosive full-extension front kick.'],
  ['S7OWoc-j8qQ', 'Body Mechanics', 'Slapstick Slip & Fall', ['slipping', 'tripping', 'falling', 'reacting'], 'Classic physical comedy timing, sudden loss of traction, and exaggerated impact reactions.'],
  ['ddXUQu9RC4U', 'Body Mechanics', 'Slapstick Stumbling', ['tripping', 'stumbling', 'falling', 'sliding'], 'Chain-reaction slapstick stumbles, stair tumbles, and clear comedic beat timing.'],
  ['EOQeU_6vbeg', 'Body Mechanics', 'Eating & Prop Acting', ['eating', 'chewing', 'swallowing', 'reacting'], 'Expressive eating mechanics, heavy chewing, hand-to-mouth timing, and facial reactions.'],
  ['0_1NU60qHWs', 'Body Mechanics', 'Stylized Dining', ['eating', 'gesturing', 'miming', 'reacting'], 'Animated dinner-table prop handling, playful impersonations, and expressive timing.'],
  ['rmpFmJfEZXs', 'Body Mechanics', 'Comedic Dinner', ['eating', 'reacting', 'glaring', 'reaching'], 'Animated table manners, comedic eye darts, awkward pauses, and prop interaction.'],
  // Combat
  ['gmk1iStpovo', 'Combat', 'Exaggerated Kick', ['kicking', 'spinning', 'striking', 'training'], 'Hyper-stylized martial arts kicking arcs, wind-up anticipation, and impact follow-through.'],
  ['G6f0w5BRasw', 'Combat', 'Kung Fu Parrying', ['blocking', 'parrying', 'striking', 'training'], 'Rhythmic arm blocking, muscle-memory parrying, and crisp martial arts hand paths.'],
  ['zvY-EPgYB4Y', 'Combat', 'Cartoon Martial Arts', ['kicking', 'bouncing', 'rolling', 'blocking'], 'Heavy-character martial arts squash-and-stretch, belly bounces, and snappy combat poses.'],
  ['u-z5139CW1I', 'Combat', 'Tactical Boxing', ['punching', 'boxing', 'dodging', 'countering'], 'Slow-motion boxing strike breakdowns showing hip rotation, head snap, and recoil.'],
  ['2uRRExAY-8g', 'Combat', 'Grappling & Throws', ['grappling', 'throwing', 'kicking', 'slamming'], 'Fast-paced hand-to-hand grappling, body throws, and recovery rolls.'],
  ['4m15WAC5khw', 'Combat', 'Archery Draw & Release', ['archery', 'aiming', 'drawing', 'shooting'], 'Clean bow-drawing tension, shoulder alignment, breath hold, and release follow-through.'],
  ['O9Q_5-rAw_k', 'Combat', 'Rapid Archery', ['archery', 'shooting', 'dodging', 'sprinting'], 'Fast-action bow nocking, moving archery shots, and agile footwork.'],
  ['6V0r5XNUnjw', 'Combat', 'Super-Speed Brawl', ['punching', 'dodging', 'zipping', 'smashing'], 'Super-speed timing contrast, freeze-frame physical gags, and chaotic bar brawl energy.'],
  ['AZxn9md_aZI', 'Combat', 'Mechanical Combat', ['punching', 'blocking', 'dodging', 'striking'], 'Snappy robotic precision combat with rigid torso alignment and sudden mechanical snaps.'],
  ['z1hLLDMkdlM', 'Combat', 'Wing Chun Footwork', ['blocking', 'punching', 'kicking', 'parrying'], 'Clean wide-framed martial arts duel showcasing rapid centerline strikes and footwork.'],
  // Acting
  ['E-MOzwWySaQ', 'Acting', 'Drunk Acting & Sway', ['swaying', 'stumbling', 'slouching', 'reacting'], 'Loose intoxicated body language, off-balance posture, and casual superhero weight.'],
  ['bEpL6Mt_jrk', 'Acting', 'Subtle Intoxication', ['swaying', 'speaking', 'blinking', 'reacting'], 'Restrained drunk acting with heavy eyelids, delayed reactions, and subtle posture shifts.'],
  ['6f2-XlVHGcc', 'Acting', 'Panic & Nervous Tics', ['panicking', 'pacing', 'twitching', 'breathing'], 'Anxious physical tics, rapid head turns, shallow breathing, and escalating panic beats.'],
  ['3wqXNKYn-fQ', 'Acting', 'Dawning Realization', ['reacting', 'blinking', 'freezing', 'realizing'], 'Subtle facial acting shift from calm curiosity to sudden dread and realization.'],
  ['IB7BvgXIKOs', 'Acting', 'Comedic Flirting', ['flirting', 'posing', 'smiling', 'gesturing'], 'Exaggerated comedic flirting poses, awkward confidence, and clear silhouette changes.'],
  // Lip Sync
  ['9FnO3igOkOk', 'Lip Sync', 'Explosive Courtroom', ['shouting', 'accusing', 'persuading', 'speaking'], 'Iconic high-intensity courtroom lip sync, jaw tension, and escalating vocal projection.'],
  ['3nGQLQF1b6I', 'Lip Sync', 'Rapid-Fire Dialogue', ['speaking', 'gesturing', 'explaining', 'reacting'], 'Fast rhythmic comedic dialogue with expressive hand punctuation and crisp lip sync.'],
  ['1jQP0Y2T2OQ', 'Lip Sync', 'Expressive Physical Comedy', ['speaking', 'gesturing', 'exaggerating', 'reacting'], 'Broad Jim Carrey facial contortions, wild courtroom gestures, and elastic lip sync.'],
  ['b2f2Kqt_KcE', 'Lip Sync', 'Understated Delivery', ['speaking', 'dismissing', 'glancing', 'pausing'], 'Ice-cold minimal facial acting, micro eye-movements, and quiet authoritative lip sync.'],
  ['SIYkhb2NjfE', 'Lip Sync', 'Quiet Storytelling', ['speaking', 'storytelling', 'pausing', 'reflecting'], 'Intimate close-up monologue with calm vocal cadence and subtle brow/eye expression.'],
  // Creature
  ['ZYZsJYZVt5g', 'Creature', 'Gorilla Combat Weight', ['knuckle-walking', 'grappling', 'roaring', 'slamming'], 'Massive ape locomotion, heavy quadruped-to-biped weight shifts, and creature grappling.'],
  ['jFQUE_6Zhn0', 'Creature', 'Dragon Wing & Tail', ['flying', 'flapping', 'gliding', 'balancing'], 'Expressive winged creature takeoff, rhythmic wing-beat arcs, and tail-fin counterbalance.'],
  ['ZDyEERuK31Y', 'Creature', 'Aerial Dragon Flight', ['flying', 'swooping', 'banking', 'diving'], 'High-speed dragon banking, diving momentum, and responsive wing-fold aerodynamics.'],
  ['0KA8Qkw3nks', 'Creature', 'Heavy Winged Flight', ['flying', 'flapping', 'swooping', 'roaring'], 'Heavy realistic dragon wing downstrokes, body bob, and dramatic aerial swoops.'],
  ['hoT2gNErwP0', 'Creature', 'Lion Stalk & Pounce', ['stalking', 'pouncing', 'sprinting', 'lunging'], 'Live-action big-cat stealth stalking, coiled anticipation, and explosive quadruped pounce.'],
  ['mQTROspyQGs', 'Creature', 'Heavy Feline Attack', ['lunging', 'roaring', 'pouncing', 'swiping'], 'Powerful lion lunge weight, paw-swipe arcs, and aggressive quadruped momentum.'],
  // FX / VFX
  ['S1Kbym7WYzs', 'FX / VFX', 'Volcanic Explosion', ['exploding', 'blasting', 'erupting', 'billowing'], 'Massive volcanic eruption shockwave, billowing ash plumes, and flying debris arcs.'],
  ['4d-EYIZAqXc', 'FX / VFX', 'Tsunami Water Surge', ['splashing', 'surging', 'crashing', 'flooding'], 'Realistic rushing tsunami water wall, turbulent white foam, and debris fluid motion.'],
  ['W9Tdw5nG4dQ', 'FX / VFX', 'Giant Ocean Wave', ['waves', 'crashing', 'splashing', 'swelling'], 'Towering ocean wave cresting, heavy water volume, and wind-whipped spray FX.'],
  ['RLUhwGLJhsI', 'FX / VFX', 'Fire Backdraft Plume', ['burning', 'exploding', 'billowing', 'flames'], 'Real practical fire backdraft ignition, rolling flame tongues, and dense smoke expansion.'],
  ['IA5YlOXJ_PQ', 'FX / VFX', 'Slow-Mo Blast & Water', ['exploding', 'falling', 'splashing', 'diving'], 'Slow-motion structural blast combined with zero-g drop and dramatic water splash impact.'],
];

function formatTimestamp(sec) {
  const s = Math.max(0, Math.floor(sec));
  return `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`;
}

async function uploadMp4ToBunny(mp4Path, title) {
  const createRes = await fetch(`https://video.bunnycdn.com/library/${LIBRARY_ID}/videos`, {
    method: 'POST',
    headers: { AccessKey: API_KEY, 'Content-Type': 'application/json', Accept: 'application/json' },
    body: JSON.stringify({ title: `[MC-Clean] ${title}`.slice(0, 120), collectionId: COLLECTION_ID }),
  });
  if (!createRes.ok) throw new Error(`Bunny create failed (${createRes.status})`);
  const { guid } = await createRes.json();
  if (!guid) throw new Error('Missing Bunny guid');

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
    const minStart = Math.min(12, Math.max(4, Math.floor(totalDur * 0.08)));
    const maxStart = Math.max(minStart + 4, totalDur - 34 - CLIP_SECONDS);

    const heatmap = Array.isArray(info.heatmap) ? info.heatmap : [];
    const validPeaks = heatmap.filter(
      (p) => typeof p?.start_time === 'number' && p.start_time >= minStart && p.start_time <= maxStart
    );

    let startSec;
    let peakSource;
    if (validPeaks.length > 0) {
      validPeaks.sort((a, b) => (b.value || 0) - (a.value || 0));
      startSec = Math.max(minStart, Math.floor(validPeaks[0].start_time - 1));
      peakSource = 'heatmap';
    } else {
      startSec = Math.floor(Math.min(maxStart, Math.max(minStart, totalDur * 0.42)));
      peakSource = 'midpoint';
    }
    return { startSec, endSec: startSec + CLIP_SECONDS, peakSource };
  } catch {
    const totalDur = Number(fallbackDur || 150);
    const startSec = Math.max(10, Math.floor(totalDur * 0.42));
    return { startSec, endSec: startSec + CLIP_SECONDS, peakSource: 'fallback' };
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
    const key = `${m[1]}:${m[2]}:${m[3]}:${m[4]}`;
    counts.set(key, (counts.get(key) || 0) + 1);
  }
  let best = null;
  let bestCount = -1;
  for (const [k, cnt] of counts.entries()) {
    if (cnt > bestCount) { bestCount = cnt; best = k; }
  }
  const [w, h, x, y] = best.split(':').map(Number);
  return { w, h, x, y };
}

async function detectCleanCrop(inFile, origW, origH) {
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

  // Always guarantee at least 84px trimmed from bottom on 720p so Fandango/Movieclips logo NEVER survives
  const minBottomTrim = Math.round(84 * (origH / 720));
  const finalBottomTrim = Math.max(yBottomBar, minBottomTrim);

  const cropX = even(xLeft);
  const cropY = even(yTop);
  const cropW = even(origW - cropX - xRightBar);
  const cropH = even(origH - cropY - finalBottomTrim);

  return { cropW, cropH, cropX, cropY };
}

async function processOne(spec, idx, total, rawById, allClips, tmpDir) {
  const [vid, category, subCategory, verbs, studyNotes] = spec;
  if (allClips.some((c) => c.video_id === vid && c.bunnyGuid && c.cleaned)) {
    console.log(`  [${idx + 1}/${total}] Skip (already cleaned): ${vid}`);
    return false;
  }
  const raw = rawById.get(vid);
  if (!raw) {
    console.log(`  [${idx + 1}/${total}] Missing raw metadata for ${vid}`);
    return false;
  }

  const cutFile = path.join(tmpDir, `cut_${vid}.mp4`);
  const cleanFile = path.join(tmpDir, `clean_${vid}.mp4`);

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
    const { cropW, cropH, cropX, cropY } = await detectCleanCrop(cutFile, origW, origH);
    const vf = `crop=${cropW}:${cropH}:${cropX}:${cropY}`;

    await execFileAsync('ffmpeg', [
      '-y', '-i', cutFile, '-vf', vf, '-r', '24',
      '-c:v', 'libx264', '-preset', 'fast', '-crf', '21', '-pix_fmt', 'yuv420p',
      '-c:a', 'aac', '-b:a', '128k', '-movflags', '+faststart', cleanFile,
    ], { timeout: 60_000, maxBuffer: 10 * 1024 * 1024 });

    const stat = await fs.stat(cleanFile);
    if (stat.size < 20_000) throw new Error('Cleaned file too small');

    const guid = await uploadMp4ToBunny(cleanFile, raw.title);
    const bunnyThumb = `https://${STREAM_HOST}/${guid}/thumbnail.jpg`;

    const entry = {
      video_id: vid,
      title: raw.title,
      url: raw.url,
      duration: raw.duration,
      duration_seconds: raw.duration_seconds,
      views: raw.views,
      thumbnail: bunnyThumb,
      category,
      subCategory,
      verbs,
      tags: Array.from(new Set([category.toLowerCase().replace(/[^a-z0-9]+/g, '-'), ...verbs, 'live-action-reference'])),
      studyNotes,
      bunnyGuid: guid,
      videoUrl: `https://${STREAM_HOST}/${guid}/original`,
      hlsUrl: `https://${STREAM_HOST}/${guid}/playlist.m3u8`,
      bunnyThumbnailUrl: bunnyThumb,
      clipStart: formatTimestamp(startSec),
      clipEnd: formatTimestamp(endSec),
      clipStartSeconds: startSec,
      clipDuration: CLIP_SECONDS,
      peakSource,
      width: cropW,
      height: cropH,
      cleaned: true,
      cleanFilter: vf,
      batch: 2,
    };

    allClips.push(entry);
    console.log(
      `  [${idx + 1}/${total}] ✅ ${entry.clipStart}-${entry.clipEnd} (${cropW}x${cropH}, ${(stat.size / 1024).toFixed(0)} KB) -> ${guid} | ${raw.title.slice(0, 48)}`
    );
    return true;
  } catch (err) {
    console.log(`  [${idx + 1}/${total}] ❌ ${raw.title.slice(0, 45)}: ${err.message.split('\n')[0]}`);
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
  const startCount = allClips.length;

  console.log(`🎬 Processing ${BATCH2_CURATED.length} Batch 2 clips (starting total=${startCount}, concurrency=${CONCURRENCY})...\n`);
  const tmpDir = await fs.mkdtemp(path.join(os.tmpdir(), 'animref-mc-b2-'));

  let cursor = 0;
  let added = 0;
  try {
    const workers = Array.from({ length: CONCURRENCY }, async () => {
      while (cursor < BATCH2_CURATED.length) {
        const idx = cursor++;
        const ok = await processOne(BATCH2_CURATED[idx], idx, BATCH2_CURATED.length, rawById, allClips, tmpDir);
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
  console.log(`\n🎉 Batch 2 Done! Added ${added} clean 8s clips -> Total in movieclips-verbs.json: ${allClips.length}`);
}

main().catch((err) => {
  console.error('❌ Batch 2 failed:', err);
  process.exit(1);
});
