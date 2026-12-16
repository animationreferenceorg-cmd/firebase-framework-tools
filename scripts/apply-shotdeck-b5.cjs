#!/usr/bin/env node
/**
 * ShotDeck Visual Audit & Firestore Import for Batch 5
 */

const fs = require('fs');
const path = require('path');
const admin = require('firebase-admin');
require('dotenv').config({ path: '.env.local' });
require('dotenv').config({ path: '.env' });

const JSON_PATH = path.join(__dirname, '..', 'public', 'data', 'movieclips-verbs.json');
const BUNNY_API_KEY = (process.env.BUNNY_API_KEY || '').trim();
const BUNNY_LIBRARY_ID = (process.env.BUNNY_LIBRARY_ID || process.env.NEXT_PUBLIC_BUNNY_LIBRARY_ID || '').trim();

const DROP_B5 = new Set([
  'mD9dpzvdKyo', // paper map insert
  'ppunAo8ckBc', // Binge Society corner watermark
  'kvMCtCgDLtg', // too dark nighttime car
]);

const EX = {
  liveAction: 'Ixj5gmVniClzvp8eZj8O',
  anim2d: '00YSaHyKCqexOMjP3qx5',
  anim3d: 'ow0rPQMBTZLttD4efIcS',
  stopMotion: '0QMiWIv5oF9tqXQWxSYn',
  stepped: 'gNcpatqKRnzwPUU5YTGJ',
  pixar: 'tDQWcpdvaPLuLcS8eP0V',
  disney: 'OTB2I1VtXoB5xNvw6tby',
  dreamworks: 'SaLSYvWsiFLygTVc7CwD',
  ghibli: 'gKjXN4ykHkjRorife1BF',
  walking: '0r59cXoM1zJD0JE73hlY',
  running: 'LV6GiJMlAkokTTy8KUv3',
  fighting: 'm0CyxY6mfwH1NA4cODUE',
  bodyMechanics: 'azUEkxAG1UGy9VUe7U56',
  acting: '7GjU9a66aYCz7Rz1tblf',
  dialogue: 'QduuhZShfVia769JT3XT',
  creature: '2TuH0WAoEqOP4uMii89h',
  jumping: 'QoheetDwRPYLb3Wj23hk',
  rage: 'sELPDaqm4McYpac1qRs4',
  action: 'QVQEqkbOTtGgdM3U7LXh',
  impact: '4eM7RPaC5NpePJHlihTS',
  facial: 'QIiVyUhM8REmxEbnT4bD',
  comedy: 'bOg04EH3OnZWyaKSTsyd',
  vfx: 'JnNo18EyCB8UvqHXZvBl',
};

