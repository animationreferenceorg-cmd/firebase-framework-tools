#!/usr/bin/env node
/**
 * Visual Audit & ShotDeck-Level Metadata Upgrade
 *
 * 1. Removes the 24 visually-flagged mismatched/off-topic clips from Firestore `videos`,
 *    Bunny Stream, and public/data/movieclips-verbs.json.
 * 2. Upgrades all 96 visually-verified clips with ShotDeck-level cinematography &
 *    animation metadata (shotSize, cameraAngle, cameraMovement, lighting, colorPalette,
 *    subjectType, energyLevel, clean titles, accurate descriptions, strict categories & SEO tags).
 */

const fs = require('fs');
const path = require('path');
const admin = require('firebase-admin');
require('dotenv').config({ path: '.env.local' });
require('dotenv').config({ path: '.env' });

const JSON_PATH = path.join(__dirname, '..', 'public', 'data', 'movieclips-verbs.json');
const BUNNY_API_KEY = (process.env.BUNNY_API_KEY || '').trim();
const BUNNY_LIBRARY_ID = (process.env.BUNNY_LIBRARY_ID || process.env.NEXT_PUBLIC_BUNNY_LIBRARY_ID || '').trim();

// 24 visually-audited clips whose 8s cut did not show clear/matching animation reference
const DROP_VIDEO_IDS = new Set([
  'zlwaUJzGqns', // 004: macro finger hairs, not climbing
  'PCn1uAs_0VQ', // 016: pitch-black rubble
  '8LhpYfjGZvw', // 018: static talking on field, not catching
  'Xi3P8vUveVQ', // 022: overly dark clocktower interior
  'WqFEn5wQhBI', // 037: car interior horror reaction, not raptors running
  'EOQeU_6vbeg', // 045: wide auditorium clapping, not eating cake
  'O9Q_5-rAw_k', // 051: dipping arrows in pot, not archery
  'IB7BvgXIKOs', // 056: static jungle standing dialogue
  '0KA8Qkw3nks', // 063: man falling into water, not dragon flight
  'pJCgeOAKXyg', // 069: close-up face in trench, not marching
  '4Prc1UfuokY', // 077: close-up faces before kick
  'E-MOzwWySaQ', // 083: explosion & sky shot, not drunk walking
  'mQTROspyQGs', // 086: dark car door cutaway, not lion attack
  'HVS6wMY8uNM', // 098: black frames + blurry hallway
  '5no0VfXDj4s', // 101: text instruction slides, not live footage
  'HVEqy6K18Yo', // 102: giant red opening credits covering frame
  'LkWQvzrv6gI', // 105: cutaway skeletons & mast, not walking
  '3OLIgEua4PU', // 107: blurry dark suit + face, missed limp transition
  'TYsulVXpgYg', // 108: boardroom shooting, not mech walking
  'XPtVZ69lomk', // 109: bar close-up, not T-800 walking
  'flpA8jx6af4', // 111: dark interior dialogue, not armored walk
  'yv4yhs1o4Po', // 115: dark chimney interior, not sneaking
  'ueAsO0Gq8vI', // 117: sitting in car driving, not walking
  'goHEebEPfRw', // 118: getting shot on car hood, not sprinting
]);

// Existing Firestore category IDs
const EX = {
  liveAction: 'Ixj5gmVniClzvp8eZj8O',
  walking: '0r59cXoM1zJD0JE73hlY',
  walk: 'JWAv4AKX00LhIN92xYnE',
  running: 'LV6GiJMlAkokTTy8KUv3',
  fighting: 'm0CyxY6mfwH1NA4cODUE',
  bodyMechanics: 'azUEkxAG1UGy9VUe7U56',
  acting: '7GjU9a66aYCz7Rz1tblf',
  dialogue: 'QduuhZShfVia769JT3XT',
  creature: '2TuH0WAoEqOP4uMii89h',
  animals: 'AdnmZ4NrkTfuRcDbh2zV',
  jumping: 'QoheetDwRPYLb3Wj23hk',
  throwing: 'tyrKbv0Czx2syRMf1K0b',
  sneak: '6ujFe7iury7WgbGD6SXA',
  rage: 'sELPDaqm4McYpac1qRs4',
  action: 'QVQEqkbOTtGgdM3U7LXh',
  impact: '4eM7RPaC5NpePJHlihTS',
  balance: 'f7ITzfb9KOQRky1h382P',
  spinning: 'bW1Q1niBKGNtLUtzWiND',
  facial: 'QIiVyUhM8REmxEbnT4bD',
  comedy: 'bOg04EH3OnZWyaKSTsyd',
  tripping: '8aULwSttQZHRJ77EAvEQ',
  flips: 'epfOiDy6l50o4BWYE1kg',
  eating: 'q6qzUVlYVceEtNEryYZl',
  dragon: 'RAJhqtM6rCqEfNyL52fQ',
  flying: 'RNxV9WLXFjD7Dt3J6DYL',
  vfx: 'JnNo18EyCB8UvqHXZvBl',
  endlessRef: 'IIWHPekJXwBe5ht3yhPd',
};

