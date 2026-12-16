#!/usr/bin/env node
/**
 * ShotDeck Visual Audit & Firestore Import for Batch 3 + Batch 4
 *
 * 1. Deletes the 9 visually-flagged weak/watermarked Batch 3 & 4 clips from Bunny Stream & JSON.
 * 2. Upgrades all 56 visually-verified Batch 3 & 4 clips with ShotDeck-level metadata
 *    (shotSize, cameraAngle, cameraMovement, lighting, colorPalette, subjectType, energyLevel).
 * 3. Adds 3 new high-SEO categories (Feature Animation Acting, 2D & Stop-Motion Animation,
 *    Ballet & Musical Dance) and updates all 16 SEO categories + Firestore `videos`.
 */

const fs = require('fs');
const path = require('path');
const admin = require('firebase-admin');
require('dotenv').config({ path: '.env.local' });
require('dotenv').config({ path: '.env' });

const JSON_PATH = path.join(__dirname, '..', 'public', 'data', 'movieclips-verbs.json');
const BUNNY_API_KEY = (process.env.BUNNY_API_KEY || '').trim();
const BUNNY_LIBRARY_ID = (process.env.BUNNY_LIBRARY_ID || process.env.NEXT_PUBLIC_BUNNY_LIBRARY_ID || '').trim();