const SD_B5 = {
  'MluOuNU38dE': ['Moana — Toddler Acting & Living Ocean Water FX', 'FX / VFX', 'Medium Wide', 'Eye Level', 'Tracking / Dolly', 'Natural Daylight', 'Luminous Turquoise Water & Sand', 'Single Biped', 'Dynamic', ['water-vfx', 'toddler-walk', 'reacting', '3d-animation'], 'Disney 3D fluid dynamics paired with charming toddler weight, wide-eyed curiosity, and parting ocean walls.', 'disney'],
  'moSFlvxnbgk': ['Frozen — Elsa Strut & Theatrical Singing', 'Acting', 'Wide Shot', 'Low Angle', 'Tracking / Dolly', 'Neon / Stylized', 'Ice Blue Crystal & Royal Violet', 'Single Biped', 'Dynamic', ['strutting', 'singing', 'posing', '3d-animation', 'character-acting'], 'Confident theatrical stride and dramatic wide-arm singing pose with shimmering cape and hair secondary motion.', 'disney'],
  '4LhIen5ALww': ['Coco — Miguel Guitar Playing & Singing', 'Acting', 'Wide Shot', 'Eye Level', 'Crane / Aerial', 'Night / Stylized', 'Warm Marigold Orange & Indigo', 'Crowd / Group', 'Dynamic', ['singing', 'playing-guitar', 'gesturing', '3d-animation', 'character-acting'], 'Lively Pixar musical performance combining accurate guitar strumming mechanics with exuberant body rhythm.', 'pixar'],
  'jrmZIgVoQw4': ['Wallace & Gromit — Stop-Motion Train Chase', 'Locomotion', 'Medium Wide', 'Eye Level', 'Tracking / Dolly', 'Warm Interior', 'Cozy Clay Earth Tones & Brass', 'Two-Character Interaction', 'Explosive', ['chasing', 'prop-interaction', 'slapstick', 'stop-motion'], 'All-time Aardman claymation masterpiece showing frantic track-laying timing, subtle eyebrow acting, and kinetic staging.', 'laika'],
  'BgXDYiHhp5Y': ['Lilo & Stitch — Classic 2D Sibling Acting', 'Acting', 'Medium Close-Up', 'Eye Level', 'Static / Locked', 'Soft Diffused', 'Warm Hawaiian Terracotta & Stitch Blue', 'Two-Character Interaction', 'Dynamic', ['reacting', 'gesturing', 'comedic-acting', '2d-animation', 'character-acting'], 'Chris Sanders 2D animation brimming with organic squash-and-stretch facial shapes and sharp comedic timing.', 'disney'],
  'rubRpPgbY_w': ['Akira — 1988 Hand-Drawn Top-Down Intersection Chase', 'FX / VFX', 'Overhead / Top-Down', 'High Angle', 'Static / Locked', 'Night / Neon', 'Midnight Asphalt & Headlight Beams', 'Crowd / Group', 'Explosive', ['driving', 'sliding', 'chasing', '2d-animation', 'vfx'], 'Landmark 1988 Japanese hand-drawn cel animation showcasing crisp overhead perspective, vehicle drift, and light trails.', '2d'],
  'Um-PlX6oPBQ': ['The Lego Movie — Master Builder Mech Action', 'Body Mechanics', 'Wide Shot', 'Low Angle', 'Tracking / Dolly', 'Backlit / Dramatic', 'Construction Yellow & Fiery Sunset', 'Mech / Robot', 'Explosive', ['stomping', 'building', 'stepped-motion', '3d-animation', 'mech-walk'], 'Inventive stepped-frame 3D animation mimicking real stop-motion LEGO bricks with explosive scale and crisp poses.', '3d'],
  'R4_TpYjS_Cs': ['Turning Red — Stylized 3D Panic & Red Panda Acting', 'Acting', 'Medium Shot', 'Eye Level', 'Static / Locked', 'Natural Daylight', 'Bright Pixar Coral Red & Mint', 'Two-Character Interaction', 'Explosive', ['panicking', 'reacting', 'exaggerating', '3d-animation', 'character-acting'], 'Anime-inspired Pixar 3D character acting with huge expressive eyes, snappy pose jumps, and furry silhouette contrast.', 'pixar'],
  'vPOgiR5aUWE': ['My Neighbor Totoro — Rain Bus Stop & Catbus Arrival', 'Creature', 'Wide Shot', 'Eye Level', 'Static / Locked', 'Night / Rain', 'Deep Forest Green & Warm Catbus Glow', 'Quadruped / Animal', 'Dynamic', ['creature-locomotion', 'running', 'splashing', '2d-animation'], 'Iconic Studio Ghibli 2D rain atmosphere and fantastical multi-legged Catbus sprint with luminous glowing headlights.', 'ghibli'],
  'WUNi11V49I8': ['Finding Nemo — Bruce the Shark Underwater Lunge', 'Creature', 'Medium Wide', 'Low Angle', 'Handheld', 'Night / Underwater', 'Deep Ocean Teal & Razor White Teeth', 'Creature', 'Explosive', ['swimming', 'lunging', 'chasing', '3d-animation', 'creature-animation'], 'Powerful underwater creature lunge demonstrating massive jaw anticipation, fin propulsion, and fluid drag.', 'pixar'],
  'DzkhVVFRIIg': ['Crouching Tiger, Hidden Dragon — Jen vs Shu Lien Sword Duel', 'Combat', 'Medium Wide', 'Eye Level', 'Tracking / Dolly', 'Warm Interior', 'Rich Wood Courtyard & Flowing White Silk', 'Two-Character Interaction', 'Explosive', ['sword-fight', 'parrying', 'martial-arts', 'combat'], 'Benchmark wuxia swordsmanship showcasing blistering blade-parry speed, fluid weight shifts, and silk secondary motion.', 'live'],
  'bMQ0xwAE-X8': ['The Road to El Dorado — Tulio & Miguel 2D Comedic Acting', 'Acting', 'Medium Shot', 'Eye Level', 'Static / Locked', 'Warm Stylized', 'Rich Purple Shadow & Golden Skin', 'Two-Character Interaction', 'Dynamic', ['arguing', 'gesturing', 'comedic-acting', '2d-animation', 'character-acting'], 'Expressive DreamWorks 2D buddy-comedy acting filled with overlapping hand gestures, snappy head turns, and banter.', 'dreamworks'],
  'B8j5IA0L_MI': ['The Raid — Hallway Martial Arts Choreography', 'Combat', 'Medium Wide', 'Eye Level', 'Handheld', 'Cool Diffused', 'Gritty Concrete Gray & Tactical Black', 'Crowd / Group', 'Explosive', ['martial-arts', 'kicking', 'punching', 'grappling', 'combat'], 'Relentless Pencak Silat hallway combat demonstrating blistering strike combinations, knee/elbow arcs, and visceral impact.', 'live'],
  'VwIIDzrVVdc': ['Oldboy — Side-Scrolling Corridor Hammer Brawl', 'Combat', 'Wide Shot', 'Eye Level', 'Tracking / Dolly', 'Cool Practical', 'Sickly Green Corridor & Deep Shadow', 'Crowd / Group', 'Explosive', ['brawling', 'swinging', 'stumbling', 'exhaustion', 'combat'], 'Iconic single-take side-scrolling corridor brawl capturing raw physical fatigue, heavy swings, and wide-shot spacing.', 'live'],
  'LVpnmOXvBR0': ['Die Hard — Rooftop Jump & Fireball Explosion', 'FX / VFX', 'Wide Shot', 'High Angle', 'Tilt / Pan', 'Night / Fire-Lit', 'Blazing Orange Fireball & Night Sky', 'Single Biped', 'Explosive', ['jumping', 'exploding', 'fire', 'falling', 'vfx'], 'Classic practical action stunt combining a high-stakes rooftop leap with a billowing real-world roof explosion.', 'live'],
  'fuEG_PSb_Ts': ['Hot Fuzz — Comedic Fence Vault & Crash', 'Locomotion', 'Medium Wide', 'Eye Level', 'Tracking / Dolly', 'Natural Daylight', 'Suburban English Green & Dark Fence', 'Single Biped', 'Explosive', ['jumping', 'vaulting', 'crashing', 'slapstick'], 'Razor-sharp Edgar Wright physical comedy contrasting an athletic fence vault with a catastrophic full-body crash.', 'live'],
  'dKJa-KQNjQU': ['Speed — Highway Gap Bus Jump Stunt', 'FX / VFX', 'Wide Shot', 'Low Angle', 'Tracking / Dolly', 'Natural Daylight', 'Bright LA Concrete & Steel Blue', 'Elemental FX', 'Explosive', ['jumping', 'vehicle-stunt', 'crashing', 'action'], 'Real practical 50-foot highway-gap bus jump demonstrating heavy vehicle launch trajectory, mid-air pitch, and suspension slam.', 'live'],
  'bSi7h_A-Jrc': ['The Fifth Element — Leeloo Agile Sci-Fi Martial Arts', 'Combat', 'Wide Shot', 'Eye Level', 'Tracking / Dolly', 'Warm Stylized', 'Space-Opera Blue & Warm Amber', 'Crowd / Group', 'Explosive', ['kicking', 'flipping', 'martial-arts', 'dodging', 'combat'], 'Stylized sci-fi martial arts contrasting graceful opera framing with explosive spinning kicks and acrobatic dodges.', 'live'],
  '4kmOp1fSr4g': ['Knives Out — Benoit Blanc Donut Monologue', 'Lip Sync', 'Medium Close-Up', 'Eye Level', 'Static / Locked', 'Warm Interior', 'Rich Library Mahogany & Suit Tweed', 'Two-Character Interaction', 'Measured', ['monologue', 'lip-sync', 'speaking', 'character-acting'], 'Delightful Daniel Craig character lip sync with expressive Southern cadence, playful eyebrow raises, and sharp timing.', 'live'],
  'qw0kuEG7NR8': ['American Beauty — Living Room Physical Comedy & Acting', 'Acting', 'Wide Shot', 'Eye Level', 'Static / Locked', 'Soft Diffused', 'Suburban Cream & Soft Natural Light', 'Two-Character Interaction', 'Measured', ['reacting', 'gesturing', 'comedic-acting', 'character-acting'], 'Clean wide-shot domestic staging highlighting contrasting character energy levels and sharp comedic posture shifts.', 'live'],
  'EQCf1YAzPsg': ['Eternal Sunshine — Emotional Confrontation & Departure', 'Acting', 'Medium Shot', 'Eye Level', 'Handheld', 'Soft Diffused', 'Cool Overcast & Vibrant Blue Hair', 'Two-Character Interaction', 'Measured', ['crying', 'arguing', 'walking-away', 'character-acting'], 'Naturalistic emotional acting capturing impulsive physical turns, hurt silence, and grounded dramatic weight.', 'live'],
};