// Visually-verified ShotDeck metadata overrides per clip:
// [cleanTitle, primaryCat, shotSize, cameraAngle, cameraMove, lighting, colorPalette, subjectType, energy, extraVerbs, animNote]
const SHOTDECK = {
  // --- STUDIO WALK CYCLES ---
  'G8Veye-N0A4': ['Young Adult Female Walk Cycle (Front & Side Grid)', 'Locomotion', 'Full Body', 'Eye Level', 'Static / Locked', 'Studio Flat', 'Clean White & Coral', 'Single Biped', 'Measured', ['walk-cycle', 'side-view', 'front-view', 'female-walk', 'slow-motion'], 'Dual-angle studio walk cycle on a measurement grid showing pelvis counter-rotation, heel-to-toe foot roll, and natural arm swing.'],
  'vq9A5FD8G5w': ['Athletic Male Walk Cycle (Front & Side Grid)', 'Locomotion', 'Full Body', 'Eye Level', 'Static / Locked', 'Studio Flat', 'Clean White & Black', 'Single Biped', 'Measured', ['walk-cycle', 'side-view', 'front-view', 'male-walk', 'slow-motion'], 'Synchronized front and profile studio walk cycle with grid lines for tracking stride length, head bob arc, and shoulder opposition.'],
  'L3_em686qEE': ['Heavy Build Male Walk Cycle (Front & Side Grid)', 'Locomotion', 'Full Body', 'Eye Level', 'Static / Locked', 'Studio Flat', 'Clean White & Charcoal', 'Single Biped', 'Measured', ['walk-cycle', 'heavy-walk', 'side-view', 'weight-shift', 'slow-motion'], 'Front and side studio walk cycle for a heavier physique illustrating pronounced lateral weight shift and grounded, low-bounce footfalls.'],
  'wpfoARyxQpc': ['Exhausted Walk Cycle (Front & Side)', 'Locomotion', 'Full Body', 'Eye Level', 'Static / Locked', 'Studio Flat', 'Clean White & Black', 'Single Biped', 'Subtle', ['walk-cycle', 'exhausted-walk', 'dragging', 'slumped-posture'], 'Fatigued studio walk cycle highlighting forward shoulder slump, shortened stride, minimal arm swing, and heavy downward settling.'],
  '_GN8Od19uBs': ['Long-Stride Female Walk Cycle (Slow Motion)', 'Locomotion', 'Full Body', 'Eye Level', 'Static / Locked', 'Studio Flat', 'Clean White & Coral', 'Single Biped', 'Dynamic', ['walk-cycle', 'long-stride', 'striding', 'slow-motion', 'female-walk'], 'Extended-stride walk cycle in slow motion showing wide leg reach, strong push-off extension, and vigorous counter-swinging arms.'],
  'F-Xy3_ln_BY': ['Casual Male Walk Cycle (Multi-Angle Studio)', 'Locomotion', 'Full Body', 'Eye Level', 'Static / Locked', 'Studio Flat', 'Clean White & Neutral', 'Single Biped', 'Measured', ['walk-cycle', 'casual-walk', 'multi-angle', 'male-walk'], 'Multi-angle realtime casual walk cycle capturing relaxed natural timing, soft knee bends, and everyday cadence.'],
  'Mol0lrRBy3g': ['Happy Upbeat Walk Cycle (Side View)', 'Locomotion', 'Full Body', 'Eye Level', 'Tracking / Dolly', 'Natural Daylight', 'Warm Concrete & Sky Blue', 'Single Biped', 'Dynamic', ['walk-cycle', 'happy-walk', 'side-view', 'bouncing'], 'Clean profile tracking shot of an upbeat walk showing elevated vertical bounce, lively chest lead, and crisp footfalls.'],
  'xyA6LR2Els4': ['Sneaky Tiptoe Walk Cycle (Live Action Side View)', 'Locomotion', 'Full Body', 'Eye Level', 'Static / Locked', 'Natural Daylight', 'Warm Wood & Muted Earth', 'Single Biped', 'Subtle', ['walk-cycle', 'sneaking', 'tiptoeing', 'side-view'], 'Side-view live-action sneaky walk with lowered hips, cautious toe-first contact, and deliberate balance holds.'],
  'pzos6QcS7vE': ['Personality Walk Cycle (Side View)', 'Locomotion', 'Full Body', 'Eye Level', 'Static / Locked', 'Soft Diffused', 'Muted Gray & Neutral', 'Single Biped', 'Measured', ['walk-cycle', 'character-walk', 'side-view', 'strutting'], 'Profile live-action character walk highlighting distinct attitude, rhythmic hip lead, and expressive arm timing.'],
  'g_VgUr7FftA': ['Outdoor VFX Walk Cycle Reference', 'Locomotion', 'Full Body', 'Eye Level', 'Pan / Tilt', 'Natural Daylight', 'Crisp Winter White & Red', 'Single Biped', 'Measured', ['walk-cycle', 'casual-walk', 'side-view', 'outdoor-walk'], 'Full-body outdoor walking reference with high-contrast dark/red clothing that makes limb silhouettes easy to track.'],
  'qHexBb35ens': ['Cat Walk Cycle (Side Profile Grid)', 'Creature', 'Full Body', 'Eye Level', 'Static / Locked', 'Studio Low-Key', 'Dark Grid & Tabby Fur', 'Quadruped / Animal', 'Measured', ['walk-cycle', 'cat-walk', 'quadruped', 'side-view', 'feline'], 'Clean side-profile feline walk on a reference grid revealing four-beat footfall sequencing, scapula pistons, and fluid spine wave.'],

  // --- ICONIC CINEMA LOCOMOTION & WALKS ---
  'cwUzUzpG8aM': ['1917 — Battlefield Sprint & Recovery', 'Locomotion', 'Wide Shot', 'Eye Level', 'Tracking / Dolly', 'Soft Diffused', 'Desaturated Olive & Mud', 'Crowd / Group', 'Explosive', ['running', 'sprinting', 'dodging', 'colliding', 'getting-up'], 'Continuous tracking sprint across a crowded battlefield showcasing forward lean, sudden collision recovery, and fatigued momentum.'],
  'vmm8P0V1W4g': ['Fast Five — Favela Rooftop Parkour Chase', 'Locomotion', 'Medium Wide', 'Eye Level', 'Handheld', 'Natural Daylight', 'Warm Ochre & Concrete', 'Two-Character Interaction', 'Explosive', ['running', 'parkour', 'vaulting', 'jumping', 'chasing'], 'High-energy rooftop parkour chase with gap leaps, hard roll landings, and rapid directional weight shifts.'],
  'W_WSGHIPSrM': ['Johnny English Reborn — Rooftop Parkour vs Walk', 'Locomotion', 'Medium Wide', 'Eye Level', 'Tracking / Dolly', 'Natural Daylight', 'Bright Urban Gray & Blue', 'Two-Character Interaction', 'Dynamic', ['parkour', 'walking', 'vaulting', 'comedic-timing'], 'Comedic contrast between athletic rooftop parkour and deadpan casual walking across the exact same environment.'],
  '-5zdmA7HSoE': ['The Dark Knight Rises — Pit Climb & Ledge Leap', 'Locomotion', 'Wide Shot', 'High Angle', 'Tilt / Crane', 'Backlit / Silhouette', 'Cold Stone & Warm Shaft Light', 'Crowd / Group', 'Dynamic', ['climbing', 'scaling', 'gripping', 'leaping'], 'Vertical stone-pit climb emphasizing heavy gravity, tense handholds, and full-body commitment on a gap leap.'],
  '_YYmfM2TfUA': ['Rocky — Philadelphia Stairs Triumph', 'Locomotion', 'Wide Shot', 'Low Angle', 'Tracking / Dolly', 'Golden Hour', 'Warm Sunrise Amber & Gray', 'Single Biped', 'Dynamic', ['running', 'celebrating', 'jumping', 'punching-air'], 'Wide rear-view triumphant celebration at the top of the stairs with buoyant hops, arm raises, and silhouette staging.'],
  'P94mqkWtfxU': ['Despicable Me 3 — Stylized Float & Bounce', 'Locomotion', 'Wide Shot', 'Eye Level', 'Static / Locked', 'Bright Stylized', 'Sky Blue & Vivid Purple', 'Single Biped', 'Dynamic', ['bouncing', 'floating', 'stylized-motion', 'squash-and-stretch'], 'Stylized 3D animated character bouncing and inflating across a clean horizon with ultra-readable squash-and-stretch arcs.'],
  'zErzJxN84iw': ['Spider-Man: Far From Home — Urban Web Swinging', 'Locomotion', 'Wide Shot', 'Dynamic Tracking', 'Crane / Aerial', 'Natural Daylight', 'Urban Steel & Red/Blue', 'Single Biped', 'Explosive', ['swinging', 'flying', 'acrobatics', 'pendulum-arc'], 'Pendulum web-swinging through city streets showing high-speed momentum arcs, aerial pose transitions, and mid-air timing.'],
  'X-KDt-G1pJ0': ['Inception — Rotating Zero-G Hallway', 'Locomotion', 'Wide Shot', 'Dutch Angle', 'Locked-to-Set', 'Warm Practical', 'Amber Wood & Deep Shadow', 'Two-Character Interaction', 'Dynamic', ['tumbling', 'wall-walking', 'grappling', 'zero-gravity'], 'Rotating hotel corridor demonstrating shifting gravity vectors, wall-to-ceiling footing transitions, and floating combat weight.'],
  'rDGRAHBojWE': ['Spider-Man 3 — Swagger Strut & Finger Guns', 'Locomotion', 'Medium Shot', 'Eye Level', 'Tracking / Dolly', 'Natural Daylight', 'Warm Urban & Black', 'Single Biped', 'Dynamic', ['walking', 'strutting', 'swagger', 'gesturing', 'character-walk'], 'Iconic overconfident sidewalk strut with rhythmic hip/shoulder leads, finger-gun beats, and exaggerated swagger timing.'],
  'bSMxl1V8FSg': ['Forrest Gump — Leg-Brace Stumble to Sprint', 'Locomotion', 'Medium Wide', 'Low Angle', 'Tracking / Dolly', 'Golden Hour', 'Warm Sunlight & Earth Green', 'Single Biped', 'Dynamic', ['running', 'stumbling', 'accelerating', 'sprinting'], 'Progression from stiff, obstructed leg-brace running into an explosive, liberated full-stride sprint as braces break away.'],
  '2PjZAeiU7uM': ['The Devil Wears Prada — Brisk Office Walk', 'Locomotion', 'Medium Shot', 'Eye Level', 'Tracking / Dolly', 'Soft Diffused', 'Crisp White & High-Fashion Black', 'Two-Character Interaction', 'Measured', ['walking', 'hurrying', 'pacing', 'carrying'], 'Fast-paced dolly-back corridor walk capturing urgent purposeful stride, multitasking prop handling, and executive poise.'],
  'qW2syroSQTs': ['Back to the Future — Skateboard Street Chase', 'Locomotion', 'Medium Wide', 'Low Angle', 'Tracking / Dolly', 'Natural Daylight', 'Warm 1950s Daylight & Asphalt', 'Single Biped', 'Dynamic', ['skating', 'balancing', 'carving', 'pushing'], 'Low-angle skateboard locomotion showing foot-push mechanics, low center-of-gravity carving, and vehicle-grab momentum.'],
  'psB3Ta-5XWY': ['The Amazing Spider-Man — Acrobatic Skateboarding', 'Locomotion', 'Wide Shot', 'Eye Level', 'Tracking / Dolly', 'Backlit / Silhouette', 'High-Contrast Daylight & Concrete', 'Single Biped', 'Dynamic', ['skating', 'jumping', 'flipping', 'balancing'], 'Crisp backlit silhouette of skateboard ollies, aerial jumps, and athletic balance recovery inside an industrial warehouse.'],
  'NgrM4_JMi9w': ['Joker — Stairs Dance & Theatrical Strut', 'Locomotion', 'Wide Shot', 'Low Angle', 'Tracking / Dolly', 'Soft Diffused', 'Muted Urban Gray & Crimson', 'Single Biped', 'Dynamic', ['walking', 'dancing', 'strutting', 'descending', 'character-walk'], 'Expressive downward stair dance-walk combining loose theatrical swagger, dramatic arm extensions, and musical step rhythm.'],
  'dlXSJ83T9Lg': ['Pirates of the Caribbean — Jack Sparrow Eccentric Run', 'Locomotion', 'Medium Wide', 'Eye Level', 'Tracking / Dolly', 'Natural Daylight', 'Bright Coastal Sand & Teal', 'Single Biped', 'Dynamic', ['running', 'comedic-walk', 'swaying', 'flailing'], 'Signature off-balance comedic beach run with loose flailing wrists, wide lateral torso sway, and frantic footwork.'],
  '5ptUMe9eqYE': ['Monty Python — Ministry of Silly Walks', 'Locomotion', 'Wide Shot', 'Eye Level', 'Static / Locked', 'Studio Flat', 'Warm Wood Office & Charcoal', 'Two-Character Interaction', 'Dynamic', ['walk-cycle', 'comedic-walk', 'striding', 'exaggerated-walk'], 'Classic wide-shot eccentric walk study featuring extreme high-kick leg extensions, asymmetrical timing, and bold silhouettes.'],
  'km40jvV5lhM': ['Emperor’s New Groove — Kronk Sneaky Tiptoe Walk', 'Locomotion', 'Medium Wide', 'Eye Level', 'Pan / Tilt', 'Stylized Night', 'Cool Slate & Purple/Gold', 'Single Biped', 'Dynamic', ['sneaking', 'tiptoeing', 'walk-cycle', 'comedic-walk', '2d-animation'], 'Gold-standard 2D animated sneaky tiptoe walk with wall-hugging holds, rhythmic pauses, and strong comedic silhouettes.'],
  'sMGEfVCILLQ': ['Tom & Jerry — Classic Cartoon Tiptoe Walk', 'Locomotion', 'Wide Shot', 'Eye Level', 'Static / Locked', 'Bright Stylized', 'Vivid Green Grass & Classic Blue', 'Two-Character Interaction', 'Dynamic', ['sneaking', 'tiptoeing', 'walk-cycle', 'squash-and-stretch', '2d-animation'], 'Classic 2D cartoon tiptoe stealth with exaggerated squash-and-stretch strides, high foot lifts, and snappy anticipation.'],
  'qVqmJD2A3sY': ['Monsters University — 3D Animated Panic Run', 'Locomotion', 'Wide Shot', 'Eye Level', 'Tracking / Dolly', 'Natural Daylight', 'Bright Pixar Campus Colors', 'Crowd / Group', 'Explosive', ['running', 'panicking', 'splashing', '3d-animation'], 'Energetic 3D animated panic run across campus with broad character shapes, frantic limb cycles, and water splash impact.'],
  'kPcEFHA3X0c': ['Charlie Chaplin — Modern Times Roller Skating Glide', 'Locomotion', 'Wide Shot', 'High Angle', 'Static / Locked', 'High-Contrast Noir', 'Classic Black & White', 'Single Biped', 'Dynamic', ['skating', 'gliding', 'balancing', 'comedic-walk'], 'Silent-film masterclass in physical balance, effortless circular skating glides, and razor-sharp near-fall timing.'],

  // --- COMBAT & MARTIAL ARTS ---
  'XkvSrgngUrw': ['Ip Man 2 — Tabletop Martial Arts Duel', 'Combat', 'Medium Wide', 'Eye Level', 'Tracking / Dolly', 'Warm Practical', 'Rich Gold Wood & Black/White', 'Two-Character Interaction', 'Explosive', ['kicking', 'blocking', 'balancing', 'martial-arts', 'striking'], 'Rapid Wing Chun vs Hung Gar exchange atop a tilting table demonstrating crisp silhouettes and constant center-of-gravity balancing.'],
  'PhQsxcbo6gk': ['Ip Man 3 — Boxing vs Wing Chun Fight', 'Combat', 'Medium Shot', 'Eye Level', 'Handheld', 'Cool Practical', 'Teal Office & White/Black', 'Two-Character Interaction', 'Explosive', ['punching', 'boxing', 'dodging', 'parrying', 'martial-arts'], 'Cleanly framed martial arts clash contrasting heavy heavyweight boxing hooks against compact, rapid Wing Chun deflections.'],
  'b_fKzher8QQ': ['Ip Man 3 — Close-Quarters Stairwell Fight', 'Combat', 'Medium Wide', 'High Angle', 'Tracking / Dolly', 'Soft Diffused', 'Muted Green & Crimson', 'Two-Character Interaction', 'Explosive', ['kicking', 'grappling', 'punching', 'martial-arts'], 'Tight-space Muay Thai vs Wing Chun choreography showcasing compact anticipation, spinning kicks, and stairwell weight shifts.'],
  'mCdbIDiib5U': ['Enter the Dragon — Bruce Lee Martial Arts Stances', 'Combat', 'Medium Shot', 'Eye Level', 'Tracking / Dolly', 'Warm Practical', 'Gold Statues & Crimson/Black', 'Two-Character Interaction', 'Explosive', ['punching', 'kicking', 'footwork', 'martial-arts', 'posing'], 'Iconic Bruce Lee striking mechanics with explosive snap, coiled holds, and unmistakable martial arts lines of action.'],
  'rUczpTPATyU': ['The Princess Bride — Classical Sword Fencing Duel', 'Combat', 'Medium Wide', 'Eye Level', 'Tracking / Dolly', 'Soft Diffused', 'Cool Stone Gray & Earth', 'Two-Character Interaction', 'Dynamic', ['sword-fight', 'fencing', 'parrying', 'lunging'], 'Classic theatrical swordplay highlighting clean fencing footwork, blade parries, lunges, and expressive upper-body poise.'],
  'fWqnZTTRkm4': ['Kill Bill Vol. 1 — Crazy 88s Katana Choreography', 'Combat', 'Medium Wide', 'Eye Level', 'Tracking / Dolly', 'High-Contrast Noir', 'Stark Black & White + Yellow', 'Crowd / Group', 'Explosive', ['sword-fight', 'slashing', 'spinning', 'blocking', 'katana'], 'High-contrast katana combat with sweeping blade arcs, rapid multi-opponent pivots, and bold graphic silhouettes.'],
  'v00zKyXbfD4': ['John Wick 3 — Knife Shop Close-Quarters Brawl', 'Combat', 'Wide Shot', 'Eye Level', 'Steadicam', 'Cool Neon / Practical', 'Teal Glass & Dark Silhouettes', 'Crowd / Group', 'Explosive', ['throwing', 'grappling', 'dodging', 'striking'], 'Wide-framed tactical brawl with fast prop interaction, knife-throwing wind-ups, and fluid grappling transitions.'],
  'DxCjqhDD7X4': ['Atomic Blonde — Grounded Apartment Brawl', 'Combat', 'Medium Wide', 'Eye Level', 'Handheld', 'Cool Diffused', 'Desaturated Slate & Cold Blue', 'Two-Character Interaction', 'Dynamic', ['grappling', 'punching', 'throwing', 'stumbling'], 'Gritty realistic brawl emphasizing physical exhaustion, heavy momentum, messy impacts, and naturalistic recovery.'],
  'u0RqfETo2ok': ['Creed II — Heavyweight Championship Boxing', 'Combat', 'Medium Shot', 'Eye Level', 'Handheld', 'Overhead Arena', 'Warm Skin Tones & Dark Crowd', 'Two-Character Interaction', 'Explosive', ['boxing', 'punching', 'weaving', 'impact-reaction'], 'Heavyweight boxing exchange showing full torso torque on hooks, head-snap impact reactions, and ring footwork.'],
  'Pt6VzQ_0k_I': ['The Karate Kid — Aerial Flip Kick', 'Combat', 'Wide Shot', 'Eye Level', 'Tracking / Dolly', 'Overhead Arena', 'Crisp White/Red & Dark Arena', 'Two-Character Interaction', 'Explosive', ['flipping', 'kicking', 'martial-arts', 'landing'], 'Tournament-winning aerial backflip kick with clear takeoff anticipation, mid-air rotation, and clean martial arts landing.'],
  'jM7Eou4bV-Q': ['Spider-Man — Hallway Reflexive Dodge', 'Combat', 'Medium Shot', 'Eye Level', 'Handheld', 'Soft Diffused', 'Warm School Hallway & Neutral', 'Two-Character Interaction', 'Dynamic', ['dodging', 'punching', 'ducking', 'reflexes'], 'Sharp athletic evasion mechanics showing split-second torso slips, head ducks, and effortless counter-punching.'],
  'gmk1iStpovo': ['Shaolin Soccer — Exaggerated Martial Arts Kick', 'Combat', 'Wide Shot', 'High Angle', 'Tracking / Dolly', 'Natural Daylight', 'Warm Dirt Field & Bright Uniforms', 'Crowd / Group', 'Explosive', ['kicking', 'spinning', 'falling', 'slapstick'], 'Hyper-stylized comedic martial arts kick with broad anticipation, impact knockdown, and wide-shot physical staging.'],
  'zvY-EPgYB4Y': ['Kung Fu Panda — Stylized Bamboo Training', 'Combat', 'Wide Shot', 'Eye Level', 'Tracking / Dolly', 'Warm Stylized', 'Bamboo Green & Warm Orange', 'Two-Character Interaction', 'Explosive', ['martial-arts', 'bouncing', 'kicking', 'squash-and-stretch', '3d-animation'], 'DreamWorks 3D martial arts training showcasing heavy-character squash-and-stretch, snappy poses, and contrast of big vs tiny weight.'],
  '2uRRExAY-8g': ['Furious 7 — Close-Quarters Grappling & Throws', 'Combat', 'Medium Shot', 'Eye Level', 'Handheld', 'Warm Interior', 'Gold Marble & Crimson/White', 'Two-Character Interaction', 'Explosive', ['grappling', 'throwing', 'kicking', 'brawling'], 'Fast-paced hand-to-hand grappling with leverage throws, floor rolls, and high-energy limb entanglement.'],
  '6V0r5XNUnjw': ['Sonic the Hedgehog — Super-Speed Bar Brawl', 'Combat', 'Wide Shot', 'Eye Level', 'Steadicam', 'Warm Practical', 'Amber Bar Light & Sonic Blue', 'Crowd / Group', 'Explosive', ['super-speed', 'dodging', 'brawling', 'comedic-timing'], 'Time-frozen bar brawl demonstrating extreme speed contrast, playful mid-air prop gags, and stylized motion staging.'],
  'u-z5139CW1I': ['Sherlock Holmes — Pit Boxing Breakdown', 'Combat', 'Medium Shot', 'Low Angle', 'Handheld', 'Night / Low-Key', 'Gritty Amber & Deep Shadow', 'Two-Character Interaction', 'Dynamic', ['boxing', 'punching', 'impact-reaction', 'knockdown'], 'Tactical bare-knuckle boxing showing clear strike anticipation, visceral hit-reaction follow-through, and heavy knockdown.'],
  'G6f0w5BRasw': ['The Karate Kid — Kung Fu Parrying & Training', 'Combat', 'Wide Shot', 'Eye Level', 'Static / Locked', 'Natural Daylight', 'Courtyard Gray & White', 'Two-Character Interaction', 'Dynamic', ['blocking', 'parrying', 'martial-arts', 'training'], 'Clean full-body courtyard training demonstrating rhythmic arm parries, stance shifts, and repetitive martial arts arcs.'],
  '4m15WAC5khw': ['The Great Wall — Archery Draw & Release', 'Combat', 'Medium Wide', 'Eye Level', 'Tracking / Dolly', 'Backlit / Silhouette', 'Cool Mist & Crimson Pillars', 'Crowd / Group', 'Dynamic', ['archery', 'aiming', 'drawing', 'shooting'], 'Taut bow-drawing mechanics showing back-tension alignment, aiming stillness, and crisp string-release follow-through.'],
  'AZxn9md_aZI': ['Upgrade — Mechanical Precision Kitchen Fight', 'Combat', 'Medium Shot', 'Eye Level', 'Camera-Locked', 'Warm Practical', 'Amber Sunlight & Dark Interior', 'Two-Character Interaction', 'Explosive', ['martial-arts', 'blocking', 'punching', 'robotic'], 'Unique AI-controlled combat featuring rigid robotic torso alignment, ultra-snappy mechanical strikes, and eerie precision.'],
  'z1hLLDMkdlM': ['Ip Man — Wing Chun Hallway Footwork Duel', 'Combat', 'Wide Shot', 'Eye Level', 'Tracking / Dolly', 'Warm Practical', 'Rich Wood Interior & Black/Brown', 'Two-Character Interaction', 'Explosive', ['martial-arts', 'blocking', 'punching', 'kicking', 'footwork'], 'Wide-framed classic Wing Chun duel highlighting clean full-body footwork, rapid centerline strikes, and furniture impacts.'],

  // --- BODY MECHANICS, WEIGHT, DANCE & SLAPSTICK ---
  'bBaNdHqC_Yo': ['Major League — Full-Body Baseball Pitch', 'Body Mechanics', 'Wide Shot', 'Eye Level', 'Static / Locked', 'Natural Daylight', 'Bright Stadium Green & Blue', 'Single Biped', 'Explosive', ['pitching', 'throwing', 'winding-up', 'follow-through'], 'Clean wide stadium shot of a full baseball pitch kinetic chain: leg lift, hip drive, torso whip, and balanced follow-through.'],
  'QhZbpE7mdoU': ['The Karate Kid — Arcade Hip-Hop Dance-Off', 'Body Mechanics', 'Medium Shot', 'Eye Level', 'Handheld', 'Neon / Stylized', 'Vibrant Magenta & Cyan Neon', 'Single Biped', 'Dynamic', ['dancing', 'spinning', 'popping', 'rhythm'], 'Energetic arcade dance showcasing crisp upper-body isolations, rhythmic shoulder hits, and playful performance timing.'],
  'L_l2ii_25tc': ['Chitty Chitty Bang Bang — Mechanical Music Box Dance', 'Body Mechanics', 'Wide Shot', 'Eye Level', 'Static / Locked', 'Warm Stage Light', 'Classic Technicolor Red & Gold', 'Crowd / Group', 'Measured', ['dancing', 'robotic', 'spinning', 'mechanical-motion'], 'Gold-standard live-action reference for stiff, clockwork doll/robotic joint isolations and crisp mechanical holds.'],
  'iX23r272kqg': ['Spider-Man 3 — Jazz Club Stylized Dance', 'Body Mechanics', 'Medium Shot', 'Eye Level', 'Tracking / Dolly', 'Warm Club Light', 'Deep Blue & Warm Amber', 'Two-Character Interaction', 'Dynamic', ['dancing', 'strutting', 'spinning', 'swinging'], 'Expressive jazz-club dance with bold comedic poses, partner spins, and confident rhythmic body language.'],
  'Q0gx_D--iDw': ['Vertical Limit — Cliffside Fall & Rope Weight', 'Body Mechanics', 'Wide Shot', 'High Angle', 'Handheld', 'Natural Daylight', 'Sunlit Canyon Ochre & Shadow', 'Two-Character Interaction', 'Explosive', ['falling', 'climbing', 'dangling', 'weight-shift'], 'Dramatic cliffside slip and rope-arrest fall demonstrating sudden gravitational drop, pendulum swing, and taut tension.'],
  'MvkN3003iU4': ['The Other Guys — Rooftop Comedic Leap & Fall', 'Body Mechanics', 'Extreme Wide', 'High Angle', 'Crane / Aerial', 'Natural Daylight', 'Crisp Sky Blue & Urban Concrete', 'Two-Character Interaction', 'Explosive', ['leaping', 'falling', 'flailing', 'comedic-timing'], 'Wide rooftop launch and vertical descent showcasing bold takeoff poses, mid-air weightlessness, and comedic timing.'],
  'ddXUQu9RC4U': ['Home Alone — Booby Trap Slapstick Stumble', 'Body Mechanics', 'Medium Wide', 'Eye Level', 'Static / Locked', 'Warm Interior', 'Cozy Holiday Red & Dark Basement', 'Single Biped', 'Explosive', ['slipping', 'tripping', 'falling', 'slapstick'], 'Classic live-action slapstick timing with sudden loss of footing, flailing arms, and heavy comedic knockdown.'],
  '0_1NU60qHWs': ['Kung Fu Panda — Stylized Dining & Prop Acting', 'Body Mechanics', 'Medium Wide', 'Eye Level', 'Static / Locked', 'Warm Practical', 'Warm Wood & Amber Lantern', 'Crowd / Group', 'Measured', ['eating', 'gesturing', 'prop-interaction', '3d-animation'], 'DreamWorks 3D table scene showcasing expressive chopstick/bowl prop handling, playful impersonations, and clear staging.'],
  'rmpFmJfEZXs': ['Shrek 2 — Comedic Dinner & Eating Mechanics', 'Body Mechanics', 'Medium Close-Up', 'Eye Level', 'Static / Locked', 'Warm Practical', 'Candlelit Gold & Shrek Green', 'Single Biped', 'Measured', ['eating', 'chewing', 'prop-interaction', '3d-animation'], 'Expressive animated eating mechanics with broad chewing jaw motion, utensil handling, and comedic table reactions.'],
  'yRhRZB-nqOU': ['Spider-Man 2 — Stopping the Train Heavy Bracing', 'Body Mechanics', 'Medium Wide', 'Eye Level', 'Tracking / Dolly', 'Natural Daylight', 'Urban Steel Gray & Red/Blue', 'Single Biped', 'Explosive', ['bracing', 'pulling', 'straining', 'heavy-weight'], 'Ultimate heavy-resistance study showing anchored foot bracing, straining shoulders, tensed facial effort, and massive deceleration.'],
  'r8-BFx3xFJ4': ['Spider-Man: Homecoming — Alleyway Standing Backflip', 'Body Mechanics', 'Medium Wide', 'Eye Level', 'Static / Locked', 'Soft Diffused', 'Brick Alley & Bright Red/Blue', 'Single Biped', 'Dynamic', ['flipping', 'jumping', 'landing', 'acrobatics'], 'Clean full-body alley shot showing superhero anticipation crouch, acrobatic flip mechanics, and grounded landing settle.'],
  'S7OWoc-j8qQ': ['Home Alone — Paint-Can Stairwell Slapstick', 'Body Mechanics', 'Medium Wide', 'High Angle', 'Static / Locked', 'Warm Interior', 'Holiday Green/Red & Wallpaper', 'Two-Character Interaction', 'Explosive', ['falling', 'impact-reaction', 'slapstick', 'stumbling'], 'Textbook physical comedy anticipation, sudden frontal impact recoil, and backward stair-tumble physics.'],

  // --- CHARACTER ACTING & LIP SYNC ---
  'Jwasv_AImtI': ['Detective Pikachu — Mr. Mime Silent Pantomime', 'Acting', 'Medium Shot', 'Eye Level', 'Static / Locked', 'High-Contrast Noir', 'Dark Warehouse & Neon/Blue', 'Two-Character Interaction', 'Dynamic', ['pantomime', 'miming', 'gesturing', 'reacting'], 'Pure silent pantomime masterclass communicating invisible walls, props, and escalating attitude without a single word.'],
  'VKl41s51JvE': ['The Great Gatsby — Fit of Rage Escalation', 'Acting', 'Medium Shot', 'Eye Level', 'Handheld', 'Warm Interior', 'Opulent Cream & Mahogany', 'Two-Character Interaction', 'Explosive', ['arguing', 'shouting', 'rage', 'snapping'], 'Sharp emotional beat shift from tense restraint to explosive rage with sudden lunging posture and forceful gestures.'],
  'fxriLTLhyyY': ['Rocky — Paulie Emotional Breakdown', 'Acting', 'Medium Shot', 'Eye Level', 'Handheld', 'Soft Diffused', 'Muted 1970s Beige & Shadow', 'Two-Character Interaction', 'Dynamic', ['crying', 'breaking-down', 'yelling', 'grappling'], 'Raw emotional collapse showing erratic body language, physical struggle, and vulnerable facial acting.'],
  '9CJ9EDtZ2p8': ['The Money Pit — Walter’s Hysterical Laugh', 'Acting', 'Wide Shot', 'Low Angle', 'Static / Locked', 'Soft Diffused', 'Dusty Plaster & Muted Pink', 'Two-Character Interaction', 'Dynamic', ['laughing', 'reacting', 'comedic-acting', 'losing-composure'], 'Classic escalating hysterical laugh study showing shoulder convulsions, breathing catches, and comedic posture shifts.'],
  'b65C_muXajk': ['La La Land — Nighttime Two-Person Argument', 'Acting', 'Medium Close-Up', 'Eye Level', 'Over-the-Shoulder', 'Night / Low-Key', 'Deep Midnight Blue & Warm Skin', 'Two-Character Interaction', 'Measured', ['arguing', 'pleading', 'gesturing', 'facial-acting'], 'Naturalistic two-character dramatic argument highlighting realistic eye darts, defensive posture, and emotional phrasing.'],
  'u9S41Kplsbs': ['Jaws — The Indianapolis Storytelling Monologue', 'Lip Sync', 'Medium Close-Up', 'Eye Level', 'Static / Locked', 'Night / Low-Key', 'Warm Cabin Wood & Deep Shadow', 'Two-Character Interaction', 'Subtle', ['monologue', 'lip-sync', 'storytelling', 'speaking'], 'Legendary storytelling close-up demonstrating quiet vocal gravity, measured pauses, and subtle eye/mouth phrasing.'],
  'HU7Ga7qTLDU': ['Blade Runner — Tears in the Rain Close-Up', 'Lip Sync', 'Close-Up', 'Eye Level', 'Static / Locked', 'Backlit / Rain', 'Cool Cyan Rain & Pale Skin', 'Single Biped', 'Subtle', ['monologue', 'lip-sync', 'micro-expressions', 'speaking'], 'Intimate close-up facial acting study showcasing subtle brow tension, rain-lit eye focus, gentle smile, and restrained lip sync.'],
  '9t1IK_9apWs': ['Independence Day — Rousing President’s Speech', 'Lip Sync', 'Medium Close-Up', 'Low Angle', 'Slow Push-In', 'Backlit / Dramatic', 'Cool Hangar Blue & Rim Light', 'Single Biped', 'Dynamic', ['speech', 'lip-sync', 'persuading', 'projecting'], 'Progressive vocal and physical projection moving from quiet focus into passionate, wide-jawed crowd delivery.'],
  'rjug2kkgsB4': ['Conclave — Cardinal Lawrence Measured Sermon', 'Lip Sync', 'Medium Close-Up', 'Eye Level', 'Static / Locked', 'Warm Diffused', 'Deep Crimson Vestment & Gold', 'Single Biped', 'Subtle', ['monologue', 'lip-sync', 'speaking', 'micro-expressions'], 'Restrained, crystal-clear dialogue delivery ideal for studying precise consonant shapes, micro-pauses, and composed stillness.'],
  'bEpL6Mt_jrk': ['Flight — Subtle Intoxicated Acting & Drinking', 'Acting', 'Close-Up', 'Eye Level', 'Static / Locked', 'Soft Diffused', 'Muted Courtroom Gray & Navy', 'Single Biped', 'Subtle', ['drinking', 'intoxicated-acting', 'blinking', 'lip-sync'], 'Subtle character acting combining prop interaction (drinking water), heavy eyelids, delayed blinks, and restrained tension.'],
  '6f2-XlVHGcc': ['Matchstick Men — Panic Attack & Nervous Tics', 'Acting', 'Medium Shot', 'Eye Level', 'Handheld', 'Soft Diffused', 'Cool Interior Teal & Natural Light', 'Two-Character Interaction', 'Dynamic', ['panicking', 'pacing', 'twitching', 'reacting'], 'High-anxiety acting study featuring nervous physical tics, rapid breathing, frantic gesturing, and escalating discomfort.'],
  '3wqXNKYn-fQ': ['Get Out — Dawning Realization on Phone', 'Acting', 'Medium Close-Up', 'Eye Level', 'Static / Locked', 'Night / Low-Key', 'Cool Slate & Crisp White', 'Single Biped', 'Subtle', ['realizing', 'reacting', 'listening', 'micro-expressions'], 'Masterclass in subtle silent-beat acting: shifting from calm composure to icy, dawning realization through tiny eye shifts.'],
  '9FnO3igOkOk': ['A Few Good Men — Explosive Courtroom Lip Sync', 'Lip Sync', 'Close-Up', 'Eye Level', 'Static / Locked', 'Soft Diffused', 'Warm Courtroom Wood & Olive', 'Single Biped', 'Explosive', ['shouting', 'lip-sync', 'rage', 'accusing'], 'Iconic high-intensity courtroom monologue showing sharp jaw snaps, flared nostrils, and explosive vocal projection.'],
  '3nGQLQF1b6I': ['My Cousin Vinny — Rapid-Fire Courtroom Dialogue', 'Lip Sync', 'Medium Close-Up', 'Eye Level', 'Static / Locked', 'Warm Interior', 'Wood Paneling & Classic Suit', 'Two-Character Interaction', 'Dynamic', ['speaking', 'lip-sync', 'gesturing', 'comedic-timing'], 'Fast-paced comedic courtroom delivery with expressive hand punctuation, rhythmic head nods, and crisp articulation.'],
  '1jQP0Y2T2OQ': ['Liar Liar — Physical Comedy Courtroom Acting', 'Lip Sync', 'Medium Wide', 'Eye Level', 'Static / Locked', 'Bright Interior', 'Warm Oak Courtroom & Gray Suit', 'Single Biped', 'Explosive', ['gesturing', 'exaggerating', 'lip-sync', 'comedic-acting'], 'Broad Jim Carrey physical acting featuring elastic facial shapes, sweeping arm gestures, and bold silhouette staging.'],
  'IA5YlOXJ_PQ': ['Inception — Subtle Crying & Emotional Release', 'Acting', 'Close-Up', 'Eye Level', 'Static / Locked', 'Soft Diffused', 'Cool Silver Gray & Pale Skin', 'Single Biped', 'Subtle', ['crying', 'emotional-acting', 'micro-expressions', 'blinking'], 'Intimate close-up of quiet crying showing quivering lip muscles, wet-eye blinks, and restrained emotional release.'],
  'b2f2Kqt_KcE': ['The Devil Wears Prada — Understated Desk Delivery', 'Lip Sync', 'Medium Wide', 'Eye Level', 'Static / Locked', 'Bright Diffused', 'Crisp White Office & Black', 'Two-Character Interaction', 'Subtle', ['speaking', 'dismissing', 'lip-sync', 'prop-interaction'], 'Ice-cold minimal acting combining newspaper/prop handling, dismissive glances, and quiet authoritative lip sync.'],
  'SIYkhb2NjfE': ['The Dark Knight — Quiet Storytelling Monologue', 'Lip Sync', 'Medium Close-Up', 'Eye Level', 'Over-the-Shoulder', 'Cool Diffused', 'Muted Steel Gray & Dark Suits', 'Two-Character Interaction', 'Subtle', ['monologue', 'lip-sync', 'storytelling', 'speaking'], 'Calm, intimate two-shot dialogue ideal for studying natural head tilts, quiet cadence, and grounded eye contact.'],
  'yXYRFY5GSO8': ['Inside Out — Sadness Heavy Slumped Acting', 'Acting', 'Wide Shot', 'Eye Level', 'Static / Locked', 'Stylized Glow', 'Vibrant Pixar Blue & Yellow', 'Two-Character Interaction', 'Subtle', ['sad-walk', 'slumping', 'crying', '3d-animation'], 'Pixar 3D acting contrast pairing Sadness’s collapsed, heavy low-energy posture against Joy’s buoyant upright silhouette.'],

  // --- CREATURE, ANIMAL & MECH ---
  '0J4K03Owgwc': ['Spirit — Canyon Horse Gallop & Leap', 'Creature', 'Wide Shot', 'Low Angle', 'Tracking / Dolly', 'Natural Daylight', 'Warm Canyon Gold & Sky Blue', 'Quadruped / Animal', 'Explosive', ['galloping', 'leaping', 'horse', '2d-animation'], 'Iconic 2D/3D equine canyon leap showing coiled takeoff anticipation, extended mid-air suspension arc, and flowing mane secondary motion.'],
  'qRGre50eHbQ': ['The Mask of Zorro — Live-Action Horseback Gallop', 'Creature', 'Medium Wide', 'Eye Level', 'Tracking / Dolly', 'Natural Daylight', 'Dusty Earth & Lush Green', 'Quadruped / Animal', 'Dynamic', ['galloping', 'riding', 'horse', 'quadruped'], 'Real live-action horse gallop tracking shot showing authentic four-beat hoof rhythm, neck bob, and rider weight synchronization.'],
  'Sw4pvbkQ-jk': ['John Wick 3 — Horse Stable Combat Interaction', 'Creature', 'Medium Wide', 'Eye Level', 'Handheld', 'Night / Low-Key', 'Cool Stable Blue & Warm Hay', 'Quadruped / Animal', 'Explosive', ['kicking', 'rearing', 'horse', 'dodging'], 'High-energy human-and-horse interaction showcasing sudden startled horse rear-kicks and heavy quadruped weight.'],
  'G4opczl3j2A': ['Jurassic World Dominion — Urban Raptor Chase', 'Creature', 'Wide Shot', 'Eye Level', 'Tracking / Dolly', 'Natural Daylight', 'Sunlit Limestone & Earth Tones', 'Bipedal Creature', 'Explosive', ['chasing', 'sprinting', 'raptor', 'creature-locomotion'], 'Bipedal dinosaur urban sprint showing horizontal spine balance, rigid tail counterbalance, and aggressive head-forward posture.'],
  'zDQHwzF1n4U': ['Beethoven — Heavy St. Bernard Dog Mechanics', 'Creature', 'Medium Wide', 'Eye Level', 'Static / Locked', 'Warm Interior', 'Cozy Dining Room & Brown/White Fur', 'Quadruped / Animal', 'Dynamic', ['bounding', 'pulling', 'dog', 'quadruped'], 'Heavy giant-breed dog movement showcasing loose jowl/ear follow-through, clumsy mass, and enthusiastic quadruped weight.'],
  'jFQUE_6Zhn0': ['How to Train Your Dragon — Wing Spread & Tail Balance', 'Creature', 'Medium Wide', 'Eye Level', 'Static / Locked', 'Soft Diffused', 'Lush Forest Green & Jet Black', 'Winged Creature', 'Measured', ['wing-spread', 'dragon', 'balancing', '3d-animation'], 'DreamWorks creature acting showing articulated dragon wing folds, expressive ear/head tilts, and grounded quadruped posture.'],
  'ZYZsJYZVt5g': ['King Kong — Gorilla Heavy Weight & Grappling', 'Creature', 'Wide Shot', 'Eye Level', 'Handheld', 'Natural Daylight', 'Jungle Green & Charcoal Fur', 'Quadruped / Animal', 'Explosive', ['knuckle-walking', 'grappling', 'gorilla', 'heavy-weight'], 'Massive gorilla locomotion and creature combat showcasing powerful knuckle-walk weight shifts and heavy shoulder mass.'],
  'ZDyEERuK31Y': ['How to Train Your Dragon — Aerial Dragon Flight', 'Creature', 'Wide Shot', 'Eye Level', 'Crane / Aerial', 'Soft Diffused', 'Overcast Sky Gray & Pine Green', 'Winged Creature', 'Explosive', ['flying', 'flapping', 'banking', 'dragon', '3d-animation'], 'Dynamic winged flight demonstrating rhythmic wing downstroke thrust, aerodynamic banking turns, and rider secondary motion.'],
  'hoT2gNErwP0': ['The Ghost and the Darkness — Live-Action Lion Attack', 'Creature', 'Medium Shot', 'Eye Level', 'Handheld', 'Warm Daylight', 'Savannah Gold & Tawny Fur', 'Quadruped / Animal', 'Explosive', ['lunging', 'pouncing', 'lion', 'quadruped'], 'Real big-cat attack footage showing explosive feline pounce weight, paw-swipe arcs, and coiled muscular power.'],
  '19-Pp7e4jjs': ['Biped Mech — Heavy Mechanical Stomp Walk', 'Creature', 'Wide Shot', 'Low Angle', 'Tracking / Dolly', 'Dusty Daylight', 'Industrial Ochre & Gunmetal', 'Mech / Robot', 'Dynamic', ['heavy-walk', 'stomping', 'mech-walk', 'robotic'], 'Heavy armored bipedal mech walk cycle demonstrating hydraulic leg lift, massive footfall impact, and damped chassis recoil.'],

  // --- FX / VFX ---
  'S1Kbym7WYzs': ['2012 — Yellowstone Volcanic Eruption FX', 'FX / VFX', 'Extreme Wide', 'Eye Level', 'Static / Locked', 'Backlit / Dramatic', 'Fiery Orange Flash & Ash Gray', 'Elemental FX', 'Explosive', ['exploding', 'erupting', 'shockwave', 'vfx'], 'Massive volcanic blast showing blinding ignition flash, expanding shockwave ring, and towering pyroclastic ash plumes.'],
  'RLUhwGLJhsI': ['Backdraft — Practical Fire Plume & Ignition FX', 'FX / VFX', 'Wide Shot', 'Eye Level', 'Static / Locked', 'Night / Fire-Lit', 'Blazing Orange Flame & Dark Smoke', 'Elemental FX', 'Explosive', ['fire', 'exploding', 'billowing', 'flames', 'vfx'], 'Real practical fire backdraft bursting through a doorway with authentic rolling flame tongues and dense smoke dynamics.'],
  '4d-EYIZAqXc': ['The Impossible — Tsunami Water Surge FX', 'FX / VFX', 'Wide Shot', 'High Angle', 'Tracking / Dolly', 'Natural Daylight', 'Turquoise Pool & Foaming Brown Surge', 'Elemental FX', 'Explosive', ['tsunami', 'splashing', 'surging', 'water-vfx'], 'Realistic rushing tsunami wall demonstrating violent white-water foam, debris entrainment, and massive fluid volume.'],
  'W9Tdw5nG4dQ': ['The Perfect Storm — Giant Ocean Wave FX', 'FX / VFX', 'Extreme Wide', 'Low Angle', 'Handheld', 'Stormy Night', 'Deep Storm Blue & White Spray', 'Elemental FX', 'Explosive', ['waves', 'crashing', 'splashing', 'water-vfx'], 'Towering storm ocean wave engulfing a fishing boat with heavy fluid cresting, wind-sheared spray, and rolling buoyancy.'],
};

