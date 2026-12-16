// Exports all published, non-short videos from Firestore to a static JSON file
// (public/data/videos-snapshot.json) that public pages read instead of querying
// Firestore per visitor. Run manually or via `npm run export:videos`; also runs
// automatically before `next build` (prebuild). If Firestore credentials are not
// available it keeps the existing committed snapshot and exits successfully.
const fs = require('fs');
const path = require('path');
const admin = require('firebase-admin');
require('dotenv').config({ path: '.env.local' });
require('dotenv').config({ path: '.env' });

const OUT_FILE = path.join(__dirname, '..', 'public', 'data', 'videos-snapshot.json');
// Shared with src/lib/video-availability.ts: hosts whose files no longer load.
const UNAVAILABLE_HOSTS = new Set(require('../src/lib/unavailable-video-hosts.json').hosts);
function isAvailable(url) {
  try {
    const host = new URL(url).hostname.toLowerCase();
    for (const unavailable of UNAVAILABLE_HOSTS) {
      if (host === unavailable || host.endsWith('.' + unavailable)) return false;
    }
    return true;
  } catch { return true; }
}

function initDb() {
  const projectId = process.env.FIREBASE_PROJECT_ID;
  const clientEmail = process.env.FIREBASE_CLIENT_EMAIL;
  const privateKey = (process.env.FIREBASE_PRIVATE_KEY || '').replace(/^"|"$/g, '').replace(/\\n/g, '\n');
  if (projectId && clientEmail && privateKey.includes('BEGIN PRIVATE KEY')) {
    admin.initializeApp({ credential: admin.credential.cert({ projectId, clientEmail, privateKey }) });
  } else {
    // Firebase App Hosting / Cloud Build, or a developer authenticated with
    // `gcloud auth application-default login`.
    //
    // applicationDefault() is passed explicitly rather than relying on a bare
    // initializeApp(): without it, local ADC was not picked up and the probe
    // below failed with UNAUTHENTICATED, silently keeping a stale snapshot.
    // projectId is passed too, since ADC alone does not always resolve it.
    admin.initializeApp({
      credential: admin.credential.applicationDefault(),
      projectId:
        projectId ||
        process.env.GOOGLE_CLOUD_PROJECT ||
        process.env.GCLOUD_PROJECT ||
        'aniamtion-reference',
    });
  }
  return admin.firestore();
}

/** Re-initialises against Application Default Credentials, discarding the
 * previously configured app. Used when the env-var service account is present
 * but no longer valid — a deleted or rotated key leaves FIREBASE_PRIVATE_KEY
 * sitting in .env.local, which would otherwise fail the probe and silently
 * publish a stale snapshot. */
async function retryWithAdc() {
  await Promise.all(admin.apps.map((app) => app && app.delete()));
  admin.initializeApp({
    credential: admin.credential.applicationDefault(),
    projectId:
      process.env.FIREBASE_PROJECT_ID ||
      process.env.GOOGLE_CLOUD_PROJECT ||
      process.env.GCLOUD_PROJECT ||
      'aniamtion-reference',
  });
  const db = admin.firestore();
  await db.collection('videos').limit(1).get();
  return db;
}