function slugTag(raw) {
  return String(raw || '').toLowerCase().trim().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');
}

function initDb() {
  const projectId = process.env.FIREBASE_PROJECT_ID;
  const clientEmail = process.env.FIREBASE_CLIENT_EMAIL;
  const privateKey = (process.env.FIREBASE_PRIVATE_KEY || '').replace(/^"|"$/g, '').replace(/\\n/g, '\n');
  if (projectId && clientEmail && privateKey.includes('BEGIN PRIVATE KEY')) {
    admin.initializeApp({ credential: admin.credential.cert({ projectId, clientEmail, privateKey }) });
  } else {
    admin.initializeApp({
      credential: admin.credential.applicationDefault(),
      projectId: projectId || process.env.GOOGLE_CLOUD_PROJECT || 'aniamtion-reference',
    });
  }
  return admin.firestore();
}

async function deleteBunnyVideo(guid) {
  if (!guid || !BUNNY_API_KEY || !BUNNY_LIBRARY_ID) return;
  await fetch(`https://video.bunnycdn.com/library/${BUNNY_LIBRARY_ID}/videos/${guid}`, {
    method: 'DELETE',
    headers: { AccessKey: BUNNY_API_KEY },
  }).catch(() => {});
}

function getCatIds(clip, studioTag) {
  const ids = new Set(['cat_cinema_action_reference']);
  const v = new Set(clip.verbs || []);
  if (studioTag === 'live') ids.add(EX.liveAction);
  if (v.has('3d-animation')) { ids.add(EX.anim3d); ids.add('cat_feature_animation_acting'); }
  if (v.has('2d-animation')) { ids.add(EX.anim2d); ids.add('cat_feature_animation_acting'); ids.add('cat_2d_stop_motion_animation'); }
  if (v.has('stop-motion')) { ids.add(EX.stopMotion); ids.add('cat_feature_animation_acting'); ids.add('cat_2d_stop_motion_animation'); }
  if (v.has('stepped-motion')) ids.add(EX.stepped);
  if (studioTag === 'pixar') ids.add(EX.pixar);
  if (studioTag === 'disney') ids.add(EX.disney);
  if (studioTag === 'dreamworks') ids.add(EX.dreamworks);
  if (studioTag === 'ghibli') ids.add(EX.ghibli);

  if (clip.category === 'Locomotion') {
    if (v.has('jumping') || v.has('vaulting')) { ids.add(EX.jumping); ids.add('cat_parkour_chase'); }
    if (v.has('slapstick')) { ids.add('cat_slapstick_physical_comedy'); ids.add(EX.comedy); }
  } else if (clip.category === 'Combat') {
    ids.add(EX.fighting); ids.add(EX.action); ids.add('cat_sword_martial_arts');
  } else if (clip.category === 'Body Mechanics') {
    ids.add(EX.bodyMechanics);
  } else if (clip.category === 'Acting') {
    ids.add(EX.acting); ids.add(EX.facial); ids.add('cat_crying_emotional_acting');
    if (v.has('comedic-acting')) ids.add(EX.comedy);
  } else if (clip.category === 'Lip Sync') {
    ids.add(EX.dialogue); ids.add(EX.acting); ids.add(EX.facial); ids.add('cat_lip_sync_monologues');
  } else if (clip.category === 'Creature') {
    ids.add(EX.creature); ids.add('cat_horse_quadruped_locomotion');
  } else if (clip.category === 'FX / VFX') {
    ids.add(EX.vfx); ids.add('cat_explosions_fire_water_fx');
  }
  return Array.from(ids);
}