const DROP_B3B4 = new Set([
  'VEuAbbxflXk', // split-screen stereo frame
  'UHK850Vl_po', // blurry red door handle
  '0HoogBke26M', // car interior face, missed T-Rex
  'kCXOuYGKSoo', // big Flaqko watermark
  'YpcIEvvHqC4', // dialogue close-up before fight
  'NPW3mvAN0Rc', // pitch-black space frame
  'zvvrluxpFVI', // credit card cutaway gag
  'cGo5rXUAH2o', // black transition bars
  '6XMuUVw7TOM', // driving car instead of coffee walk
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
  sony: 'YZWkF0YAse83Sw3yFhMH',
  walking: '0r59cXoM1zJD0JE73hlY',
  running: 'LV6GiJMlAkokTTy8KUv3',
  fighting: 'm0CyxY6mfwH1NA4cODUE',
  bodyMechanics: 'azUEkxAG1UGy9VUe7U56',
  acting: '7GjU9a66aYCz7Rz1tblf',
  dialogue: 'QduuhZShfVia769JT3XT',
  creature: '2TuH0WAoEqOP4uMii89h',
  animals: 'AdnmZ4NrkTfuRcDbh2zV',
  jumping: 'QoheetDwRPYLb3Wj23hk',
  sneak: '6ujFe7iury7WgbGD6SXA',
  rage: 'sELPDaqm4McYpac1qRs4',
  action: 'QVQEqkbOTtGgdM3U7LXh',
  impact: '4eM7RPaC5NpePJHlihTS',
  spinning: 'bW1Q1niBKGNtLUtzWiND',
  facial: 'QIiVyUhM8REmxEbnT4bD',
  comedy: 'bOg04EH3OnZWyaKSTsyd',
  flips: 'epfOiDy6l50o4BWYE1kg',
  flying: 'RNxV9WLXFjD7Dt3J6DYL',
  vfx: 'JnNo18EyCB8UvqHXZvBl',
};

// [title, primaryCat, shotSize, cameraAngle, cameraMove, lighting, colorPalette, subjectType, energy, verbs, animNote, studioTag]
const SD_B3B4 = {
  // Batch 3 Animated
  'GgiK-HWKPjw': ['Ratatouille — Colette Kitchen Acting & Chopping', 'Acting', 'Medium Shot', 'Eye Level', 'Static / Locked', 'Warm Practical', 'Warm Kitchen Copper & White', 'Two-Character Interaction', 'Dynamic', ['chopping', 'gesturing', 'speaking', '3d-animation', 'character-acting'], 'Crisp Pixar two-shot kitchen acting pairing rapid knife chopping mechanics with assertive French vocal gestures.', 'pixar'],
  '3YG4h5GbTqU': ['Ratatouille — Anton Ego Tasting & Flashback Reaction', 'Acting', 'Close-Up', 'Eye Level', 'Static / Locked', 'Warm Interior', 'Deep Burgundy & Golden Light', 'Single Biped', 'Subtle', ['tasting', 'reacting', 'micro-expressions', '3d-animation', 'character-acting'], 'Legendary Pixar emotional beat: slow fork bite triggering wide-eyed shock and instant childhood memory transition.', 'pixar'],
  't5v2qBBD-gE': ['The Incredibles — Dash Super-Speed Water Run', 'Locomotion', 'Medium Wide', 'Low Angle', 'Tracking / Dolly', 'Natural Daylight', 'Vibrant Tropical Cyan & Red', 'Single Biped', 'Explosive', ['running', 'sprinting', 'super-speed', 'splashing', '3d-animation'], 'Blistering Pixar super-speed run across open water with stylized leg-blur cycles and cascading wake spray.', 'pixar'],
  'reTz59nkhBw': ['The Incredibles — Mr. Incredible Dinner Tension', 'Acting', 'Medium Close-Up', 'Eye Level', 'Static / Locked', 'Warm Interior', 'Mid-Century Amber & Olive', 'Crowd / Group', 'Measured', ['arguing', 'cutting', 'repressed-rage', '3d-animation', 'character-acting'], 'Masterclass in subtle Pixar family acting: restrained anger channeled into slicing a steak with escalating tension.', 'pixar'],
  '1o8GWhoD53I': ['Puss in Boots: The Last Wish — Puss vs Death Duel', 'Combat', 'Wide Shot', 'Dynamic Angle', 'Tracking / Dolly', 'Neon / Stylized', 'Vivid Magenta Flame & Silhouette', 'Two-Character Interaction', 'Explosive', ['sword-fight', 'parrying', 'stepped-motion', '3d-animation', 'combat'], 'Painterly stepped-frame sword duel framed inside a ring of glowing pink fire with razor-sharp pose holds and smear arcs.', 'dreamworks'],
  'yoS74R-qKIY': ['Spider-Man: Into the Spider-Verse — Leap of Faith', 'Locomotion', 'Wide Shot', 'Inverted / Dutch', 'Crane / Aerial', 'Night / Neon', 'Deep Indigo Sky & Comic Halftone', 'Single Biped', 'Explosive', ['falling', 'diving', 'swinging', 'stepped-motion', '3d-animation'], 'Iconic inverted skyscraper dive animated on twos with dramatic silhouette staging and explosive web-swing release.', 'sony'],
  'iXdeU6vDC2k': ['Coraline — Stop-Motion Kitchen Acting & Close-Up', 'Acting', 'Close-Up', 'Eye Level', 'Static / Locked', 'Warm Stylized', 'Amber Kitchen & Deep Teal', 'Single Biped', 'Subtle', ['speaking', 'lip-sync', 'blinking', 'stop-motion', 'character-acting'], 'Tactile LAIKA stop-motion facial acting showcasing subtle brow lifts, expressive eye shifts, and handcrafted lip sync.', 'laika'],
  'Sny4Rvr5Yag': ['Coraline — Other Mother Stop-Motion Confrontation', 'Creature', 'Medium Wide', 'Low Angle', 'Tracking / Dolly', 'High-Contrast Noir', 'Eerie Emerald Green & Black', 'Two-Character Interaction', 'Dynamic', ['lunging', 'transforming', 'stop-motion', 'creature-acting'], 'Atmospheric stop-motion confrontation highlighting spindly arachnid limb silhouettes and dramatic low-key lighting.', 'laika'],
  'I-3K-uU9TL0': ['Tangled — Frying Pan Prop Combat & Slapstick', 'Body Mechanics', 'Medium Wide', 'Eye Level', 'Tracking / Dolly', 'Natural Daylight', 'Sunlit Canyon & Vivid Teal/Gold', 'Two-Character Interaction', 'Explosive', ['swinging', 'prop-combat', 'slapstick', 'reacting', '3d-animation'], 'Snappy Disney 3D prop comedy with broad wind-up arcs, crisp metallic impact holds, and comical follow-through.', 'disney'],
  'a_hsjTExzbw': ['Megamind — Theatrical Villain Presentation', 'Acting', 'Wide Shot', 'Low Angle', 'Crane / Aerial', 'Neon / Stylized', 'Electric Blue Hologram & Night', 'Two-Character Interaction', 'Explosive', ['posing', 'gesturing', 'hovering', '3d-animation', 'character-acting'], 'Grand theatrical superhero entrance combining dramatic cape/posture staging with booming facial projection.', 'dreamworks'],
  '5gRuRLxPLUQ': ['The Bad Guys — Stylized Convertible Heist Chase', 'Locomotion', 'Medium Wide', 'Eye Level', 'Tracking / Dolly', 'Natural Daylight', 'California Gold & Stylized Shadows', 'Crowd / Group', 'Explosive', ['driving', 'gesturing', 'reacting', '3d-animation', 'chasing'], 'Energetic DreamWorks ensemble acting inside a speeding convertible with snappy head turns and graphic 2D-inspired shapes.', 'dreamworks'],
  '9nuoxJyUdfQ': ['Toy Story — Woody & Buzz Close-Up Argument', 'Acting', 'Medium Close-Up', 'Eye Level', 'Static / Locked', 'Cool Interior', 'Classic Toy Primary Colors', 'Two-Character Interaction', 'Dynamic', ['arguing', 'grabbing', 'gesturing', '3d-animation', 'character-acting'], 'Foundational Pixar two-character acting contrasting Woody’s frantic elastic energy against Buzz’s stiff heroic posture.', 'pixar'],
  '4aUC1VZQE1E': ['Zootopia — Flash the Sloth Slow-Motion Laugh', 'Acting', 'Medium Shot', 'Eye Level', 'Static / Locked', 'Soft Diffused', 'Warm DMV Beige & Green', 'Two-Character Interaction', 'Subtle', ['laughing', 'slow-motion', 'lip-sync', '3d-animation', 'comedic-timing'], 'Masterclass in extreme slow-motion timing: incremental facial muscle build-up into a hilariously delayed sloth laugh.', 'disney'],
  'TbpR2Oli3pg': ['Tarzan — 2D Jungle Vine Swinging', 'Locomotion', 'Wide Shot', 'Low Angle', 'Tracking / Dolly', 'Natural Daylight', 'Lush Jungle Green & Sky Blue', 'Two-Character Interaction', 'Explosive', ['swinging', 'leaping', 'flying', '2d-animation', 'locomotion'], 'Classic Glen Keane 2D locomotion showcasing fluid pendulum vine arcs, mid-air weightlessness, and dynamic anatomy.', 'disney'],
  'pE0ijQ6F9SI': ['Big Hero 6 — Low-Battery Waddling Baymax', 'Locomotion', 'Wide Shot', 'Eye Level', 'Static / Locked', 'Warm Interior', 'Warm Attic Wood & Crisp White', 'Two-Character Interaction', 'Measured', ['walking', 'waddling', 'swaying', 'comedic-walk', '3d-animation'], 'Charming soft-body character locomotion showing inflated vinyl weight, off-balance drunken waddling, and delayed reactions.', 'disney'],
  'p3WKQol1-FY': ['Klaus — Jesper 2D Acting & Horse Staging', 'Acting', 'Wide Shot', 'Eye Level', 'Static / Locked', 'Golden Hour', 'Painterly 2D Sunlight & Teal', 'Two-Character Interaction', 'Dynamic', ['gesturing', 'riding', 'reacting', '2d-animation', 'character-acting'], 'Modern 2D hand-drawn masterpiece blending volumetric painterly lighting with snappy, expressive character silhouettes.', '2d'],
  'nmJCCDLGKvU': ['Rango — Saloon Confrontation Acting', 'Acting', 'Medium Wide', 'Eye Level', 'Tracking / Dolly', 'Backlit / Dusty', 'Smoky Western Gray & Shafts of Light', 'Crowd / Group', 'Measured', ['posing', 'intimidating', 'gesturing', '3d-animation', 'character-acting'], 'Textural 3D creature acting in a smoky saloon highlighting quirky reptile head ticks and dramatic Western staging.', '3d'],
  'n-W7ai3NGmU': ['Encanto — Mirabel & Bruno Secret Passage', 'Acting', 'Medium Wide', 'Eye Level', 'Tracking / Dolly', 'Warm / Night', 'Golden Candlelight & Cool Shadow', 'Two-Character Interaction', 'Dynamic', ['sneaking', 'reacting', 'gesturing', '3d-animation', 'character-acting'], 'Expressive Disney 3D acting transitioning from warm family intimacy into darting, mysterious corridor movement.', 'disney'],

  // Batch 3 Live-Action Acting & Action
  'Pfcy15ZUE2c': ['Goodfellas — Funny How Tension Scene', 'Acting', 'Medium Wide', 'Eye Level', 'Static / Locked', 'Night / Practical', 'Warm Red Table Lamps & Black', 'Crowd / Group', 'Measured', ['arguing', 'laughing', 'intimidating', 'character-acting'], 'Iconic ensemble tension scene contrasting forced laughter against sudden razor-sharp menace around a red-lit table.', 'live'],
  'oRG2jlQWCsY': ['Good Will Hunting — Park Bench Listening Reaction', 'Acting', 'Close-Up', 'Eye Level', 'Static / Locked', 'Natural Daylight', 'Soft Park Green & Natural Skin', 'Two-Character Interaction', 'Subtle', ['listening', 'reacting', 'micro-expressions', 'character-acting'], 'Masterclass in silent listening acting: subtle eye flickers, swallowed emotion, and quiet vulnerability.', 'live'],
  'RPORRudmQv0': ['The Wolf of Wall Street — High-Energy Phone Pitch', 'Lip Sync', 'Medium Shot', 'Eye Level', 'Tracking / Dolly', 'Soft Diffused', 'Cool Office Gray & Crisp Shirts', 'Crowd / Group', 'Explosive', ['speaking', 'persuading', 'gesturing', 'lip-sync'], 'High-velocity persuasion acting combining rapid vocal cadence, rhythmic hand gestures, and commanding room energy.', 'live'],
  'FDFdroN7d0w': ['Marriage Story — Kitchen Argument Escalation', 'Acting', 'Medium Close-Up', 'Eye Level', 'Over-the-Shoulder', 'Soft Diffused', 'Natural Apartment Cream & Burgundy', 'Two-Character Interaction', 'Explosive', ['arguing', 'shouting', 'rage', 'character-acting'], 'Raw, unfiltered two-person argument showcasing explosive jaw tension, defensive recoil, and relentless emotional pacing.', 'live'],
  'opbi7d42s8E': ['No Country for Old Men — Coin Toss Counter Standoff', 'Lip Sync', 'Medium Shot', 'Eye Level', 'Static / Locked', 'Natural Daylight', 'Muted Texas Ochre & Shadow', 'Two-Character Interaction', 'Subtle', ['speaking', 'intimidating', 'lip-sync', 'micro-expressions'], 'Chilling minimalist dialogue study demonstrating deadpan stillness, piercing eye contact, and tense conversational pauses.', 'live'],
  'GBvBu5ErSSo': ['Whiplash — Not Quite My Tempo Tension', 'Acting', 'Medium Shot', 'Eye Level', 'Static / Locked', 'Warm / Low-Key', 'Deep Rehearsal Amber & Black', 'Crowd / Group', 'Dynamic', ['drumming', 'shouting', 'rage', 'character-acting'], 'High-pressure rehearsal room acting pairing frantic drumming mechanics with sudden intimidating stillness.', 'live'],
  's_hFTR6qyEo': ['There Will Be Blood — Milkshake Physical Monologue', 'Acting', 'Medium Wide', 'Eye Level', 'Tracking / Dolly', 'Soft Diffused', 'Rich Bowling-Alley Wood & Charcoal', 'Two-Character Interaction', 'Explosive', ['shouting', 'looming', 'gesturing', 'rage', 'character-acting'], 'Sweeping physical monologue showcasing predatory looming posture, aggressive pointing, and overwhelming screen presence.', 'live'],
  'JMyRACgn4ZI': ['The Godfather — Act Like a Man Confrontation', 'Acting', 'Medium Shot', 'Eye Level', 'Static / Locked', 'High-Contrast Noir', 'Warm Venetian-Blind Amber & Black', 'Two-Character Interaction', 'Dynamic', ['slapping', 'shouting', 'gesturing', 'character-acting'], 'Classic authoritative confrontation featuring sudden physical escalation, sharp facial recoil, and dignified control.', 'live'],
  'fhrNgXJ__n8': ['The Matrix — Neo vs Morpheus Dojo Martial Arts', 'Combat', 'Wide Shot', 'Eye Level', 'Tracking / Dolly', 'Soft Diffused', 'Warm Dojo Tatami & Neutral', 'Two-Character Interaction', 'Explosive', ['martial-arts', 'kicking', 'blocking', 'posing'], 'Clean wide-framed wire-fu martial arts duel showcasing crisp Kung Fu stances, low sweeps, and athletic balance.', 'live'],
  'UtjGTrVwRr4': ['Mad Max: Fury Road — Desert Convoy Action', 'FX / VFX', 'Extreme Wide', 'Eye Level', 'Crane / Aerial', 'Natural Daylight', 'Blazing Desert Orange & Teal Sky', 'Crowd / Group', 'Explosive', ['chasing', 'exploding', 'fire', 'action'], 'Kinetic wide desert convoy staging featuring flame plumes, high-speed vehicle choreography, and vivid color contrast.', 'live'],
  '8DajVKAkL50': ['The Matrix — Bullet-Time Rooftop Backbend Dodge', 'Body Mechanics', 'Wide Shot', 'Eye Level', 'Orbit / Bullet-Time', 'Soft Diffused', 'Cool Concrete Gray & Black Coat', 'Single Biped', 'Explosive', ['dodging', 'slow-motion', 'falling', 'acrobatics'], 'Iconic slow-motion rooftop backbend demonstrating extreme spinal arc, trailing coat secondary motion, and orbiting camera.', 'live'],
  'egwR6gS9UMM': ['Mission: Impossible Fallout — Bathroom Brawl', 'Combat', 'Wide Shot', 'Eye Level', 'Handheld', 'Bright Diffused', 'Stark White Tile & Dark Suits', 'Crowd / Group', 'Explosive', ['punching', 'grappling', 'slamming', 'impact-reaction', 'combat'], 'Razor-clear high-key white bathroom brawl showcasing heavy punch weight, wall slams, and crisp dark-on-white silhouettes.', 'live'],
  'jxmrYgQbdT8': ['Casino Royale — Madagascar Parkour Chase', 'Locomotion', 'Medium Wide', 'High Angle', 'Handheld', 'Natural Daylight', 'Sunlit Sky Blue & Rust Scaffolding', 'Two-Character Interaction', 'Explosive', ['parkour', 'jumping', 'throwing', 'climbing', 'chasing'], 'All-time benchmark live-action parkour sequence featuring daring crane-scaffolding leaps and frantic chase momentum.', 'live'],
  'XfmSv0z205s': ['Swan Lake — Black Swan 32 Fouetté Ballet Spins', 'Body Mechanics', 'Full Body', 'Eye Level', 'Static / Locked', 'Warm Stage Light', 'Classic Theatre Gold & Black Tutu', 'Single Biped', 'Dynamic', ['dancing', 'spinning', 'ballet', 'balancing'], 'Pure Royal Ballet masterclass in continuous fouetté turns: razor-sharp head spotting, whip-leg momentum, and vertical axis balance.', 'live'],
  '6ORYWlZxdEA': ['Jackie Chan First Strike — Ladder Prop Fight', 'Combat', 'Wide Shot', 'Eye Level', 'Static / Locked', 'Natural Daylight', 'Bright Warehouse Gray & Yellow', 'Crowd / Group', 'Explosive', ['martial-arts', 'prop-combat', 'dodging', 'slapstick', 'combat'], 'Legendary Jackie Chan wide-shot ladder choreography showing inventive prop manipulation, seamless spacing, and comedic timing.', 'live'],
  'ZQaBYT4MxWU': ['The Matrix — Lobby Cartwheel & Coat Motion', 'Combat', 'Wide Shot', 'Low Angle', 'Tracking / Dolly', 'Cool Diffused', 'Matrix Green Marble & Black Coat', 'Single Biped', 'Explosive', ['cartwheel', 'flipping', 'acrobatics', 'cloth-motion', 'combat'], 'Acrobatic gun-fu cartwheel in a marble lobby highlighting fluid full-body inversion and billowing trench-coat cloth dynamics.', 'live'],

  // Batch 4 Animated
  'OkscEokV238': ['Arcane — Ekko vs Jinx Bridge Fight', 'Combat', 'Medium Shot', 'Eye Level', 'Tracking / Dolly', 'Backlit / Stylized', 'Stark White Flash & Painterly Crimson', 'Two-Character Interaction', 'Explosive', ['combat', 'dodging', 'stepped-motion', '3d-animation'], 'Masterpiece Fortiche stylized 3D combat blending stepped frame rates, bold graphic lighting flashes, and razor-sharp pose storytelling.', '3d'],
  'vGfJeW_CcFY': ['Mulan — 2D Pole Climb With Weights', 'Body Mechanics', 'Medium Wide', 'Low Angle', 'Tilt / Pan', 'Golden Hour', 'Warm Dusk Cloud & Muted Teal', 'Single Biped', 'Dynamic', ['climbing', 'lifting', 'weight-shift', '2d-animation', 'body-mechanics'], 'Classic Disney 2D weight study showing heavy bronze-disk resistance, clever cloth-strap leverage, and determined vertical climbing.', 'disney'],
  'kUNMucznycE': ['Arcane — Vi vs Sevika Bar Confrontation', 'Combat', 'Medium Shot', 'Eye Level', 'Tracking / Dolly', 'Neon / Stylized', 'Zaun Teal & Neon Magenta', 'Two-Character Interaction', 'Dynamic', ['intimidating', 'posing', 'boxing', '3d-animation', 'character-acting'], 'Painterly 3D bar standoff showcasing heavy mechanical gauntlet posture, smoldering eye contact, and coiled combat anticipation.', '3d'],
  'RwtAu-CowiI': ['Inside Out 2 — Anxiety Panic Attack Whirlwind', 'Acting', 'Wide Shot', 'Eye Level', 'Static / Locked', 'Neon / Stylized', 'Blazing Orange Blur & Deep Violet', 'Crowd / Group', 'Explosive', ['panicking', 'spinning', 'smears', '3d-animation', 'character-acting'], 'Inventive Pixar stylized panic tornado using extreme motion smears and contrasting frozen emotional reactions.', 'pixar'],
  'D4dT2eBWI2M': ['The Iron Giant — Heroic 2D Flight', 'Locomotion', 'Medium Close-Up', 'Low Angle', 'Tracking / Dolly', 'Natural Daylight', 'Deep Sky Blue & Steel Gray', 'Single Biped', 'Dynamic', ['flying', 'soaring', '2d-animation', 'robotic'], 'Brad Bird’s iconic 2D mechanical flight capturing serene upward trajectory, glowing eyes, and heroic silhouette.', '2d'],
  'RKXsnbQt5M4': ['Princess Mononoke — Ashitaka Horseback Archery', 'Combat', 'Medium Wide', 'Eye Level', 'Tracking / Dolly', 'Natural Daylight', 'Lush Ghibli Forest Green & Blue', 'Crowd / Group', 'Explosive', ['archery', 'galloping', 'shooting', '2d-animation', 'combat'], 'Studio Ghibli 2D masterclass combining galloping quadruped locomotion with taut bow-draw tension and forest combat.', 'ghibli'],
  'xVgxeuK7i90': ['Up — Floating Balloon House Takeoff', 'FX / VFX', 'Wide Shot', 'Low Angle', 'Tilt / Crane', 'Natural Daylight', 'Crisp Sky Blue & Rainbow Balloons', 'Crowd / Group', 'Dynamic', ['floating', 'rising', 'reacting', '3d-animation'], 'Iconic Pixar staging contrasting grounded bystander reactions against a buoyant balloon-lifted house rising into the sky.', 'pixar'],
  'ZHlyY1WSzug': ['The Wild Robot — Goose Takeoff & Wing Flight', 'Creature', 'Wide Shot', 'Eye Level', 'Crane / Aerial', 'Golden Hour', 'Painterly Sunset Pink & Ocean Blue', 'Winged Creature', 'Dynamic', ['flying', 'flapping', 'soaring', '3d-animation', 'creature-animation'], 'Painterly DreamWorks 3D avian flight showcasing energetic wing-beat cycles, cliffside takeoff thrust, and joyful soaring.', 'dreamworks'],
  '5IFLz4CETj4': ['The Lion King — Wildebeest Canyon Stampede', 'Creature', 'Wide Shot', 'Low Angle', 'Tracking / Dolly', 'Natural Daylight', 'Warm Canyon Ochre & Dust', 'Quadruped / Animal', 'Explosive', ['running', 'galloping', 'leaping', '2d-animation', 'creature-animation'], 'Classic 2D Disney quadruped action showing coiled lion leap arcs, dust clouds, and thundering herd momentum.', 'disney'],
  'W5szC4XgR1s': ['Spirited Away — Chihiro Bathhouse Expressive Acting', 'Acting', 'Medium Shot', 'Eye Level', 'Static / Locked', 'Warm Interior', 'Rich Ghibli Gold & Bathhouse Red', 'Two-Character Interaction', 'Dynamic', ['reacting', 'gesturing', 'speaking', '2d-animation', 'character-acting'], 'Studio Ghibli 2D character acting filled with lively facial squash-and-stretch, crisp hand poses, and charming comedic beats.', 'ghibli'],
  '1ainH4-EuwU': ['Treasure Planet — 2D Solar Surfer Gliding', 'Locomotion', 'Medium Wide', 'Dynamic Angle', 'Tracking / Dolly', 'Golden Hour', 'Warm Dusk Purple & Amber Sail', 'Single Biped', 'Explosive', ['surfing', 'gliding', 'flying', '2d-animation', 'locomotion'], 'Exhilarating 2D/3D hybrid aerial surfing demonstrating steep banking lean, inverted gravity arcs, and dynamic sail drag.', 'disney'],
  'clVblcweapQ': ['Kubo and the Two Strings — Stop-Motion Village Action', 'Combat', 'Wide Shot', 'Eye Level', 'Tracking / Dolly', 'Night / Practical', 'Warm Lantern Gold & Deep Indigo', 'Crowd / Group', 'Explosive', ['combat', 'leaping', 'running', 'stop-motion', 'action'], 'Stunning LAIKA stop-motion action sequence blending fluid martial arts leaps with magical glowing swarm particles.', 'laika'],
  'pxQ6I5Y267E': ['The Prince of Egypt — 2D Monument Climbing & Action', 'Locomotion', 'Wide Shot', 'Low Angle', 'Tilt / Pan', 'Natural Daylight', 'Warm Egyptian Sandstone & Blue', 'Single Biped', 'Dynamic', ['climbing', 'swinging', 'leaping', '2d-animation', 'locomotion'], 'Sweeping DreamWorks 2D animation showing dramatic scale, rope-ladder swinging momentum, and bold architectural staging.', 'dreamworks'],

  // Batch 4 Live-Action
  'x2WK_eWihdU': ['Pulp Fiction — Ezekiel 25:17 Looming Monologue', 'Lip Sync', 'Medium Shot', 'Low Angle', 'Static / Locked', 'Natural Daylight', 'Stark Black Suit & Warm Apartment', 'Two-Character Interaction', 'Dynamic', ['monologue', 'lip-sync', 'intimidating', 'speaking'], 'Iconic low-angle looming delivery showing commanding posture, crisp vocal articulation, and intense eye focus.', 'live'],
  'YbBiXPVKuTA': ['Gladiator — Are You Not Entertained Arena Confrontation', 'Acting', 'Wide Shot', 'Low Angle', 'Tracking / Dolly', 'Natural Daylight', 'Sun-Bleached Arena Sand & Bronze', 'Crowd / Group', 'Explosive', ['shouting', 'gesturing', 'strutting', 'character-acting'], 'Commanding arena physical performance showcasing wide triumphant arm-spread silhouettes and powerful crowd projection.', 'live'],
  'MdwuW8n3JYA': ['The Truman Show — Cheerful Greeting & Physical Comedy', 'Acting', 'Medium Close-Up', 'Low Angle', 'Tracking / Dolly', 'Natural Daylight', 'Pastel Suburban Blue & Bright Sun', 'Single Biped', 'Dynamic', ['smiling', 'waving', 'comedic-acting', 'lip-sync'], 'Bright, upbeat Jim Carrey physical acting demonstrating big enthusiastic facial shapes and lively morning energy.', 'live'],
  'j8XGmZ8HDIU': ['Footloose — Backlit Warehouse Solo Dance', 'Body Mechanics', 'Medium Wide', 'Eye Level', 'Tracking / Dolly', 'Backlit / Silhouette', 'High-Contrast Shafts of Light & Dark', 'Single Biped', 'Dynamic', ['dancing', 'spinning', 'jumping', 'body-mechanics'], 'Dramatic backlit warehouse solo showcasing expressive upper-body release, rhythmic turns, and clean graphic silhouettes.', 'live'],
  'swloMVFALXw': ['Singin’ in the Rain — Classic Umbrella Tap Dance', 'Body Mechanics', 'Full Body', 'Eye Level', 'Tracking / Dolly', 'Night / Rain', 'Classic Hollywood Blue Rain & Warm Lamp', 'Single Biped', 'Dynamic', ['dancing', 'walking', 'swinging', 'balancing', 'splashing'], 'Timeless Gene Kelly full-body dance masterclass: effortless weight transfer, lamppost swings, and joyful rhythmic footwork.', 'live'],
  'uLt7lXDCHQ0': ['The Bourne Ultimatum — Bourne vs Desh Tight Brawl', 'Combat', 'Medium Close-Up', 'Eye Level', 'Handheld', 'Soft Diffused', 'Muted Tangier Cream & Shadow', 'Two-Character Interaction', 'Explosive', ['grappling', 'punching', 'blocking', 'martial-arts', 'combat'], 'Visceral close-quarters fight choreography emphasizing lightning-fast trapping hands, improvised prop strikes, and raw momentum.', 'live'],
  'vdnA-ESWcPs': ['Raiders of the Lost Ark — Sword vs Gun Comedic Beat', 'Acting', 'Medium Wide', 'Eye Level', 'Static / Locked', 'Natural Daylight', 'Bright Cairo Sand & White Crowds', 'Two-Character Interaction', 'Dynamic', ['sword-fight', 'reacting', 'comedic-timing', 'shooting'], 'All-time benchmark in comedic timing: flashy sword flourishing contrasted against Harrison Ford’s deadpan exhausted reaction.', 'live'],
  'c6XHLe94SJA': ['Raiders of the Lost Ark — Rolling Boulder Sprint', 'Locomotion', 'Medium Wide', 'Low Angle', 'Tracking / Dolly', 'Night / Low-Key', 'Dusty Temple Stone & Torchlight', 'Single Biped', 'Explosive', ['running', 'sprinting', 'diving', 'chasing'], 'Classic high-stakes temple sprint demonstrating urgent forward lean, glance-back anticipation, and full-body dive.', 'live'],
  'tJS8hHv8OIY': ['Scott Pilgrim — Stylized Comic-Book Kick Fight', 'Combat', 'Wide Shot', 'Low Angle', 'Tracking / Dolly', 'Neon / Stylized', 'Cool Club Blue & Vivid Spotlight', 'Two-Character Interaction', 'Explosive', ['kicking', 'flipping', 'martial-arts', 'combat'], 'Snappy comic-book live-action fight choreography featuring exaggerated high kicks, crisp pose holds, and dynamic framing.', 'live'],
};

const NEW_EXTRA_CATEGORIES = [
  {
    id: 'cat_feature_animation_acting',
    slug: 'feature-animation-acting',
    title: 'Feature Animation Acting',
    description: 'Standout 3D, 2D, and stop-motion character acting scenes from Pixar, DreamWorks, Disney, Sony, Studio Ghibli, and LAIKA.',
    tags: ['3d-animation', '2d-animation', 'stop-motion', 'character-acting', 'pixar', 'dreamworks', 'Action'],
    match: (c) => (c.verbs || []).some((v) => ['3d-animation', '2d-animation', 'stop-motion'].includes(v)),
  },
  {
    id: 'cat_2d_stop_motion_animation',
    slug: '2d-stop-motion-animation',
    title: '2D & Stop-Motion Classics',
    description: 'Hand-drawn 2D animation and tactile stop-motion reference cuts covering fluid locomotion, weight, combat, and expressive acting.',
    tags: ['2d-animation', 'stop-motion', 'ghibli', 'disney', 'laika', 'Medium'],
    match: (c) => (c.verbs || []).some((v) => ['2d-animation', 'stop-motion'].includes(v)),
  },
];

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

function getCategoryIdsForNewClip(clip, studioTag) {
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
  if (studioTag === 'sony') ids.add(EX.sony);

  if (clip.category === 'Locomotion') {
    if (v.has('walking') || v.has('waddling') || v.has('strutting')) { ids.add(EX.walking); ids.add('cat_walk_cycles_strutting'); }
    if (v.has('running') || v.has('sprinting') || v.has('parkour') || v.has('swinging')) { ids.add(EX.running); ids.add('cat_parkour_chase'); }
    if (v.has('flying') || v.has('gliding')) ids.add(EX.flying);
    if (v.has('falling') || v.has('diving') || v.has('leaping')) ids.add('cat_falling_acrobatics');
  } else if (clip.category === 'Combat') {
    ids.add(EX.fighting);
    ids.add(EX.action);
    ids.add('cat_sword_martial_arts');
  } else if (clip.category === 'Body Mechanics') {
    ids.add(EX.bodyMechanics);
    if (v.has('dancing') || v.has('spinning') || v.has('ballet')) { ids.add('cat_dancing_rhythm'); ids.add(EX.spinning); }
    if (v.has('climbing') || v.has('lifting')) ids.add('cat_heavy_lifting_weight');
    if (v.has('dodging') || v.has('falling') || v.has('acrobatics')) ids.add('cat_falling_acrobatics');
    if (v.has('slapstick')) { ids.add('cat_slapstick_physical_comedy'); ids.add(EX.comedy); }
  } else if (clip.category === 'Acting') {
    ids.add(EX.acting);
    ids.add(EX.facial);
    ids.add('cat_crying_emotional_acting');
    if (v.has('rage') || v.has('arguing')) ids.add(EX.rage);
    if (v.has('comedic-acting') || v.has('comedic-timing') || v.has('laughing')) ids.add(EX.comedy);
  } else if (clip.category === 'Lip Sync') {
    ids.add(EX.dialogue);
    ids.add(EX.acting);
    ids.add(EX.facial);
    ids.add('cat_lip_sync_monologues');
  } else if (clip.category === 'Creature') {
    ids.add(EX.creature);
    ids.add('cat_horse_quadruped_locomotion');
    if (v.has('flying')) ids.add(EX.flying);
  } else if (clip.category === 'FX / VFX') {
    ids.add(EX.vfx);
    ids.add('cat_explosions_fire_water_fx');
  }
  return Array.from(ids);
}

async function main() {
  const allRaw = JSON.parse(fs.readFileSync(JSON_PATH, 'utf8'));
  const db = initDb();

  // 1. Delete the 9 flagged weak clips
  const toDrop = allRaw.filter((c) => DROP_B3B4.has(c.video_id));
  if (toDrop.length > 0) {
    await Promise.all(toDrop.map((c) => deleteBunnyVideo(c.bunnyGuid)));
    console.log(`🗑️ Deleted ${toDrop.length} flagged Batch 3/4 clips from Bunny Stream.`);
  }

  // 2. Upgrade Batch 3 & 4 verified clips
  const kept = allRaw.filter((c) => !DROP_B3B4.has(c.video_id) && c.bunnyGuid && c.videoUrl);
  const upgradedNew = [];
  const finalAll = kept.map((clip) => {
    const sd = SD_B3B4[clip.video_id];
    if (!sd) return clip;
    const [
      cleanTitle,
      primaryCat,
      shotSize,
      cameraAngle,
      cameraMovement,
      lighting,
      colorPalette,
      subjectType,
      energyLevel,
      verbs,
      animNote,
      studioTag,
    ] = sd;

    const thumb = clip.bunnyThumbnailUrl || clip.thumbnail;
    const shotDeckLine = `[ShotDeck: ${shotSize} · ${cameraAngle} · ${cameraMovement} · ${lighting} · ${colorPalette} · ${energyLevel} Energy · 24 FPS]`;
    const fullDesc = `${animNote} ${shotDeckLine}`;
    const tags = Array.from(
      new Set([
        ...verbs.map(slugTag),
        slugTag(primaryCat),
        slugTag(shotSize),
        slugTag(cameraAngle),
        slugTag(cameraMovement),
        slugTag(lighting),
        slugTag(subjectType),
        '24fps',
        'cinema-reference',
        'animation-reference',
      ])
    ).filter(Boolean);

    const updated = {
      ...clip,
      title: cleanTitle,
      category: primaryCat,
      subCategory: `${shotSize} · ${cameraAngle}`,
      verbs,
      tags,
      thumbnail: thumb,
      studyNotes: fullDesc,
      shotSize,
      cameraAngle,
      cameraMovement,
      lighting,
      colorPalette,
      subjectType,
      energyLevel,
      studioTag,
      shotDeckAudited: true,
    };
    upgradedNew.push(updated);
    return updated;
  });

  fs.writeFileSync(JSON_PATH, JSON.stringify(finalAll, null, 2), 'utf8');

  // 3. Upsert the 2 new Animation SEO categories
  const catBatch = db.batch();
  for (const cat of NEW_EXTRA_CATEGORIES) {
    const matched = finalAll.filter(cat.match);
    if (!matched.length) continue;
    const feat = matched[0];
    catBatch.set(
      db.collection('categories').doc(cat.id),
      {
        slug: cat.slug,
        title: cat.title,
        description: cat.description,
        tags: cat.tags,
        href: `/category/${cat.slug}`,
        status: 'published',
        imageUrl: feat.bunnyThumbnailUrl || feat.thumbnail,
        videoUrl: feat.videoUrl,
        featuredVideoId: `mc_verb_${feat.video_id}`,
        updatedAt: admin.firestore.FieldValue.serverTimestamp(),
        createdAt: admin.firestore.FieldValue.serverTimestamp(),
      },
      { merge: true }
    );
    console.log(`  [New Category] ${cat.title} (/category/${cat.slug}) -> ${matched.length} clips`);
  }
  await catBatch.commit();

  // 4. Upsert the 56 newly-audited Batch 3 & 4 videos into Firestore
  const folderId = 'Y0gS1RiYZsdUu4TP47GI';
  const vidBatch = db.batch();
  for (const clip of upgradedNew) {
    const docId = `mc_verb_${clip.video_id}`;
    const categoryIds = getCategoryIdsForNewClip(clip, clip.studioTag);
    vidBatch.set(
      db.collection('videos').doc(docId),
      {
        type: 'video',
        mediaType: 'video',
        title: clip.title,
        description: clip.studyNotes,
        thumbnailUrl: clip.bunnyThumbnailUrl || clip.thumbnail,
        posterUrl: clip.bunnyThumbnailUrl || clip.thumbnail,
        videoUrl: clip.videoUrl,
        previewUrl: clip.videoUrl,
        hlsUrl: clip.hlsUrl || '',
        bunnyGuid: clip.bunnyGuid,
        tags: clip.tags,
        categoryIds,
        categories: [clip.category],
        shotSize: clip.shotSize,
        cameraAngle: clip.cameraAngle,
        cameraMovement: clip.cameraMovement,
        lighting: clip.lighting,
        colorPalette: clip.colorPalette,
        subjectType: clip.subjectType,
        energyLevel: clip.energyLevel,
        shotDeckAudited: true,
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
  console.log(`\n🎉 Imported ${upgradedNew.length} ShotDeck-audited Batch 3 & 4 clips -> Total verified library: ${finalAll.length} clips!`);
}

main().catch((err) => {
  console.error('❌ Batch 3/4 import failed:', err);
  process.exit(1);
});
