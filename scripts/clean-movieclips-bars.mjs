#!/usr/bin/env node
/**
 * Clean Movieclips 8s Key-Moment Cuts:
 *  - Detects exact top/bottom/left/right black bars while ignoring the bottom-left Fandango logo
 *  - Crops out all black bars cleanly (which also removes the Fandango logo on letterboxed films)
 *  - Applies FFmpeg delogo on the bottom-left corner for full-frame 16:9 clips where Fandango overlaps picture
 *  - Re-uploads clean MP4 to Bunny Stream, removes the previous uncropped Bunny video,
 *    and updates public/data/movieclips-verbs.json with clean URLs and true dimensions.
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
const API_KEY = (process.env.BUNNY_API_KEY || '').trim();
const LIBRARY_ID = (process.env.BUNNY_LIBRARY_ID || process.env.NEXT_PUBLIC_BUNNY_LIBRARY_ID || '').trim();
const STREAM_HOST = (process.env.NEXT_PUBLIC_BUNNY_STREAM_HOST || 'vz-cdfeb679-25c.b-cdn.net')
  .trim()
  .replace(/^https?:\/\//, '')
  .replace(/\/$/, '');
const COLLECTION_NAME = 'AnimRef - Movieclips Key Moments (Unlisted)';
const CONCURRENCY = 4;

const even = (n) => Math.max(2, Math.floor(n / 2) * 2);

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
    body: JSON.stringify({ title: `[MC-Clean] ${title}`.slice(0, 120), collectionId }),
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

async function deleteBunnyVideo(guid) {
  if (!guid) return;
  await fetch(`https://video.bunnycdn.com/library/${LIBRARY_ID}/videos/${guid}`, {
    method: 'DELETE',
    headers: { AccessKey: API_KEY, Accept: 'application/json' },
  }).catch(() => {});
}

async function probeDimensions(filePath) {
  const { stdout } = await execFileAsync('ffprobe', [
    '-v', 'error',
    '-select_streams', 'v:0',
    '-show_entries', 'stream=width,height',
    '-of', 'json',
    filePath,
  ]);
  const data = JSON.parse(stdout);
  const s = data?.streams?.[0] || {};
  return { width: Number(s.width || 1280), height: Number(s.height || 720) };
}

function parseBestCrop(stderr) {
  const matches = [...stderr.matchAll(/crop=(\d+):(\d+):(\d+):(\d+)/g)];
  if (!matches.length) return null;
  // Take median/mode of the second half of frames to avoid dark fade-in frames
  const tail = matches.slice(Math.floor(matches.length / 3));
  const counts = new Map();
  for (const m of tail) {
    const key = `${m[1]}:${m[2]}:${m[3]}:${m[4]}`;
    counts.set(key, (counts.get(key) || 0) + 1);
  }
  let best = null;
  let bestCount = -1;
  for (const [k, cnt] of counts.entries()) {
    if (cnt > bestCount) {
      bestCount = cnt;
      best = k;
    }
  }
  const [w, h, x, y] = best.split(':').map(Number);
  return { w, h, x, y };
}

async function detectCleanCrop(inFile, origW, origH) {
  // 1. Right half detects top & bottom black bars WITHOUT the bottom-left Fandango logo
  const rightRun = await execFileAsync('ffmpeg', [
    '-i', inFile,
    '-vf', 'crop=iw/2:ih:iw/2:0,cropdetect=26:2:0',
    '-f', 'null', '-',
  ], { maxBuffer: 10 * 1024 * 1024 }).catch((e) => e);
  const rightCrop = parseBestCrop(rightRun.stderr || '');

  // 2. Top half detects left & right pillarbox bars WITHOUT the bottom-left Fandango logo
  const topRun = await execFileAsync('ffmpeg', [
    '-i', inFile,
    '-vf', 'crop=iw:ih/2:0:0,cropdetect=26:2:0',
    '-f', 'null', '-',
  ], { maxBuffer: 10 * 1024 * 1024 }).catch((e) => e);
  const topCrop = parseBestCrop(topRun.stderr || '');

  let yTop = rightCrop ? rightCrop.y : 0;
  let yBottomBar = rightCrop ? origH - (rightCrop.y + rightCrop.h) : 0;
  let xLeft = topCrop ? topCrop.x : 0;
  let xRightBar = topCrop ? origW - (topCrop.x + topCrop.w) : 0;

  // Guard against overly dark scenes producing wild crops (keep at least 55% height and 65% width)
  if (origH - yTop - yBottomBar < origH * 0.55) {
    yTop = 0;
    yBottomBar = 0;
  }
  if (origW - xLeft - xRightBar < origW * 0.65) {
    xLeft = 0;
    xRightBar = 0;
  }

  // Add 2px safety trim on detected black bars so no faint border line survives
  if (yTop >= 8) yTop += 2;
  if (yBottomBar >= 8) yBottomBar += 2;
  if (xLeft >= 8) xLeft += 2;
  if (xRightBar >= 8) xRightBar += 2;

  const cropX = even(xLeft);
  const cropY = even(yTop);
  const cropW = even(origW - cropX - xRightBar);
  const cropH = even(origH - cropY - yBottomBar);

  // If the bottom black bar was < 64px, the Fandango logo (approx x=24..300, bottom 14..78px in 720p)
  // likely overlaps the bottom-left of the live picture — apply a clean delogo there!
  const needsDelogo = yBottomBar < 64;

  return { cropW, cropH, cropX, cropY, yTop, yBottomBar, needsDelogo };
}

async function processClip(clip, idx, total, collectionId, tmpDir) {
  if (clip.cleaned) {
    console.log(`  [${idx + 1}/${total}] Skip (already cleaned): ${clip.title.slice(0, 50)}`);
    return false;
  }

  const inFile = path.join(tmpDir, `in_${clip.video_id}.mp4`);
  const outFile = path.join(tmpDir, `out_${clip.video_id}.mp4`);

  try {
    // Download existing 8s cut from Bunny Stream with Referer
    const res = await fetch(clip.videoUrl, {
      headers: {
        Referer: 'https://animationreference.org/',
        'User-Agent': 'Mozilla/5.0',
      },
    });
    if (!res.ok) throw new Error(`Download failed (${res.status})`);
    const arrBuf = await res.arrayBuffer();
    await fs.writeFile(inFile, Buffer.from(arrBuf));

    const { width: origW, height: origH } = await probeDimensions(inFile);
    const { cropW, cropH, cropX, cropY, yBottomBar, needsDelogo } = await detectCleanCrop(inFile, origW, origH);

    const filters = [];
    if (cropW < origW || cropH < origH) {
      filters.push(`crop=${cropW}:${cropH}:${cropX}:${cropY}`);
    }
    if (needsDelogo) {
      // Scale Fandango logo box proportionally to cropped height
      const scale = origH / 720;
      const dx = Math.max(2, Math.round(22 * scale));
      const dw = Math.min(cropW - dx - 4, Math.round(285 * scale));
      const dh = Math.min(cropH - 8, Math.round(66 * scale));
      const dy = Math.max(2, cropH - dh - Math.round(10 * scale));
      filters.push(`delogo=x=${dx}:y=${dy}:w=${dw}:h=${dh}:show=0`);
    }

    const vf = filters.length > 0 ? filters.join(',') : 'null';

    await execFileAsync('ffmpeg', [
      '-y',
      '-i', inFile,
      '-vf', vf,
      '-r', '24',
      '-c:v', 'libx264',
      '-preset', 'fast',
      '-crf', '21',
      '-pix_fmt', 'yuv420p',
      '-c:a', 'aac',
      '-b:a', '128k',
      '-movflags', '+faststart',
      outFile,
    ], { timeout: 60_000, maxBuffer: 10 * 1024 * 1024 });

    const stat = await fs.stat(outFile);
    if (stat.size < 20_000) throw new Error('Cleaned file too small');

    const oldGuid = clip.bunnyGuid;
    const newGuid = await uploadMp4ToBunny(outFile, clip.title, collectionId);

    clip.bunnyGuid = newGuid;
    clip.videoUrl = `https://${STREAM_HOST}/${newGuid}/original`;
    clip.hlsUrl = `https://${STREAM_HOST}/${newGuid}/playlist.m3u8`;
    clip.bunnyThumbnailUrl = `https://${STREAM_HOST}/${newGuid}/thumbnail.jpg`;
    clip.width = cropW;
    clip.height = cropH;
    clip.cleaned = true;
    clip.cleanFilter = vf;

    // Remove the previous uncropped Bunny video to keep collection clean
    await deleteBunnyVideo(oldGuid);

    console.log(
      `  [${idx + 1}/${total}] ✅ ${origW}x${origH} -> ${cropW}x${cropH} (bottomBar=${yBottomBar}px${needsDelogo ? ' +delogo' : ''}) -> ${newGuid} | ${clip.title.slice(0, 42)}`
    );
    return true;
  } catch (err) {
    console.log(`  [${idx + 1}/${total}] ❌ ${clip.title.slice(0, 45)}: ${err.message}`);
    return false;
  } finally {
    await fs.rm(inFile, { force: true }).catch(() => {});
    await fs.rm(outFile, { force: true }).catch(() => {});
  }
}

async function main() {
  if (!API_KEY || !LIBRARY_ID) {
    console.error('❌ Missing BUNNY_API_KEY or BUNNY_LIBRARY_ID');
    process.exit(1);
  }

  const clips = JSON.parse(await fs.readFile(JSON_PATH, 'utf8'));
  const collectionId = await getOrCreateCollection();
  console.log(`🧹 Cleaning black bars & Fandango watermarks for ${clips.length} clips (concurrency=${CONCURRENCY})...\n`);

  const tmpDir = await fs.mkdtemp(path.join(os.tmpdir(), 'animref-mc-clean-'));
  let cleanedCount = 0;

  try {
    let cursor = 0;
    const workers = Array.from({ length: CONCURRENCY }, async () => {
      while (cursor < clips.length) {
        const idx = cursor++;
        const ok = await processClip(clips[idx], idx, clips.length, collectionId, tmpDir);
        if (ok) {
          cleanedCount++;
          await fs.writeFile(JSON_PATH, JSON.stringify(clips, null, 2), 'utf8');
        }
      }
    });
    await Promise.all(workers);
  } finally {
    await fs.rm(tmpDir, { recursive: true, force: true }).catch(() => {});
  }

  await fs.writeFile(JSON_PATH, JSON.stringify(clips, null, 2), 'utf8');
  const totalClean = clips.filter((c) => c.cleaned).length;
  console.log(`\n🎉 Done! Newly cleaned: ${cleanedCount} | Total cleaned: ${totalClean}/${clips.length}`);
}

main().catch((err) => {
  console.error('❌ Clean pipeline failed:', err);
  process.exit(1);
});