// Clean, strictly-scoped SEO categories (14 razor-sharp categories)
const SEO_CATEGORIES = [
  {
    id: 'cat_cinema_action_reference',
    slug: 'cinema-action-reference',
    title: 'Cinema Action Reference',
    description: 'Visually audited 8-second live-action and feature animation reference cuts with ShotDeck-grade cinematography and body mechanics metadata.',
    tags: ['cinema-reference', 'live-action-reference', '24fps', 'film-study', 'Action'],
    match: () => true,
  },
  {
    id: 'cat_side_view_walk_cycles',
    slug: 'side-view-walk-cycles',
    title: 'Side-View Walk Cycles',
    description: 'Clean live-action studio front and side-view walk cycle reference footage with measurement grids, slow-motion footfalls, and full-body proportions.',
    tags: ['walk-cycle', 'side-view', 'studio-walk-cycle', 'locomotion', 'Action'],
    match: (c) => Boolean(c.isStudioWalkRef),
  },
  {
    id: 'cat_walk_cycles_strutting',
    slug: 'walk-cycles-strutting',
    title: 'Walk Cycles & Strutting',
    description: 'Walk cycles, confident swagger struts, eccentric comedic walks, sneaky tiptoes, and skateboarding balance reference for animators.',
    tags: ['walk-cycle', 'walking', 'strutting', 'swagger', 'skating', 'locomotion', 'Action'],
    match: (c) => c.verbs.some((v) => ['walk-cycle', 'walking', 'strutting', 'swagger', 'skating', 'comedic-walk', 'character-walk'].includes(v)),
  },
  {
    id: 'cat_sneaky_tiptoe_walks',
    slug: 'sneaky-tiptoe-walks',
    title: 'Sneaky & Tiptoe Walks',
    description: 'Live-action and 2D cartoon sneaky walk cycles, tiptoe stealth strides, and cautious weight placement reference.',
    tags: ['sneaking', 'tiptoeing', 'sneaky-walk', 'walk-cycle', 'locomotion', 'Action'],
    match: (c) => c.verbs.some((v) => ['sneaking', 'tiptoeing'].includes(v)),
  },
  {
    id: 'cat_parkour_chase',
    slug: 'parkour-chase',
    title: 'Parkour & Sprint Chases',
    description: 'Full-body battlefield sprinting, rooftop parkour, vaulting, web-swinging arcs, and dynamic chase locomotion reference.',
    tags: ['parkour', 'running', 'sprinting', 'vaulting', 'swinging', 'locomotion', 'Action'],
    match: (c) => c.verbs.some((v) => ['running', 'sprinting', 'parkour', 'vaulting', 'swinging'].includes(v)),
  },
  {
    id: 'cat_sword_martial_arts',
    slug: 'sword-fighting-martial-arts',
    title: 'Sword Fighting & Martial Arts',
    description: 'Visually verified martial arts duels, Wing Chun, heavyweight boxing, katana choreography, fencing, archery, and close-quarters combat.',
    tags: ['martial-arts', 'sword-fight', 'boxing', 'fencing', 'archery', 'combat', 'Action'],
    match: (c) => c.category === 'Combat',
  },
  {
    id: 'cat_heavy_lifting_weight',
    slug: 'heavy-lifting-weight',
    title: 'Heavy Weight, Bracing & Throws',
    description: 'Full-body heavy bracing, baseball pitching torque, suspended rope weight, and gravity-driven body mechanics reference.',
    tags: ['heavy-weight', 'bracing', 'pitching', 'throwing', 'body-mechanics', 'Action'],
    match: (c) => c.verbs.some((v) => ['bracing', 'heavy-weight', 'pitching', 'throwing', 'dangling', 'climbing'].includes(v)),
  },
  {
    id: 'cat_falling_acrobatics',
    slug: 'falling-acrobatics',
    title: 'Falling, Flips & Acrobatics',
    description: 'Standing backflips, aerial flip kicks, rooftop leaps, cliff falls, and zero-gravity tumbling body mechanics reference.',
    tags: ['falling', 'flipping', 'acrobatics', 'leaping', 'zero-gravity', 'body-mechanics', 'Action'],
    match: (c) => c.verbs.some((v) => ['falling', 'flipping', 'leaping', 'acrobatics', 'tumbling'].includes(v)),
  },
  {
    id: 'cat_dancing_rhythm',
    slug: 'dancing-rhythm',
    title: 'Dancing & Mechanical Rhythm',
    description: 'Hip-hop isolations, jazz club dancing, theatrical stair struts, and clockwork mechanical doll movement reference.',
    tags: ['dancing', 'spinning', 'rhythm', 'mechanical-motion', 'body-mechanics', 'Action'],
    match: (c) => c.verbs.some((v) => ['dancing', 'mechanical-motion', 'popping'].includes(v)),
  },
  {
    id: 'cat_slapstick_physical_comedy',
    slug: 'slapstick-physical-comedy',
    title: 'Slapstick & Physical Comedy',
    description: 'Physical comedy timing, slipping, tripping, stair tumbles, comedic dining, and eccentric silent-film balance reference.',
    tags: ['slapstick', 'physical-comedy', 'slipping', 'tripping', 'comedic-timing', 'Action'],
    match: (c) => c.verbs.some((v) => ['slapstick', 'slipping', 'tripping', 'comedic-walk', 'comedic-acting', 'eating'].includes(v)),
  },
  {
    id: 'cat_crying_emotional_acting',
    slug: 'crying-emotional-acting',
    title: 'Character Acting & Emotions',
    description: 'Character acting masterclasses covering silent pantomime, rage escalation, crying, hysterical laughter, panic attacks, and subtle realization.',
    tags: ['character-acting', 'crying', 'arguing', 'laughing', 'pantomime', 'panicking', 'Action'],
    match: (c) => c.category === 'Acting',
  },
  {
    id: 'cat_lip_sync_monologues',
    slug: 'lip-sync-monologues',
    title: 'Lip Sync & Film Monologues',
    description: 'Close-up film monologues, courtroom speeches, rapid-fire dialogue, and subtle facial micro-expressions for 2D/3D lip-sync study.',
    tags: ['lip-sync', 'monologue', 'dialogue', 'speaking', 'micro-expressions', 'Action'],
    match: (c) => c.category === 'Lip Sync',
  },
  {
    id: 'cat_horse_quadruped_locomotion',
    slug: 'horse-quadruped-locomotion',
    title: 'Creatures, Animals & Mechs',
    description: 'Horse gallops, feline walk cycles, lion attacks, gorilla weight, dragon flight, raptor chases, heavy dogs, and biped mech stomps.',
    tags: ['creature-animation', 'quadruped', 'horse', 'cat-walk', 'dragon', 'raptor', 'mech-walk', 'Action'],
    match: (c) => c.category === 'Creature',
  },
  {
    id: 'cat_explosions_fire_water_fx',
    slug: 'explosions-fire-water-fx',
    title: 'Explosions, Fire & Water FX',
    description: 'Volcanic eruptions, practical fire backdraft plumes, tsunami surges, and giant ocean wave fluid dynamics reference.',
    tags: ['vfx', 'exploding', 'fire', 'tsunami', 'waves', 'water-vfx', 'Medium'],
    match: (c) => c.category === 'FX / VFX',
  },
];

