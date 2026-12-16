#!/usr/bin/env node
/**
 * Imports the 40 cleaned 8-second cinema action/verb clips from
 * public/data/movieclips-verbs.json into Firestore `videos`, creates 10 new
 * SEO-focused categories in `categories`, links each clip to both new and
 * matching existing categories, and enriches tags for site-wide discovery.
 *
 * Usage:
 *   node scripts/import-movieclips-seo.cjs
 */

const fs = require('fs');
const path = require('path');
const admin = require('firebase-admin');
require('dotenv').config({ path: '.env.local' });
require('dotenv').config({ path: '.env' });

const JSON_PATH = path.join(__dirname, '..', 'public', 'data', 'movieclips-verbs.json');
const FOLDER_NAME = 'Cinema Action Verbs';

// Existing Firestore category IDs to cross-link so clips appear across established pages
const EXISTING_CAT = {
  liveAction: 'Ixj5gmVniClzvp8eZj8O',
  running: 'LV6GiJMlAkokTTy8KUv3',
  fighting: 'm0CyxY6mfwH1NA4cODUE',
  bodyMechanics: 'azUEkxAG1UGy9VUe7U56',
  acting: '7GjU9a66aYCz7Rz1tblf',
  dialogue: 'QduuhZShfVia769JT3XT',
  creature: '2TuH0WAoEqOP4uMii89h',
  animals: 'AdnmZ4NrkTfuRcDbh2zV',
  jumping: 'QoheetDwRPYLb3Wj23hk',
  throwing: 'tyrKbv0Czx2syRMf1K0b',
  catch: 'e0KSQ5Xs7uAU4gSBqpdV',
  sneak: '6ujFe7iury7WgbGD6SXA',
  rage: 'sELPDaqm4McYpac1qRs4',
  action: 'QVQEqkbOTtGgdM3U7LXh',
  impact: '4eM7RPaC5NpePJHlihTS',
  balance: 'f7ITzfb9KOQRky1h382P',
  spinning: 'bW1Q1niBKGNtLUtzWiND',
  facialExpressions: 'QIiVyUhM8REmxEbnT4bD',
  comedy: 'bOg04EH3OnZWyaKSTsyd',
  walking: '0r59cXoM1zJD0JE73hlY',
  tripping: '8aULwSttQZHRJ77EAvEQ',
  flips: 'epfOiDy6l50o4BWYE1kg',
  eating: 'q6qzUVlYVceEtNEryYZl',
  dragon: 'RAJhqtM6rCqEfNyL52fQ',
  flying: 'RNxV9WLXFjD7Dt3J6DYL',
  vfx: 'JnNo18EyCB8UvqHXZvBl',
  endlessReference: 'IIWHPekJXwBe5ht3yhPd',
  walkLower: 'JWAv4AKX00LhIN92xYnE',
};

