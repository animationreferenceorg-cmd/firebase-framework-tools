#!/usr/bin/env node
/**
 * Movieclips 8-Second Key-Moment Cutter + Bunny Stream Uploader (Unlisted Preview)
 *
 * Uses YouTube Most-Replayed heatmap data via yt-dlp to locate each clip's
 * peak action/performance moment, cuts a crisp 8-second 720p H.264 MP4 segment,
 * uploads it to Bunny Stream under "AnimRef - Movieclips Key Moments (Unlisted)",
 * and updates public/data/movieclips-verbs.json.
 *
 * Usage:
 *   node scripts/cut-movieclips-moments.mjs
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
const CLIP_SECONDS = 8;
const CONCURRENCY = 3;

function formatTimestamp(sec) {
  const s = Math.max(0, Math.floor(sec));
  const mm = String(Math.floor(s / 60)).padStart(2, '0');
  const ss = String(s % 60).padStart(2, '0');
  return `${mm}:${ss}`;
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
    body: JSON.stringify({ title: `[MC-8s] ${title}`.slice(0, 120), collectionId }),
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
      // Start 1 second before the replay peak so anticipation is included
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

async function cutClip(url, startSec, endSec, outMp4) {
  const section = `*${formatTimestamp(startSec)}-${formatTimestamp(endSec)}`;
  await execFileAsync(
    'uvx',
    [
      'yt-dlp',
      '--js-runtimes',
      'node',
      '-f',
      'bestvideo[height<=720][ext=mp4]+bestaudio[ext=m4a]/best[height<=720][ext=mp4]/best[height<=720]',
      '--download-sections',
      section,
      '--force-keyframes-at-cuts',
      '--merge-output-format',
      'mp4',
      '--postprocessor-args',
      'ffmpeg:-movflags +faststart',
      '-o',
      outMp4,
      url,
    ],
    { timeout: 60_000, maxBuffer: 10 * 1024 * 1024 }
  );
}

async function processOne(clip, index, total, collectionId, tmpDir) {
  if (clip.bunnyGuid && clip.videoUrl) {
    console.log(`  [${index + 1}/${total}] Skip (already uploaded): ${clip.title}`);
    return false;
  }

  const outMp4 = path.join(tmpDir, `${clip.video_id}.mp4`);
  try {
    const { startSec, endSec, peakSource } = await findPeakWindow(clip.url, clip.duration_seconds);
    await cutClip(clip.url, startSec, endSec, outMp4);

    const stat = await fs.stat(outMp4);
    if (stat.size < 20_000) throw new Error('Cut file too small');

    const guid = await uploadMp4ToBunny(outMp4, clip.title, collectionId);
    clip.bunnyGuid = guid;
    clip.videoUrl = `https://${STREAM_HOST}/${guid}/original`;
    clip.hlsUrl = `https://${STREAM_HOST}/${guid}/playlist.m3u8`;
    clip.bunnyThumbnailUrl = `https://${STREAM_HOST}/${guid}/thumbnail.jpg`;
    clip.clipStart = formatTimestamp(startSec);
    clip.clipEnd = formatTimestamp(endSec);
    clip.clipStartSeconds = startSec;
    clip.clipDuration = CLIP_SECONDS;
    clip.peakSource = peakSource;

    console.log(
      `  [${index + 1}/${total}] ✅ ${clip.clipStart}-${clip.clipEnd} (${peakSource}, ${(stat.size / 1024).toFixed(0)} KB) -> ${guid} | ${clip.title.slice(0, 55)}`
    );
    return true;
  } catch (err) {
    console.log(`  [${index + 1}/${total}] ❌ ${clip.title.slice(0, 50)}: ${err.message}`);
    return false;
  } finally {
    await fs.rm(outMp4, { force: true }).catch(() => {});
  }
}

async function main() {
  if (!API_KEY || !LIBRARY_ID) {
    console.error('❌ Missing BUNNY_API_KEY or BUNNY_LIBRARY_ID in .env.local');
    process.exit(1);
  }

  const clips = JSON.parse(await fs.readFile(JSON_PATH, 'utf8'));
  const collectionId = await getOrCreateCollection();
  console.log(`🎬 Bunny collection "${COLLECTION_NAME}" (${collectionId})`);
  console.log(`✂️ Cutting ${CLIP_SECONDS}s peak-moment clips for ${clips.length} videos (concurrency=${CONCURRENCY})...\n`);

  const tmpDir = await fs.mkdtemp(path.join(os.tmpdir(), 'animref-mc-cuts-'));
  let uploadedCount = 0;

  try {
    let cursor = 0;
    const workers = Array.from({ length: CONCURRENCY }, async () => {
      while (cursor < clips.length) {
        const idx = cursor++;
        const ok = await processOne(clips[idx], idx, clips.length, collectionId, tmpDir);
        if (ok) {
          uploadedCount++;
          // Save incrementally so progress persists
          await fs.writeFile(JSON_PATH, JSON.stringify(clips, null, 2), 'utf8');
        }
      }
    });
    await Promise.all(workers);
  } finally {
    await fs.rm(tmpDir, { recursive: true, force: true }).catch(() => {});
  }

  await fs.writeFile(JSON_PATH, JSON.stringify(clips, null, 2), 'utf8');
  const ready = clips.filter((c) => c.bunnyGuid && c.videoUrl).length;
  console.log(`\n🎉 Done! Newly uploaded: ${uploadedCount} | Total ready on Bunny Stream: ${ready}/${clips.length}`);
}

main().catch((err) => {
  console.error('❌ Pipeline failed:', err);
  process.exit(1);
});