async function main() {
  const allRaw = JSON.parse(fs.readFileSync(JSON_PATH, 'utf8'));
  const db = initDb();

  const toDrop = allRaw.filter((c) => DROP_B5.has(c.video_id));
  await Promise.all(toDrop.map((c) => deleteBunnyVideo(c.bunnyGuid)));
  console.log(`🗑️ Deleted ${toDrop.length} flagged Batch 5 clips from Bunny Stream.`);

  const kept = allRaw.filter((c) => !DROP_B5.has(c.video_id) && c.bunnyGuid && c.videoUrl);
  const upgradedNew = [];
  const finalAll = kept.map((clip) => {
    const sd = SD_B5[clip.video_id];
    if (!sd) return clip;
    const [
      cleanTitle, primaryCat, shotSize, cameraAngle, cameraMovement,
      lighting, colorPalette, subjectType, energyLevel, verbs, animNote, studioTag,
    ] = sd;
    const thumb = clip.bunnyThumbnailUrl || clip.thumbnail;
    const fullDesc = `${animNote} [ShotDeck: ${shotSize} · ${cameraAngle} · ${cameraMovement} · ${lighting} · ${colorPalette} · ${energyLevel} Energy · 24 FPS]`;
    const tags = Array.from(new Set([
      ...verbs.map(slugTag), slugTag(primaryCat), slugTag(shotSize), slugTag(cameraAngle),
      slugTag(cameraMovement), slugTag(lighting), slugTag(subjectType),
      '24fps', 'cinema-reference', 'animation-reference',
    ])).filter(Boolean);

    const updated = {
      ...clip,
      title: cleanTitle, category: primaryCat, subCategory: `${shotSize} · ${cameraAngle}`,
      verbs, tags, thumbnail: thumb, studyNotes: fullDesc,
      shotSize, cameraAngle, cameraMovement, lighting, colorPalette, subjectType, energyLevel,
      studioTag, shotDeckAudited: true,
    };
    upgradedNew.push(updated);
    return updated;
  });

  fs.writeFileSync(JSON_PATH, JSON.stringify(finalAll, null, 2), 'utf8');

  const folderId = 'Y0gS1RiYZsdUu4TP47GI';
  const batch = db.batch();
  for (const clip of upgradedNew) {
    batch.set(
      db.collection('videos').doc(`mc_verb_${clip.video_id}`),
      {
        type: 'video', mediaType: 'video',
        title: clip.title, description: clip.studyNotes,
        thumbnailUrl: clip.bunnyThumbnailUrl || clip.thumbnail,
        posterUrl: clip.bunnyThumbnailUrl || clip.thumbnail,
        videoUrl: clip.videoUrl, previewUrl: clip.videoUrl, hlsUrl: clip.hlsUrl || '',
        bunnyGuid: clip.bunnyGuid,
        tags: clip.tags,
        categoryIds: getCatIds(clip, clip.studioTag),
        categories: [clip.category],
        shotSize: clip.shotSize, cameraAngle: clip.cameraAngle, cameraMovement: clip.cameraMovement,
        lighting: clip.lighting, colorPalette: clip.colorPalette, subjectType: clip.subjectType,
        energyLevel: clip.energyLevel, shotDeckAudited: true,
        isShort: false, status: 'published', folderId,
        source: 'cinema-action-verbs', sourcePlatform: 'bunny', importSource: 'cinema-action-verbs',
        fps: 24, duration: clip.clipDuration || 8,
        width: clip.width || 1278, height: clip.height || 532,
        createdAt: admin.firestore.FieldValue.serverTimestamp(),
        updatedAt: admin.firestore.FieldValue.serverTimestamp(),
      },
      { merge: true }
    );
  }
  await batch.commit();
  console.log(`🎉 Imported ${upgradedNew.length} ShotDeck-audited Batch 5 clips -> Total verified library: ${finalAll.length} clips!`);
}

main().catch((err) => { console.error(err); process.exit(1); });