// 10 new high-SEO-value categories (deterministic doc IDs for idempotency)
const NEW_SEO_CATEGORIES = [
  {
    id: 'cat_cinema_action_reference',
    slug: 'cinema-action-reference',
    title: 'Cinema Action Reference',
    description:
      'Curated 8-second live-action film reference clips for animators studying body mechanics, combat choreography, locomotion, acting, and creature movement at 24 FPS.',
    tags: ['cinema-reference', 'live-action-reference', 'action-verbs', 'film-study', 'Action'],
    match: () => true,
  },
  {
    id: 'cat_parkour_chase',
    slug: 'parkour-chase',
    title: 'Parkour & Chase',
    description:
      'Live-action sprinting, rooftop parkour, vaulting, directional weight shifts, and foot-chase locomotion reference for character animation.',
    tags: ['parkour', 'chase', 'running', 'sprinting', 'vaulting', 'locomotion', 'Action'],
    match: (c) =>
      c.category === 'Locomotion' &&
      c.verbs.some((v) => ['running', 'sprinting', 'parkour', 'chasing', 'vaulting'].includes(v)),
  },
  {
    id: 'cat_climbing_scaling',
    slug: 'climbing-scaling',
    title: 'Climbing & Scaling',
    description:
      'Vertical climbing, wall scaling, grip effort, ledge leaps, and stair-sprint animation reference clips.',
    tags: ['climbing', 'scaling', 'gripping', 'leaping', 'locomotion', 'Action'],
    match: (c) => c.verbs.some((v) => ['climbing', 'climbing-stairs', 'gripping'].includes(v)),
  },
  {
    id: 'cat_sword_martial_arts',
    slug: 'sword-fighting-martial-arts',
    title: 'Sword Fighting & Martial Arts',
    description:
      'Live-action sword duels, katana choreography, Wing Chun, heavyweight boxing, grappling, and martial arts combat reference for animators.',
    tags: ['sword-fight', 'martial-arts', 'boxing', 'fencing', 'kicking', 'punching', 'combat', 'Action'],
    match: (c) => c.category === 'Combat',
  },
  {
    id: 'cat_heavy_lifting_weight',
    slug: 'heavy-lifting-weight',
    title: 'Heavy Lifting & Weight',
    description:
      'Heavy lifting, straining, pushing, baseball pitching torque, and suspended weight body mechanics reference clips.',
    tags: ['heavy-lift', 'weight-shift', 'lifting', 'pushing', 'throwing', 'pitching', 'body-mechanics', 'Action'],
    match: (c) =>
      c.category === 'Body Mechanics' &&
      c.verbs.some((v) => ['lifting', 'pushing', 'throwing', 'pitching', 'catching', 'hanging'].includes(v)),
  },
  {
    id: 'cat_falling_acrobatics',
    slug: 'falling-acrobatics',
    title: 'Falling & Acrobatics',
    description:
      'Mid-air falling arcs, high leaps, diving, suspended dangling weight, and acrobatic motion reference for animators.',
    tags: ['falling', 'acrobatics', 'leaping', 'diving', 'body-mechanics', 'Action'],
    match: (c) => c.verbs.some((v) => ['falling', 'diving', 'flipping', 'leaping'].includes(v)),
  },
  {
    id: 'cat_dancing_rhythm',
    slug: 'dancing-rhythm',
    title: 'Dancing & Rhythm',
    description:
      'Expressive live-action dance choreography, hip-hop isolations, jazz strutting, spinning, and mechanical/robotic movement reference.',
    tags: ['dancing', 'dance-reference', 'spinning', 'rhythm', 'strutting', 'body-mechanics', 'Action'],
    match: (c) => c.verbs.includes('dancing'),
  },
  {
    id: 'cat_lip_sync_monologues',
    slug: 'lip-sync-monologues',
    title: 'Lip Sync & Monologues',
    description:
      'Close-up film monologues, persuasive speeches, subtle eye darts, and facial micro-expressions for 2D and 3D lip-sync animation study.',
    tags: ['lip-sync', 'monologue', 'dialogue', 'speaking', 'facial-acting', 'Action'],
    match: (c) => c.category === 'Lip Sync',
  },
  {
    id: 'cat_crying_emotional_acting',
    slug: 'crying-emotional-acting',
    title: 'Crying & Emotional Acting',
    description:
      'Character acting reference covering emotional breakdowns, crying, rage escalation, hysterical laughter, arguments, and silent pantomime.',
    tags: ['emotional-acting', 'crying', 'arguing', 'laughing', 'pantomime', 'acting', 'Action'],
    match: (c) => c.category === 'Acting',
  },
  {
    id: 'cat_horse_quadruped_locomotion',
    slug: 'horse-quadruped-locomotion',
    title: 'Horse & Quadruped Locomotion',
    description:
      'Horse galloping, rearing, dog bounding, gorilla knuckle-walking, and big-cat stalking & pouncing reference for creature animators.',
    tags: ['horse-gallop', 'quadruped', 'creature-locomotion', 'raptor', 'lion', 'gorilla', 'animals', 'Action'],
    match: (c) => c.category === 'Creature' && !c.verbs.includes('flying'),
  },
  {
    id: 'cat_walk_cycles_strutting',
    slug: 'walk-cycles-strutting',
    title: 'Walk Cycles & Strutting',
    description:
      'Live-action walk cycles, confident swagger struts, heroic marches, brisk crowd walks, and skateboarding balance reference for animators.',
    tags: ['walk-cycle', 'walking', 'strutting', 'swagger', 'marching', 'skating', 'locomotion', 'Action'],
    match: (c) => c.verbs.some((v) => ['walking', 'strutting', 'marching', 'skating', 'swinging'].includes(v)),
  },
  {
    id: 'cat_slapstick_physical_comedy',
    slug: 'slapstick-physical-comedy',
    title: 'Slapstick & Physical Comedy',
    description:
      'Classic physical comedy timing, slipping, tripping, stumbling, drunk swaying, and exaggerated pratfall reactions for character animators.',
    tags: ['slapstick', 'physical-comedy', 'slipping', 'tripping', 'stumbling', 'comedy', 'body-mechanics', 'Action'],
    match: (c) => c.verbs.some((v) => ['slipping', 'tripping', 'stumbling', 'swaying', 'exaggerating'].includes(v)),
  },
  {
    id: 'cat_archery_weapon_handling',
    slug: 'archery-weapon-handling',
    title: 'Archery & Weapon Handling',
    description:
      'Bow draw tension, rapid archery nocking, knife throwing, and weapon choreography reference for game and film animators.',
    tags: ['archery', 'bow-and-arrow', 'weapon-animation', 'aiming', 'throwing', 'combat', 'Action'],
    match: (c) => c.verbs.some((v) => ['archery', 'aiming', 'drawing', 'shooting', 'fencing', 'slashing'].includes(v)),
  },
  {
    id: 'cat_eating_prop_interaction',
    slug: 'eating-prop-interaction',
    title: 'Eating & Prop Interaction',
    description:
      'Expressive eating mechanics, chewing, dining table acting, and hand-to-prop interaction reference clips at 24 FPS.',
    tags: ['eating', 'prop-interaction', 'dining', 'chewing', 'acting', 'body-mechanics', 'Action'],
    match: (c) => c.verbs.some((v) => ['eating', 'chewing', 'swallowing'].includes(v)),
  },
  {
    id: 'cat_dragon_winged_flight',
    slug: 'dragon-winged-flight',
    title: 'Dragon & Winged Flight',
    description:
      'Dragon wing-beat cycles, takeoff thrust, aerial banking, swooping, and winged creature flight reference for animators.',
    tags: ['dragon', 'winged-flight', 'flying', 'flapping', 'swooping', 'creature-animation', 'Action'],
    match: (c) => c.category === 'Creature' && c.verbs.some((v) => ['flying', 'flapping', 'swooping'].includes(v)),
  },
  {
    id: 'cat_explosions_fire_water_fx',
    slug: 'explosions-fire-water-fx',
    title: 'Explosions, Fire & Water FX',
    description:
      'Volcanic explosions, practical fire backdraft plumes, tsunami surges, and giant ocean wave fluid dynamics reference for FX animators.',
    tags: ['fx-reference', 'vfx', 'explosions', 'fire', 'water-splash', 'tsunami', 'waves', 'Medium'],
    match: (c) => c.category === 'FX / VFX',
  },
  {
    id: 'cat_side_view_walk_cycles',
    slug: 'side-view-walk-cycles',
    title: 'Side-View Walk Cycles',
    description:
      'Clean live-action front and side-view studio walk cycle reference footage with grids, slow-motion footfalls, and full-body proportions for animators.',
    tags: ['walk-cycle', 'side-view', 'walk-cycle-reference', 'studio-walk-cycle', 'locomotion', 'Action'],
    match: (c) => Boolean(c.isStudioWalkRef) || (c.verbs || []).includes('side-view'),
  },
  {
    id: 'cat_sneaky_tiptoe_walks',
    slug: 'sneaky-tiptoe-walks',
    title: 'Sneaky & Tiptoe Walks',
    description:
      'Sneaky walk cycles, tiptoeing, creeping, and stealth locomotion reference across live action, 2D, and 3D animation.',
    tags: ['sneaky-walk', 'sneaking', 'tiptoeing', 'creeping', 'walk-cycle', 'locomotion', 'Action'],
    match: (c) => (c.verbs || []).some((v) => ['sneaking', 'tiptoeing', 'creeping'].includes(v)),
  },
  {
    id: 'cat_heavy_mech_limp_walks',
    slug: 'heavy-mech-limp-walks',
    title: 'Heavy, Mech & Limp Walks',
    description:
      'Heavy armored walks, biped mech stomps, robotic gaits, exhausted drags, and asymmetrical limping walk cycle references.',
    tags: ['heavy-walk', 'mech-walk', 'robotic', 'limping', 'exhausted-walk', 'walk-cycle', 'Action'],
    match: (c) =>
      (c.verbs || []).some((v) => ['heavy-walk', 'stomping', 'robotic', 'limping', 'exhausted-walk'].includes(v)),
  },
  {
    id: 'cat_character_comedic_walks',
    slug: 'character-comedic-walks',
    title: 'Character & Comedic Walks',
    description:
      'Expressive personality walk cycles, swagger struts, eccentric comedic gaits, happy bounces, and sad dragging walks for character animation.',
    tags: ['character-walk', 'comedic-walk', 'happy-walk', 'sad-walk', 'swagger', 'walk-cycle', 'Action'],
    match: (c) =>
      (c.verbs || []).some((v) =>
        ['character-walk', 'comedic-walk', 'happy-walk', 'sad-walk', 'swagger', 'strutting'].includes(v)
      ),
  },
];

