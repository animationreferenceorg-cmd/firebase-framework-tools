#!/usr/bin/env node
/**
 * Walk Cycles & Movie Walking Scenes Cutter + Clean Cropper + Bunny Uploader
 *
 * Cuts 8–10s clean walking loops from both dedicated live-action walk-cycle
 * studio references (preserving full feet & grids) and iconic movie walking scenes,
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
  'C:\\Users\\micha\\.gemini\\antigravity\\brain\\6c2ebaee-19cd-4310-86b5-1b0c85ea4848\\scratch\\walk_cycles_raw.json';
const API_KEY = (process.env.BUNNY_API_KEY || '').trim();
const LIBRARY_ID = (process.env.BUNNY_LIBRARY_ID || process.env.NEXT_PUBLIC_BUNNY_LIBRARY_ID || '').trim();
const STREAM_HOST = (process.env.NEXT_PUBLIC_BUNNY_STREAM_HOST || 'vz-cdfeb679-25c.b-cdn.net')
  .trim()
  .replace(/^https?:\/\//, '')
  .replace(/\/$/, '');
const COLLECTION_NAME = 'AnimRef - Walk Cycles & Walking Refs';
const CLIP_SECONDS = 9;
const CONCURRENCY = 2;

const even = (n) => Math.max(2, Math.floor(n / 2) * 2);

// [video_id, category, subCategory, verbs, studyNotes, isStudioRef]
const WALK_CURATED = [
  // Dedicated Studio Walk Cycles (Front / Side / Grid / Slow Motion)
  ['G8Veye-N0A4', 'Locomotion', 'Female Walk Cycle (Front & Side)', ['walking', 'walk-cycle', 'side-view', 'slow-motion'], 'Clean front and side-view studio walk cycle with grid overlay for tracking hip sway, foot roll, and arm swing.', true],
  ['vq9A5FD8G5w', 'Locomotion', 'Athletic Male Walk Cycle (Front & Side)', ['walking', 'walk-cycle', 'side-view', 'slow-motion'], 'Front and side-view athletic male walk cycle with reference grid showing crisp heel-strike and push-off.', true],
  ['L3_em686qEE', 'Locomotion', 'Heavy Male Walk Cycle (Front & Side)', ['walking', 'walk-cycle', 'heavy-walk', 'slow-motion'], 'Front and side-view heavier build walk cycle demonstrating lateral weight shift and grounded footfalls.', true],
  ['wpfoARyxQpc', 'Locomotion', 'Exhausted Walk Cycle', ['walking', 'walk-cycle', 'exhausted-walk', 'dragging'], 'Fatigued, low-energy walk cycle showing slumped shoulders, heavy drag, and delayed arm swing.', true],
  ['_GN8Od19uBs', 'Locomotion', 'Long-Stride Female Walk', ['walking', 'walk-cycle', 'striding', 'slow-motion'], 'Purposeful long-stride walk cycle in slow motion highlighting extended leg reach and pelvis rotation.', true],
  ['F-Xy3_ln_BY', 'Locomotion', 'Casual Male Walk Cycle', ['walking', 'walk-cycle', 'casual-walk', 'side-view'], 'Relaxed everyday male walk cycle captured cleanly for natural spacing and timing study.', true],
  ['Mol0lrRBy3g', 'Locomotion', 'Happy Bounce Walk (Side View)', ['walking', 'walk-cycle', 'happy-walk', 'side-view'], 'Upbeat side-view happy walk cycle showing higher vertical bounce, lively chest lead, and brisk arm arcs.', true],
  ['xyA6LR2Els4', 'Locomotion', 'Sneaky Walk Cycle (Live Action)', ['walking', 'sneaking', 'tiptoeing', 'walk-cycle'], 'Live-action sneaky walk reference with lowered center of gravity, cautious toe-first placement, and pauses.', true],
  ['HVS6wMY8uNM', 'Locomotion', 'Personality Walk Cycles', ['walking', 'walk-cycle', 'strutting', 'character-walk'], 'Multiple live-action character walk variations contrasting attitude, rhythm, and posture.', true],
  ['pzos6QcS7vE', 'Locomotion', 'Expressive Personality Walk', ['walking', 'walk-cycle', 'strutting', 'character-walk'], 'Character walk cycle study focused on attitude, hip lead, and expressive secondary motion.', true],
  ['g_VgUr7FftA', 'Locomotion', 'VFX Side-View Walk Reference', ['walking', 'walk-cycle', 'side-view', 'casual-walk'], 'Clean full-body live-action walking reference shot specifically for animation & VFX matching.', true],
  ['qHexBb35ens', 'Creature', 'Cat Walk Cycle (Side Profile)', ['walking', 'walk-cycle', 'quadruped', 'stalking'], 'Clean side-profile feline walk cycle showing shoulder blade pistons, spine flex, and four-beat footfalls.', true],
  ['5no0VfXDj4s', 'Creature', 'Cat Walk, Run & Sneak Reference', ['walking', 'sneaking', 'quadruped', 'walk-cycle'], 'Live-action cat locomotion reference contrasting casual walk, low sneak, and bounding run.', true],
  // Iconic Movie Walking Scenes
  ['HVEqy6K18Yo', 'Locomotion', 'Iconic Swagger Strut Walk', ['walking', 'strutting', 'swagger', 'walk-cycle'], 'Saturday Night Fever opening strut: rhythmic pelvis lead, confident arm swing, and musical step timing.', false],
  ['NgrM4_JMi9w', 'Locomotion', 'Stairs Dance & Strut Walk', ['walking', 'dancing', 'strutting', 'descending'], 'Joker stairs descent: loose theatrical swagger, exaggerated chest puffs, and expressive step rhythm.', false],
  ['dlXSJ83T9Lg', 'Locomotion', 'Eccentric Flailing Gait', ['walking', 'running', 'swaying', 'comedic-walk'], 'Jack Sparrow signature off-balance run/walk with loose wrists, wide lateral sway, and comedic footwork.', false],
  ['LkWQvzrv6gI', 'Locomotion', 'Confident Poise Entrance Walk', ['walking', 'strutting', 'balancing', 'character-walk'], 'Jack Sparrow dock entrance: composed upright posture and seamless step-off timing.', false],
  ['5ptUMe9eqYE', 'Locomotion', 'Exaggerated Silly Walk', ['walking', 'walk-cycle', 'comedic-walk', 'striding'], 'Monty Python Ministry of Silly Walks: extreme leg extensions, off-beat timing, and eccentric silhouette.', false],
  ['3OLIgEua4PU', 'Locomotion', 'Limp-to-Normal Gait Transition', ['walking', 'limping', 'walk-cycle', 'character-walk'], 'Keyser Soze walk: seamless physical transformation from heavy asymmetrical limp to smooth confident stride.', false],
  ['XPtVZ69lomk', 'Locomotion', 'Robotic Heavy Human Walk', ['walking', 'marching', 'heavy-walk', 'robotic'], 'Terminator T-800 walk: locked torso, zero wasted motion, mechanical heel-strike, and relentless pacing.', false],
  ['TYsulVXpgYg', 'Creature', 'Heavy Biped Mech Walk', ['walking', 'heavy-walk', 'stomping', 'robotic'], 'RoboCop ED-209 heavy bipedal mech walk showing reverse-joint legs, hydraulic weight, and stomp recoil.', false],
  ['19-Pp7e4jjs', 'Creature', 'Biped Mech Stomp Cycle', ['walking', 'heavy-walk', 'stomping', 'robotic'], 'Heavy mechanical biped walk cycle demonstrating massive weight transfer and damped impact settling.', false],
  ['flpA8jx6af4', 'Locomotion', 'Armored Heavy Walk', ['walking', 'heavy-walk', 'marching', 'stomping'], 'Bulky power-armor walk showing wide stance, restricted shoulder swing, and heavy footfalls.', false],
  ['km40jvV5lhM', 'Locomotion', 'Cartoon Sneaky Tiptoe Walk', ['walking', 'sneaking', 'tiptoeing', 'comedic-walk'], 'Kronk stealth walk: classic 2D animation sneaky tiptoe, wall-hug poses, and rhythmic comedic pauses.', false],
  ['sMGEfVCILLQ', 'Locomotion', 'Classic Cartoon Tiptoe Walk', ['walking', 'sneaking', 'tiptoeing', 'walk-cycle'], 'Tom & Jerry tiptoe walk: squash-and-stretch sneaky strides with exaggerated foot lift and holds.', false],
  ['qVqmJD2A3sY', 'Locomotion', '3D Animated Stealth Walk', ['walking', 'sneaking', 'creeping', 'tiptoeing'], 'Monsters University library sneak: careful weight placement, creeping posture, and freeze-on-noise beats.', false],
  ['yv4yhs1o4Po', 'Locomotion', 'Exaggerated Live-Action Sneak', ['walking', 'sneaking', 'tiptoeing', 'comedic-walk'], 'Grinch tiptoe sneak: rubbery live-action physicality, high knees, and mischievous creeping silhouette.', false],
  ['kPcEFHA3X0c', 'Locomotion', 'Comedic Glide & Balance', ['skating', 'gliding', 'balancing', 'comedic-walk'], 'Charlie Chaplin roller-skating glide: effortless physical balance, near-falls, and silent-film timing.', false],
  ['ueAsO0Gq8vI', 'Locomotion', 'Quirky Eccentric Walk', ['walking', 'comedic-walk', 'stumbling', 'character-walk'], 'Mr. Bean quirky stride: upright stiff torso, awkward arm posture, and comedic rhythm.', false],
  ['goHEebEPfRw', 'Locomotion', 'Relentless Mechanical Sprint', ['running', 'sprinting', 'chasing', 'robotic'], 'Terminator T-1000 sprint: razor-sharp forward lean, flat blade hands, and zero-fatigue stride.', false],
  ['yXYRFY5GSO8', 'Acting', 'Sad Heavy Dragging Walk', ['walking', 'sad-walk', 'dragging', 'slumping'], 'Inside Out Sadness walk: collapsed posture, heavy foot drag, and clear emotional weight in locomotion.', false],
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
  const created = await createRes.json();
  return created.guid;
}

async function uploadMp4ToBunny(mp4Path, title, collectionId) {
  const createRes = await fetch(`https://video.bunnycdn.com/library/${LIBRARY_ID}/videos`, {
    method: 'POST',
    headers: { AccessKey: API_KEY, 'Content-Type': 'application/json', Accept: 'application/json' },
    body: JSON.stringify({ title: `[Walk] ${title}`.slice(0, 120), collectionId }),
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

async function findWalkWindow(url, fallbackDur, isStudioRef) {
  try {
    const { stdout } = await execFileAsync(
      'uvx',
      ['yt-dlp', '--skip-download', '--dump-json', url],
      { timeout: 30_000, maxBuffer: 15 * 1024 * 1024 }
    );
    const info = JSON.parse(stdout);
    const totalDur = Number(info.duration || fallbackDur || 30);

    // If short studio walk clip (<= 13s), take cleanly from 0 to min(totalDur, 10)
    if (totalDur <= 13) {
      return { startSec: 0, endSec: Math.min(totalDur, 10), peakSource: 'full-short' };
    }
    if (isStudioRef && totalDur <= 35) {
      const startSec = Math.min(3, Math.floor(totalDur * 0.12));
      return { startSec, endSec: Math.min(totalDur, startSec + CLIP_SECONDS), peakSource: 'studio-mid' };
    }

    const minStart = Math.min(10, Math.max(2, Math.floor(totalDur * 0.08)));
    const endBuffer = totalDur > 90 ? 28 : 6;
    const maxStart = Math.max(minStart + 3, totalDur - endBuffer - CLIP_SECONDS);

    const heatmap = Array.isArray(info.heatmap) ? info.heatmap : [];
    const validPeaks = heatmap.filter(
      (p) => typeof p?.start_time === 'number' && p.start_time >= minStart && p.start_time <= maxStart
    );

    if (validPeaks.length > 0) {
      validPeaks.sort((a, b) => (b.value || 0) - (a.value || 0));
      const startSec = Math.max(minStart, Math.floor(validPeaks[0].start_time - 1));
      return { startSec, endSec: Math.min(totalDur, startSec + CLIP_SECONDS), peakSource: 'heatmap' };
    }
    const startSec = Math.floor(Math.min(maxStart, Math.max(minStart, totalDur * 0.35)));
    return { startSec, endSec: Math.min(totalDur, startSec + CLIP_SECONDS), peakSource: 'midpoint' };
  } catch {
    const totalDur = Number(fallbackDur || 60);
    if (totalDur <= 13) return { startSec: 0, endSec: Math.min(totalDur, 10), peakSource: 'fallback' };
    const startSec = Math.max(3, Math.floor(totalDur * 0.3));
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

async function detectCleanCrop(inFile, origW, origH, isMovieclips, isStudioRef) {
  // Never crop studio walk-cycle grids unless there are clear black letterbox bars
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

  if (isStudioRef) {
    // Preserve feet & full studio frame; only strip large black bars >= 24px
    if (yTop < 24) yTop = 0;
    if (yBottomBar < 24) yBottomBar = 0;
    if (xLeft < 24) xLeft = 0;
    if (xRightBar < 24) xRightBar = 0;
  } else {
    if (yTop >= 8) yTop += 2;
    if (yBottomBar >= 8) yBottomBar += 2;
    if (xLeft >= 8) xLeft += 2;
    if (xRightBar >= 8) xRightBar += 2;
  }

  let finalBottomTrim = yBottomBar;
  if (isMovieclips) {
    const minBottomTrim = Math.round(84 * (origH / 720));
    finalBottomTrim = Math.max(yBottomBar, minBottomTrim);
  }

  const cropX = even(xLeft);
  const cropY = even(yTop);
  const cropW = even(origW - cropX - xRightBar);
  const cropH = even(origH - cropY - finalBottomTrim);
  return { cropW, cropH, cropX, cropY };
}

async function processOne(spec, idx, total, rawById, allClips, collectionId, tmpDir) {
  const [vid, category, subCategory, verbs, studyNotes, isStudioRef] = spec;
  if (allClips.some((c) => c.video_id === vid && c.bunnyGuid && c.cleaned)) {
    console.log(`  [${idx + 1}/${total}] Skip (already uploaded): ${vid}`);
    return false;
  }
  const raw = rawById.get(vid);
  if (!raw) {
    console.log(`  [${idx + 1}/${total}] Missing raw metadata for ${vid}`);
    return false;
  }

  const cutFile = path.join(tmpDir, `cut_${vid}.mp4`);
  const cleanFile = path.join(tmpDir, `clean_${vid}.mp4`);
  const isMovieclips = String(raw.channel || '').toLowerCase() === 'movieclips';

  try {
    const { startSec, endSec, peakSource } = await findWalkWindow(raw.url, raw.duration_seconds, isStudioRef);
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
    const { cropW, cropH, cropX, cropY } = await detectCleanCrop(cutFile, origW, origH, isMovieclips, isStudioRef);
    const vf = cropW < origW || cropH < origH ? `crop=${cropW}:${cropH}:${cropX}:${cropY}` : 'null';

    await execFileAsync('ffmpeg', [
      '-y', '-i', cutFile, '-vf', vf, '-r', '24',
      '-c:v', 'libx264', '-preset', 'fast', '-crf', '21', '-pix_fmt', 'yuv420p',
      '-c:a', 'aac', '-b:a', '128k', '-movflags', '+faststart', cleanFile,
    ], { timeout: 60_000, maxBuffer: 10 * 1024 * 1024 });

    const stat = await fs.stat(cleanFile);
    if (stat.size < 15_000) throw new Error('Cleaned file too small');

    const guid = await uploadMp4ToBunny(cleanFile, `${subCategory} - ${raw.title}`, collectionId);
    const bunnyThumb = `https://${STREAM_HOST}/${guid}/thumbnail.jpg`;
    const actualDur = Math.max(1, Math.round(endSec - startSec));

    const entry = {
      video_id: vid,
      title: raw.title,
      channel: raw.channel,
      url: raw.url,
      duration: raw.duration,
      duration_seconds: raw.duration_seconds,
      views: raw.views,
      thumbnail: bunnyThumb,
      category,
      subCategory,
      verbs,
      tags: Array.from(new Set(['walk-cycle', 'walking-reference', ...verbs, isStudioRef ? 'studio-walk-cycle' : 'cinema-walk'])),
      studyNotes,
      bunnyGuid: guid,
      videoUrl: `https://${STREAM_HOST}/${guid}/original`,
      hlsUrl: `https://${STREAM_HOST}/${guid}/playlist.m3u8`,
      bunnyThumbnailUrl: bunnyThumb,
      clipStart: formatTimestamp(startSec),
      clipEnd: formatTimestamp(endSec),
      clipStartSeconds: startSec,
      clipDuration: actualDur,
      peakSource,
      width: cropW,
      height: cropH,
      cleaned: true,
      cleanFilter: vf,
      isStudioWalkRef: isStudioRef,
      batch: 3,
    };

    allClips.push(entry);
    console.log(
      `  [${idx + 1}/${total}] ✅ ${entry.clipStart}-${entry.clipEnd} (${cropW}x${cropH}, ${(stat.size / 1024).toFixed(0)} KB) -> ${guid} | ${subCategory}`
    );
    return true;
  } catch (err) {
    console.log(`  [${idx + 1}/${total}] ❌ ${subCategory} (${vid}): ${err.message.split('\n')[0]}`);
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

  console.log(`🚶 Processing ${WALK_CURATED.length} walk-cycle & walking clips (collection=${collectionId}, concurrency=${CONCURRENCY})...\n`);
  const tmpDir = await fs.mkdtemp(path.join(os.tmpdir(), 'animref-walks-'));

  let cursor = 0;
  let added = 0;
  try {
    const workers = Array.from({ length: CONCURRENCY }, async () => {
      while (cursor < WALK_CURATED.length) {
        const idx = cursor++;
        const ok = await processOne(WALK_CURATED[idx], idx, WALK_CURATED.length, rawById, allClips, collectionId, tmpDir);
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
  console.log(`\n🎉 Walks Batch Done! Added ${added} clean walk clips -> Total in movieclips-verbs.json: ${allClips.length}`);
}

main().catch((err) => {
  console.error('❌ Walk pipeline failed:', err);
  process.exit(1);
});