// Old redundant categories to delete so Categories page stays razor-clean
const RETIRED_CATEGORY_IDS = [
  'cat_climbing_scaling',
  'cat_archery_weapon_handling',
  'cat_eating_prop_interaction',
  'cat_dragon_winged_flight',
  'cat_heavy_mech_limp_walks',
  'cat_character_comedic_walks',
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

function getStrictExistingCategoryIds(clip) {
  const ids = new Set([EX.liveAction]);
  const v = new Set(clip.verbs || []);
  if (clip.category === 'Locomotion') {
    if (v.has('walk-cycle') || v.has('walking') || v.has('strutting') || v.has('comedic-walk')) {
      ids.add(EX.walking);
      ids.add(EX.walk);
    }
    if (v.has('running') || v.has('sprinting')) ids.add(EX.running);
    if (v.has('sneaking') || v.has('tiptoeing')) ids.add(EX.sneak);
    if (v.has('jumping') || v.has('leaping')) ids.add(EX.jumping);
    if (v.has('flipping')) ids.add(EX.flips);
    if (String(clip.channel || '').toLowerCase().includes('endless reference')) ids.add(EX.endlessRef);
  } else if (clip.category === 'Combat') {
    ids.add(EX.fighting);
    ids.add(EX.action);
    if (v.has('balancing')) ids.add(EX.balance);
    if (v.has('spinning')) ids.add(EX.spinning);
  } else if (clip.category === 'Body Mechanics') {
    ids.add(EX.bodyMechanics);
    if (v.has('throwing') || v.has('pitching')) ids.add(EX.throwing);
    if (v.has('flipping')) ids.add(EX.flips);
    if (v.has('slipping') || v.has('tripping')) ids.add(EX.tripping);
    if (v.has('eating')) ids.add(EX.eating);
  } else if (clip.category === 'Acting') {
    ids.add(EX.acting);
    ids.add(EX.facial);
    if (v.has('rage') || v.has('arguing')) ids.add(EX.rage);
    if (v.has('laughing') || v.has('pantomime')) ids.add(EX.comedy);
  } else if (clip.category === 'Lip Sync') {
    ids.add(EX.dialogue);
    ids.add(EX.acting);
    ids.add(EX.facial);
  } else if (clip.category === 'Creature') {
    ids.add(EX.creature);
    if (v.has('horse') || v.has('dog') || v.has('lion') || v.has('cat-walk') || v.has('gorilla')) ids.add(EX.animals);
    if (v.has('dragon')) ids.add(EX.dragon);
    if (v.has('flying')) ids.add(EX.flying);
  } else if (clip.category === 'FX / VFX') {
    ids.add(EX.vfx);
    ids.add(EX.impact);
  }
  return Array.from(ids);
}

async function deleteBunnyVideo(guid) {
  if (!guid || !BUNNY_API_KEY || !BUNNY_LIBRARY_ID) return;
  await fetch(`https://video.bunnycdn.com/library/${BUNNY_LIBRARY_ID}/videos/${guid}`, {
    method: 'DELETE',
    headers: { AccessKey: BUNNY_API_KEY },
  }).catch(() => {});
}

async function main() {
  const allRaw = JSON.parse(fs.readFileSync(JSON_PATH, 'utf8'));
  const db = initDb();

  // 1. Delete the 24 dropped clips from Firestore & Bunny Stream
  const dropped = allRaw.filter((c) => DROP_VIDEO_IDS.has(c.video_id));
  console.log(`🗑️ Removing ${dropped.length} visually-mismatched clips from Firestore & Bunny Stream...`);
  const delBatch = db.batch();
  for (const c of dropped) {
    delBatch.delete(db.collection('videos').doc(`mc_verb_${c.video_id}`));
  }
  for (const oldCatId of RETIRED_CATEGORY_IDS) {
    delBatch.delete(db.collection('categories').doc(oldCatId));
  }
  await delBatch.commit();
  await Promise.all(dropped.map((c) => deleteBunnyVideo(c.bunnyGuid)));
  console.log(`✅ Removed ${dropped.length} mismatched clips & ${RETIRED_CATEGORY_IDS.length} redundant categories.\n`);

  // 2. Upgrade the 96 visually-verified clips with ShotDeck metadata
  const kept = allRaw.filter((c) => !DROP_VIDEO_IDS.has(c.video_id) && c.bunnyGuid && c.videoUrl);
  const upgraded = kept.map((clip) => {
    const sd = SHOTDECK[clip.video_id];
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
        clip.isStudioWalkRef ? 'studio-reference' : 'cinema-reference',
        'animation-reference',
      ])
    ).filter(Boolean);

    return {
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
      shotDeckAudited: true,
    };
  });

  // Save upgraded JSON for /movieclips-verbs
  fs.writeFileSync(JSON_PATH, JSON.stringify(upgraded, null, 2), 'utf8');

  // 3. Ensure folder
  let folderId = 'Y0gS1RiYZsdUu4TP47GI';
  const fSnap = await db.collection('folders').where('name', '==', 'Cinema Action Verbs').limit(1).get();
  if (!fSnap.empty) folderId = fSnap.docs[0].id;

  // 4. Upsert the 14 razor-clean SEO categories
  const catBatch = db.batch();
  for (const cat of SEO_CATEGORIES) {
    const matched = upgraded.filter(cat.match);
    if (matched.length === 0) continue;
    const featured = matched[0];
    catBatch.set(
      db.collection('categories').doc(cat.id),
      {
        slug: cat.slug,
        title: cat.title,
        description: cat.description,
        tags: cat.tags,
        href: `/category/${cat.slug}`,
        status: 'published',
        imageUrl: featured.bunnyThumbnailUrl || featured.thumbnail,
        videoUrl: featured.videoUrl,
        featuredVideoId: `mc_verb_${featured.video_id}`,
        updatedAt: admin.firestore.FieldValue.serverTimestamp(),
      },
      { merge: true }
    );
    console.log(`  [Category] ${cat.title} (/category/${cat.slug}) -> ${matched.length} verified clips`);
  }
  await catBatch.commit();

  // 5. Upsert all 96 upgraded ShotDeck videos into Firestore
  const vidBatch = db.batch();
  for (const clip of upgraded) {
    const docId = `mc_verb_${clip.video_id}`;
    const matchedCats = SEO_CATEGORIES.filter((cat) => cat.match(clip));
    const categoryIds = Array.from(
      new Set([...matchedCats.map((c) => c.id), ...getStrictExistingCategoryIds(clip)])
    );
    const categories = Array.from(new Set([clip.category, ...matchedCats.map((c) => c.title)]));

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
        categories,
        shotSize: clip.shotSize || 'Medium Shot',
        cameraAngle: clip.cameraAngle || 'Eye Level',
        cameraMovement: clip.cameraMovement || 'Static / Locked',
        lighting: clip.lighting || 'Natural Daylight',
        colorPalette: clip.colorPalette || '',
        subjectType: clip.subjectType || 'Single Biped',
        energyLevel: clip.energyLevel || 'Dynamic',
        shotDeckAudited: true,
        isShort: false,
        status: 'published',
        folderId,
        source: clip.isStudioWalkRef ? 'studio-walk-reference' : 'cinema-action-verbs',
        sourcePlatform: 'bunny',
        importSource: 'cinema-action-verbs',
        fps: 24,
        duration: clip.clipDuration || 8,
        width: clip.width || 1278,
        height: clip.height || 532,
        updatedAt: admin.firestore.FieldValue.serverTimestamp(),
      },
      { merge: true }
    );
  }
  await vidBatch.commit();

  console.log(`\n🎉 ShotDeck Audit Complete! ${upgraded.length} visually-verified clips upgraded in Firestore & ${JSON_PATH}`);
}

main().catch((err) => {
  console.error('❌ Audit failed:', err);
  process.exit(1);
});