function cleanDisplayTitle(raw) {
  return String(raw || '')
    .replace(/\s*\|\s*Movieclips\s*$/i, '')
    .replace(/\s*Movie CLIP\s*/i, ' — ')
    .replace(/\s*\(\d+\/\d+\)\s*/g, ' ')
    .replace(/\s+HD\s*$/i, '')
    .replace(/\s{2,}/g, ' ')
    .trim();
}

function slugTag(raw) {
  return String(raw || '')
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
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

function getExistingCategoryIdsForClip(clip) {
  const ids = new Set([EXISTING_CAT.liveAction, EXISTING_CAT.action]);
  const verbs = new Set(clip.verbs || []);

  if (clip.category === 'Locomotion') {
    if (verbs.has('walking') || verbs.has('walk-cycle') || verbs.has('strutting') || verbs.has('marching')) {
      ids.add(EXISTING_CAT.walking);
      ids.add(EXISTING_CAT.walkLower);
    }
    if (String(clip.channel || '').toLowerCase().includes('endless reference')) {
      ids.add(EXISTING_CAT.endlessReference);
    }
    if (verbs.has('running') || verbs.has('sprinting') || verbs.has('chasing')) ids.add(EXISTING_CAT.running);
    if (verbs.has('jumping') || verbs.has('leaping') || verbs.has('vaulting')) ids.add(EXISTING_CAT.jumping);
    if (verbs.has('flipping')) ids.add(EXISTING_CAT.flips);
    if (verbs.has('flying') || verbs.has('swinging')) ids.add(EXISTING_CAT.flying);
    if (verbs.has('sneaking') || verbs.has('creeping')) ids.add(EXISTING_CAT.sneak);
    ids.add(EXISTING_CAT.bodyMechanics);
  }
  if (clip.category === 'Combat') {
    ids.add(EXISTING_CAT.fighting);
    ids.add(EXISTING_CAT.impact);
    if (verbs.has('balancing')) ids.add(EXISTING_CAT.balance);
    if (verbs.has('spinning')) ids.add(EXISTING_CAT.spinning);
    if (verbs.has('throwing')) ids.add(EXISTING_CAT.throwing);
  }
  if (clip.category === 'Body Mechanics') {
    ids.add(EXISTING_CAT.bodyMechanics);
    if (verbs.has('throwing') || verbs.has('pitching')) ids.add(EXISTING_CAT.throwing);
    if (verbs.has('catching')) ids.add(EXISTING_CAT.catch);
    if (verbs.has('spinning')) ids.add(EXISTING_CAT.spinning);
    if (verbs.has('leaping') || verbs.has('jumping')) ids.add(EXISTING_CAT.jumping);
    if (verbs.has('flipping')) ids.add(EXISTING_CAT.flips);
    if (verbs.has('tripping') || verbs.has('slipping') || verbs.has('stumbling')) ids.add(EXISTING_CAT.tripping);
    if (verbs.has('eating')) ids.add(EXISTING_CAT.eating);
  }
  if (clip.category === 'Acting') {
    ids.add(EXISTING_CAT.acting);
    ids.add(EXISTING_CAT.facialExpressions);
    if (verbs.has('arguing') || verbs.has('shouting')) ids.add(EXISTING_CAT.rage);
    if (verbs.has('laughing') || verbs.has('miming') || verbs.has('flirting')) ids.add(EXISTING_CAT.comedy);
  }
  if (clip.category === 'Lip Sync') {
    ids.add(EXISTING_CAT.dialogue);
    ids.add(EXISTING_CAT.acting);
    ids.add(EXISTING_CAT.facialExpressions);
  }
  if (clip.category === 'Creature') {
    ids.add(EXISTING_CAT.creature);
    ids.add(EXISTING_CAT.animals);
    if (verbs.has('sprinting') || verbs.has('galloping') || verbs.has('chasing')) ids.add(EXISTING_CAT.running);
    if (verbs.has('flying') || verbs.has('flapping') || verbs.has('swooping')) {
      ids.add(EXISTING_CAT.flying);
      ids.add(EXISTING_CAT.dragon);
    }
  }
  if (clip.category === 'FX / VFX') {
    ids.add(EXISTING_CAT.vfx);
    ids.add(EXISTING_CAT.impact);
  }
  return Array.from(ids);
}

function buildSeoTags(clip) {
  const tags = new Set([
    'live-action-reference',
    'cinema-reference',
    'action-verbs',
    '24fps',
    'animation-reference',
    slugTag(clip.category),
    slugTag(clip.subCategory),
  ]);

  for (const v of clip.verbs || []) {
    const clean = slugTag(v);
    if (clean) {
      tags.add(clean);
      tags.add(`${clean}-reference`);
    }
  }

  // Discipline-specific SEO keywords
  if (clip.category === 'Locomotion') {
    tags.add('locomotion');
    tags.add('body-mechanics');
    tags.add('walk-run-cycle');
  } else if (clip.category === 'Combat') {
    tags.add('combat-animation');
    tags.add('fight-choreography');
    tags.add('martial-arts');
    tags.add('action-animation');
  } else if (clip.category === 'Body Mechanics') {
    tags.add('body-mechanics');
    tags.add('weight-shift');
    tags.add('physics-reference');
  } else if (clip.category === 'Acting') {
    tags.add('character-acting');
    tags.add('facial-expressions');
    tags.add('performance-reference');
  } else if (clip.category === 'Lip Sync') {
    tags.add('lip-sync');
    tags.add('dialogue-animation');
    tags.add('monologue');
    tags.add('facial-acting');
  } else if (clip.category === 'Creature') {
    tags.add('creature-animation');
    tags.add('quadruped');
    tags.add('animal-locomotion');
  }

  return Array.from(tags).filter(Boolean);
}

async function main() {
  const clips = JSON.parse(fs.readFileSync(JSON_PATH, 'utf8')).filter((c) => c.bunnyGuid && c.videoUrl);
  console.log(`Loaded ${clips.length} cleaned 8s clips from ${JSON_PATH}`);

  const db = initDb();

  // 1. Ensure folder exists
  let folderId;
  const existingFolder = await db.collection('folders').where('name', '==', FOLDER_NAME).limit(1).get();
  if (!existingFolder.empty) {
    folderId = existingFolder.docs[0].id;
    console.log(`Folder "${FOLDER_NAME}" already exists (${folderId})`);
  } else {
    const ref = await db.collection('folders').add({
      name: FOLDER_NAME,
      createdAt: admin.firestore.FieldValue.serverTimestamp(),
    });
    folderId = ref.id;
    console.log(`Created folder "${FOLDER_NAME}" (${folderId})`);
  }

  // 2. Upsert the 10 new SEO categories
  const catBatch = db.batch();
  for (const cat of NEW_SEO_CATEGORIES) {
    const matched = clips.filter(cat.match);
    const featured = matched[0] || clips[0];
    const thumb = featured.bunnyThumbnailUrl || featured.thumbnail;
    catBatch.set(
      db.collection('categories').doc(cat.id),
      {
        slug: cat.slug,
        title: cat.title,
        description: cat.description,
        tags: cat.tags,
        href: `/category/${cat.slug}`,
        status: 'published',
        imageUrl: thumb,
        videoUrl: featured.videoUrl,
        featuredVideoId: `mc_verb_${featured.video_id}`,
        updatedAt: admin.firestore.FieldValue.serverTimestamp(),
        createdAt: admin.firestore.FieldValue.serverTimestamp(),
      },
      { merge: true }
    );
    console.log(`  [Category] ${cat.title} (/category/${cat.slug}) -> ${matched.length} clips`);
  }
  await catBatch.commit();
  console.log(`✅ Upserted ${NEW_SEO_CATEGORIES.length} SEO categories.\n`);

  // 3. Upsert all 40 videos into Firestore `videos`
  const vidBatch = db.batch();
  for (const clip of clips) {
    const docId = `mc_verb_${clip.video_id}`;
    const matchedNewCatIds = NEW_SEO_CATEGORIES.filter((cat) => cat.match(clip)).map((cat) => cat.id);
    const existingCatIds = getExistingCategoryIdsForClip(clip);
    const categoryIds = Array.from(new Set([...matchedNewCatIds, ...existingCatIds]));
    const categories = Array.from(
      new Set([
        clip.category,
        clip.subCategory,
        ...NEW_SEO_CATEGORIES.filter((cat) => cat.match(clip)).map((cat) => cat.title),
      ])
    );
    const tags = buildSeoTags(clip);
    const cleanTitle = cleanDisplayTitle(clip.title);
    const thumb = clip.bunnyThumbnailUrl || clip.thumbnail;
    const description = `${clip.studyNotes} Study ${clip.subCategory.toLowerCase()} and ${(clip.verbs || []).join(', ')} mechanics frame by frame at 24 FPS.`;

    vidBatch.set(
      db.collection('videos').doc(docId),
      {
        type: 'video',
        mediaType: 'video',
        title: `${cleanTitle} — ${clip.subCategory} Reference`,
        originalTitle: clip.title,
        description,
        thumbnailUrl: thumb,
        posterUrl: thumb,
        videoUrl: clip.videoUrl,
        previewUrl: clip.videoUrl,
        hlsUrl: clip.hlsUrl || '',
        bunnyGuid: clip.bunnyGuid,
        tags,
        categoryIds,
        categories,
        isShort: false,
        status: 'published',
        folderId,
        source: 'cinema-action-verbs',
        sourcePlatform: 'bunny',
        importSource: 'cinema-action-verbs',
        fps: 24,
        duration: clip.clipDuration || 8,
        width: clip.width || 1278,
        height: clip.height || 532,
        createdAt: admin.firestore.FieldValue.serverTimestamp(),
        updatedAt: admin.firestore.FieldValue.serverTimestamp(),
      },
      { merge: true }
    );
  }
  await vidBatch.commit();
  console.log(`✅ Imported ${clips.length} published SEO videos into Firestore \`videos\` (folder: ${FOLDER_NAME}).`);
}

main().catch((err) => {
  console.error('❌ Import failed:', err);
  process.exit(1);
});