(async () => {
  let db;
  try {
    db = initDb();
    await db.collection('videos').limit(1).get(); // credential probe
  } catch (initError) {
    try {
      console.warn('Configured credentials rejected — falling back to ADC.', initError.message);
      db = await retryWithAdc();
    } catch (e) {
      if (fs.existsSync(OUT_FILE)) {
        console.warn('No Firestore credentials available — keeping existing snapshot.', e.message);
        process.exit(0);
      }
      console.error('No Firestore credentials and no existing snapshot:', e.message);
      process.exit(1);
    }
  }

function toMillis(val) {
  if (!val) return 0;
  if (typeof val === 'number' && !isNaN(val)) return val;
  if (typeof val.toMillis === 'function') return val.toMillis();
  if (val.seconds) return val.seconds * 1000;
  if (typeof val === 'string') {
    const p = Date.parse(val);
    if (!isNaN(p)) return p;
  }
  return 0;
}

  const snap = await db.collection('videos').get();
  const videos = snap.docs
    .map(d => ({ id: d.id, ...d.data() }))
    .filter(v => v.status !== 'draft' && v.status !== 'archived' && v.isShort !== true && isAvailable(v.videoUrl))
    .map(v => ({
      id: v.id,
      type: v.type || 'video',
      title: v.title || '',
      description: v.description || '',
      thumbnailUrl: v.thumbnailUrl || '',
      posterUrl: (/cdninstagram\.com|fbcdn\.net|reflix\.dev/i.test(v.posterUrl || '') ? v.thumbnailUrl : (v.posterUrl || v.thumbnailUrl)) || '',
      videoUrl: v.videoUrl || '',
      tags: v.tags || [],
      categoryIds: v.categoryIds || [],
      categories: v.categories || [],
      isShort: false,
      status: 'published',
      ...(v.uploader ? { uploader: v.uploader } : {}),
      ...(v.originalUrl ? { originalUrl: v.originalUrl } : {}),
      ...(v.author_name ? { author_name: v.author_name } : {}),
      ...(v.fps ? { fps: v.fps } : {}),
      ...(v.duration ? { duration: v.duration } : {}),
      ...(v.width ? { width: v.width } : {}),
      ...(v.height ? { height: v.height } : {}),
      ...(v.shotSize ? { shotSize: v.shotSize } : {}),
      ...(v.cameraAngle ? { cameraAngle: v.cameraAngle } : {}),
      ...(v.cameraMovement ? { cameraMovement: v.cameraMovement } : {}),
      ...(v.lighting ? { lighting: v.lighting } : {}),
      ...(v.colorPalette ? { colorPalette: v.colorPalette } : {}),
      ...(v.energyLevel ? { energyLevel: v.energyLevel } : {}),
      createdAt: (v.importSource === 'sakugabooru' || v.importSource)
        ? (toMillis(v.updatedAt) || toMillis(v.importedAt) || toMillis(v.createdAt) || Date.now())
        : (toMillis(v.createdAt) || toMillis(v.uploadedAt) || toMillis(v.updatedAt) || toMillis(v.importedAt) || null),
    }))
    // Newest first, so all new references appear towards the top
    .sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0));

  fs.mkdirSync(path.dirname(OUT_FILE), { recursive: true });
  fs.writeFileSync(OUT_FILE, JSON.stringify(videos));
  const mb = (fs.statSync(OUT_FILE).size / 1024 / 1024).toFixed(2);
  console.log(`Exported ${videos.length} published videos to ${path.relative(process.cwd(), OUT_FILE)} (${mb} MB)`);

  const INITIAL_FILE = path.join(path.dirname(OUT_FILE), 'initial-videos.json');
  // Balanced mix for initial render so home page is not dominated by any single source
  const isSpecial = v => v.source === 'sketchfab' || (v.id && v.id.startsWith('sf_')) || v.source === 'artstation' || (v.id && v.id.startsWith('as_')) || v.source === 'pinterest' || (v.id && v.id.startsWith('pin_'));
  const isAnime = v => v.source === 'sakugabooru' || (v.id && (v.id.startsWith('sakuga') || v.id.startsWith('saku_'))) || (v.videoUrl && v.videoUrl.includes('sakugabooru'));
  const specialList = videos.filter(isSpecial);
  const animeList = videos.filter(isAnime);
  const regularAll = videos.filter(v => !isAnime(v) && !isSpecial(v));
  // Interleave newly-imported cinema verb clips with existing regular references so initial render stays balanced
  const mcVerbs = regularAll.filter(v => v.id && v.id.startsWith('mc_verb_'));
  const otherRegular = regularAll.filter(v => !(v.id && v.id.startsWith('mc_verb_')));
  const regularList = [];
  let mcIdx = 0, orIdx = 0;
  while (regularList.length < 60 && (orIdx < otherRegular.length || mcIdx < mcVerbs.length)) {
    // At most 1 cinema verb clip per 4 regular slots (capped at 10 in the initial 60)
    if (mcIdx < Math.min(10, mcVerbs.length) && regularList.length % 4 === 0) {
      regularList.push(mcVerbs[mcIdx++]);
    } else if (orIdx < otherRegular.length) {
      regularList.push(otherRegular[orIdx++]);
    } else if (mcIdx < mcVerbs.length) {
      regularList.push(mcVerbs[mcIdx++]);
    }
  }
  const initialVideos = [];
  let r = 0, a = 0, s = 0;
  while (initialVideos.length < 60 && (r < regularList.length || a < animeList.length || s < specialList.length)) {
    if (s < specialList.length && initialVideos.length % 5 === 0) {
      initialVideos.push(specialList[s++]);
    } else if (r < regularList.length && initialVideos.length % 3 !== 0) {
      initialVideos.push(regularList[r++]);
    } else if (a < animeList.length) {
      initialVideos.push(animeList[a++]);
    } else if (r < regularList.length) {
      initialVideos.push(regularList[r++]);
    }
  }
  fs.writeFileSync(INITIAL_FILE, JSON.stringify(initialVideos));
  const initialKb = (fs.statSync(INITIAL_FILE).size / 1024).toFixed(1);
  console.log(`Exported ${initialVideos.length} initial videos to ${path.relative(process.cwd(), INITIAL_FILE)} (${initialKb} KB)`);
  process.exit(0);
})().catch(e => { console.error('FATAL:', e); process.exit(1); });
