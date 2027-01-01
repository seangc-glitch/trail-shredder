// =========================================================================
// 1. CANVAS SETUP, WEBGL COMPOSITOR & TRUE WORLD SCALE
// =========================================================================
// True 1:1 bicycle-to-meter scale: 29" wheel diameter 78px ≈ 0.75m, g = 940px/s² ≈ 9.81m/s²
const PX_PER_METER = 100;

const initialDisplayCanvas = document.getElementById('game-canvas');
const glEnabled = (typeof WebGLRenderer !== 'undefined') && WebGLRenderer.init(initialDisplayCanvas);
const displayCanvas = (typeof WebGLRenderer !== 'undefined' && WebGLRenderer.displayCanvas)
  ? WebGLRenderer.displayCanvas
  : initialDisplayCanvas;
const canvas = glEnabled ? WebGLRenderer.sceneCanvas : displayCanvas;
let ctx = canvas.getContext('2d');
let viewW = window.innerWidth;
let viewH = window.innerHeight;

function resizeCanvas() {
  viewW = window.innerWidth;
  viewH = window.innerHeight;
  const q = (typeof gameSettings !== 'undefined' && gameSettings.quality) ? gameSettings.quality : 'high';
  const isMobile = (typeof gameSettings !== 'undefined' && gameSettings.platformMode === 'mobile');
  const maxDpr = isMobile
    ? (q === 'low' ? 0.70 : q === 'medium' ? 0.85 : 1.0)
    : (q === 'low' ? 0.72 : q === 'medium' ? 0.95 : 1.25);
  const dpr = Math.min(window.devicePixelRatio || 1, maxDpr);
  // Fluid UI scale responsive to window / mobile / fullscreen size + user UI Scale setting
  const isCompactViewport = viewW < 900 || viewH < 560;
  const minScale = isCompactViewport ? 0.68 : 0.92;
  const baseUiScale = Math.max(minScale, Math.min(1.5, Math.min(viewW / 1280, viewH / 800)));
  const uiMode = (typeof gameSettings !== 'undefined' && gameSettings.uiScale) ? gameSettings.uiScale : 'auto';
  const uiMul = uiMode === 'compact' ? 0.88 : uiMode === 'large' ? 1.14 : 1.0;
  document.documentElement.style.setProperty('--ui-scale', (baseUiScale * uiMul).toFixed(3));
  if (glEnabled) {
    WebGLRenderer.resize(viewW, viewH, dpr);
  } else {
    displayCanvas.width = Math.floor(viewW * dpr);
    displayCanvas.height = Math.floor(viewH * dpr);
  }
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  if (typeof Scene3DAdapter !== 'undefined') Scene3DAdapter.resize(viewW, viewH, dpr);
}
window.addEventListener('resize', resizeCanvas);
document.addEventListener('fullscreenchange', resizeCanvas);

// =========================================================================
// 1B. PERSISTENT GAME SETTINGS (VSYNC, GRAPHICS QUALITY, AUDIO & MISC)
// =========================================================================
const DEFAULT_GAME_SETTINGS = {
  vsync: true,
  vsyncRate: 'auto',      // 'auto' | '60' | '30' (used when vsync ON)
  fpsCap: 144,            // 0 = uncapped, or 30/60/120/144 (used when vsync OFF)
  quality: 'high',        // 'low' | 'medium' | 'high'
  showFps: false,
  masterVolume: 0.85,
  menuMusic: true,
  platformMode: 'desktop', // 'desktop' | 'mobile'
  touchControls: 'hide',   // synced with platformMode
  uiScale: 'auto',         // 'compact' | 'auto' | 'large'
  rendererMode: '2.5d',
  speedUnit: 'mph',
  showRider: true,
  slomoZoom: true
};

function loadGameSettings() {
  try {
    const raw = localStorage.getItem('trail_shredder_settings_v1');
    if (raw) {
      const parsed = JSON.parse(raw);
      return Object.assign({}, DEFAULT_GAME_SETTINGS, parsed);
    }
  } catch (_e) {}
  return Object.assign({}, DEFAULT_GAME_SETTINGS);
}

function saveGameSettings() {
  try {
    localStorage.setItem('trail_shredder_settings_v1', JSON.stringify(gameSettings));
  } catch (_e) {}
}

const gameSettings = loadGameSettings();
resizeCanvas();


// =========================================================================
// 2. TUNING, BIKE SPECS, TRAIL CONFIGS & TIME-OF-DAY PALETTES
// =========================================================================
const GAME_VERSION = 'v3.11.0';

const GAME_CHANGELOG = [
  {
    version: 'v3.11.0',
    title: 'Studio-Grade Specialized S-Works Demo 11 Remodel (Hollow Linkage Bay & 32T HighGear Idler)',
    tag: 'Latest',
    items: [
      'Remodeled the Specialized S-Works Demo 11 with high-detail DH components: sculpted 29"/27.5" S-Works Cannibal knobby tires, deep DT Swiss EX 471 rims with CNC spoke nipples & slotted rotors, Öhlins DH38 m.2 dual-crown fork lowers/crowns/stanchions, detailed cockpit & hydraulic levers, SRAM-style DH crankarms & pinned flat pedals, 3D 7-speed cassette, and sculpted race saddle.',
      'Rebuilt the Marbled Crimson carbon FrontTriangle with a true HOLLOW twin-wall linkage bay (open top shock tunnel & underside pocket) and tucked the moving Chainstay push-nose, PushLink, and lower CNC bellcrank completely inside the frame so internal links stay hidden from side view while moving 100% coaxially with the X-Ray lines.',
      'Removed the static placeholder HighGear bar and added a real exposed 32T narrow-wide toothed CNC HighGear chain idler sprocket, compact matte-black HighGear housing with silver Torx bolts, 12T lower chain guide tensioner pulley, multi-part SRAM XX DH rear derailleur with twin toothed pulleys, and individual-link roller chain routing.'
    ]
  },
  {
    version: 'v3.10.0',
    title: 'Added Full 3D Specialized S-Works Demo 11 (6-Bar High-Pivot DH) & Status 2 Alignment Fix',
    tag: 'Update',
    items: [
      'Added the full 3D Specialized S-Works Demo 11 mullet DH machine in glossy Marbled Crimson Red carbon with Öhlins DH38 m.2 dual-crown fork, Öhlins TTX22M.2 yellow coil shock & gold piggyback reservoir, matte-black HighGear mid-mounted drive enclosure, SRAM XX DH crankset, 32T HighGear idler sprocket, 7-speed 3D toothed DH cassette, DT Swiss EX 471 rims, S-Works Cannibal tires, and white S-WORKS / SPECIALIZED graphics.',
      'Built an exact closed-loop 6-bar High-Pivot Pull-Link Bellcrank solver animating the high-pivot chainstay + forward push-nose arm, horizontal CNC truss upper rocker, forged PushLink coupler strut, lower CNC shock bellcrank, Horst-link seatstay dropout, and coaxial yellow coil shock — complete with 10 dual-sided CNC linkage bolts and full color-coded 6-bar Linkage X-Ray ("X") lines.',
      'Specialized Status 2 170: Fixed seat tube-to-dropper collar alignment (-0.258, 0.842) and rebuilt both the Fox DHX upper shock body/piggyback and helical black coil spring strictly coaxial along the shock axis.'
    ]
  },
  {
    version: 'v3.9.2',
    title: 'Status 2 170 Solid Headtube/Seat-Tube Fix & Nomad MX Slotted VPP Linkage + Deeper Travel',
    tag: 'Update',
    items: [
      'Specialized Status 2 170: Fixed the inverted swept-tube triangle winding that caused backface culling (making the headtube and seat tube look transparent) so both tubes are now 100% solid and opaque, and aligned the tapered headtube coaxially with the Fox 38 fork steerer/crown.',
      'Santa Cruz Nomad MX: Rebuilt the Upper VPP Link into its signature slotted twin-rail CNC link with an open central oval weight-relief cutout window and concentric bearing caps, rebuilt the Lower VPP Link into a sculpted forged bellcrank with shock-eyelet clevis tabs, added the closing lower-link X-Ray edge, and increased rear travel (20.5 → 22.8, softer plush spring/damping, wider VPP solver range & calibrated ride height) for full deep 170mm+ lower-link VPP compression.'
    ]
  },
  {
    version: 'v3.9.1',
    title: 'Specialized Status 2 170 Accurate FSR Linkage, S-Curved Frame, Toothed Drivetrain & STATUS Badge',
    tag: 'Update',
    items: [
      'Rebuilt the Specialized Status 2 170 rear suspension into its authentic 2-piece forward-pivoted FSR layout: matte-black forged twin-arm H-link rocker pivoted ahead of the iconic S-curved seat tube with recessed concentric bearing caps, forged matte-black wishbone shock-extension yoke straddling the seat tube into the Fox DHX coil shock, sculpted triangular downtube shock clevis, seatstay U-bridge yoke, and ribbed sawtooth rubber chainstay protector.',
      'Added real 3D toothed drivetrain hardware: a 32-tooth narrow-wide chainring with 4-arm spider & machined silver tooth tips, plus a 12-speed graduated toothed cassette (51T–10T) with dark anodized climbing cogs.',
      'Added tapered headtube with recessed internal cable routing ports and crisp transparent white stencil STATUS / 170 FSR headtube wrap badge & Specialized "S" emblem plus top-tube stencil decals.'
    ]
  },
  {
    version: 'v3.9.0',
    title: 'Added Full 3D Specialized Status 2 170 (Harvest Gold / Obsidian Fade & Working FSR Horst-Link Coil)',
    tag: 'Update',
    items: [
      'Added the full 3D Specialized Status 2 170 mullet freeride/enduro machine in its signature Satin Metallic Harvest Gold to Obsidian Charcoal airbrush-fade finish.',
      'Built an accurate working 4-bar Specialized FSR Horst-Link rear suspension with articulated Horst-link dropout ahead of the rear axle, forged matte-black FSR rocker link driving a compressing black-spring Fox DHX Performance coil shock with upper FOX piggyback reservoir, full 7-bolt CNC linkage hardware, and color-coded Linkage X-Ray ("X") lines.',
      'Detailed with black-stanchion 170mm Fox 38 Rhythm fork (blue GRIP dial & 38/FOX lowers graphics), Specialized Butcher GridTrail/GridGravity T9 mullet tires, inner-downtube side-load water bottle cage, MRP upper chainguide, working X-Fusion Manic dropper post, and Shimano Deore 12-speed drivetrain.'
    ]
  },
  {
    version: 'v3.8.6',
    title: 'Propain Tyee 6 AL PRO10 Linkage Cleanup & YT Tues Core 4 Smooth Monocoque Redesign',
    tag: 'Update',
    items: [
      'Propain Tyee 6 AL: Removed the two stray vertical silver pillars flanking the rear shock, rebuilt the Upper Rocker and Lower Link into authentic matte-black forged CNC PRO10 bellcranks with recessed Dirt Shield bearing caps, completed the triangular PRO10 Linkage X-Ray lines, and fixed lower chain/drivetrain rotation tracking through full 100% travel.',
      'YT Tues Core 4: Re-sculpted the front triangle into a smooth monocoque carbon silhouette (sleek straight-sloping top tube curving cleanly into the seat-mast, crisp straight downtube hugging the rock guard into the BB cradle, seamless rounded headtube shoulder blend, and smooth downtube shock-mount boss), smoothed the V4L rocker boom with recessed bearing collars, and seated the YT headtube crest flush with full glTF alpha transparency (zero square sticker box).'
    ]
  },
  {
    version: 'v3.8.5',
    title: 'Added Santa Cruz V10 8 (Legacy) to Legacy Bikes',
    tag: 'Update',
    items: [
      'Added the original procedural Santa Cruz V10 8 (Legacy) monocoque carbon model to the Legacy Bikes section across the Main Menu, 3D Showroom, Garage, and Setup Drawer with full VPP coil suspension, Fox 40 fork, and CNC linkage bolts.'
    ]
  },
  {
    version: 'v3.8.4',
    title: 'YT Capra Core 4 3D GLB Linkage Fix',
    tag: 'Update',
    items: [
      'Fixed a regression introduced in v3.8.3 where the YT Capra Core 4 3D linkage bolt update referenced the Commencal META SX VCS variables, causing the Capra 3D model to throw a ReferenceError and freeze.'
    ]
  },
  {
    version: 'v3.8.3',
    title: 'Authentic Commencal META SX V5 VCS Dual-Short-Link Rear Triangle & CNC Pivot Bolts',
    tag: 'Update',
    items: [
      'Rebuilt the Commencal META SX V5 rear suspension into its real VCS (Virtual Contact System) dual-short-link layout: one-piece rigid welded rear triangle with vertical front upright strut, kinked low chainstay & ribbed rubber chainstay protector, sculpted matte-black CNC upper rocker link with slotted Fox Float X2 shock clevis, and compact matte-black CNC lower short link tucked above the BB.',
      'Replaced the generic single-pivot kinematics with an exact closed-loop VCS 4-bar virtual-pivot solver, full 7-bolt dual-sided CNC linkage hardware (upper & lower frame pivots, upper & lower rear-triangle upright pivots, front & rear shock eyelets, and rear axle), and accurate color-coded Linkage X-Ray ("X") lines.'
    ]
  },
  {
    version: 'v3.8.2',
    title: 'Authentic Canyon Torque CF 7 Triple-Phase 4-Bar Horst-Link & CNC Pivot Bolts',
    tag: 'Update',
    items: [
      'Rebuilt the Canyon Torque CF 7 rear suspension into its real Triple-Phase 4-bar Horst-Link system: sculpted forward-wrapping seat-tube rocker link (20 Nm main pivot boss + matte-black rear dust cap), continuous seatstay forward shock-extension yoke with recessed LO/HI flip-chip (16 Nm) driving the RockShox Vivid Air shock, articulated Horst-link rear dropout carrier ahead of the rear axle, and ribbed sawtooth rubber chainstay protector.',
      'Added full 7-bolt dual-sided CNC linkage pivot hardware (main chainstay pivot, Horst-link dropout pivot, rear axle, 20 Nm rocker main pivot, rocker-to-seatstay pivot, front shock mount, and LO/HI flip-chip shock eyelet) synced live with an exact closed-loop 4-bar Horst-link solver and color-coded Linkage X-Ray ("X") lines.'
    ]
  },
  {
    version: 'v3.8.1',
    title: 'Authentic Commencal Supreme DH V5 6-Bar HVCS Linkage & Precision CNC Pivot Bolts',
    tag: 'Update',
    items: [
      'Rebuilt the Commencal Supreme DH V5 rear suspension into its real 6-bar High Virtual Contact System (HVCS): upper seesaw rocker extending through the split seat-tube window to compress the vertical inverted Fox Float X2 straight down, lower forged link behind the BB creating a true rearward high-virtual-contact axle path, sculpted vertical black HVCS control arm with rear mud-flap fin & moving 18T high-pivot idler pulley, and articulated Horst-link rear dropout carrier.',
      'Upgraded the inverted Fox Float X2 into a true telescoping two-piece shock (fixed lower EVOL air can + downward-sliding Kashima gold upper shaft and blue-dial piggyback reservoir) with full 9-bolt CNC linkage hardware and accurate 6-bar HVCS color-coded Linkage X-Ray ("X") lines.'
    ]
  },
  {
    version: 'v3.8.0',
    title: 'Authentic Canyon Sender 6-Bar MX-Link, Universal CNC Linkage Bolts & Press "X" Linkage X-Ray Mode',
    tag: 'Update',
    items: [
      'Rebuilt the Canyon Sender CFR rear suspension into its authentic 6-bar MX-Link system: split seat-tube shock window, horizontal upper rocker, sculpted vertical MX-Link push/pull strut behind the seat tube, lower CNC bellcrank driving the diagonal Fox DHX2 coil shock, and Horst-link pivot hardware.',
      'Added machined 3D dual-sided CNC linkage pivot bolts across every single bike in the game, synced live to every moving suspension pivot.',
      'Added Live Linkage X-Ray Mode (press "X" while riding or in the Showroom, or click "🔗 Linkage (X)" in the Showroom): outlines every bike\'s real kinematic linkage in distinct glowing colors (Cyan chainstay, Green seatstay, Gold upper rocker, Purple/Magenta secondary MX-Link / VPP lower link, Orange shock stroke, White fork travel) so you can watch every linkage work in real time.'
    ]
  },
  {
    version: 'v3.7.1',
    title: 'Upgraded Main Menu Soundtrack: Louder Drums, Earlier Drop & 24-Bar Arrangement',
    tag: 'Update',
    items: [
      'Rebuilt the main menu soundtrack into an evolving 24-bar, 96 BPM arrangement with fresh chord progressions across A1, A2, B1, B2, Bridge, Build, and Chorus sections so it feels far less repetitive.',
      'Drums now start almost immediately: a quick 1-bar pulse intro with a crisp hi-hat and tom pickup drops straight into the full beat at ~2.5s instead of waiting 11s.',
      'Made the drums significantly louder and punchier through a dedicated drum sub-bus and soft dynamics compressor: added a kick beater click transient, snappier snare body + noise, crisper 16th-note hi-hats, and live tom fills on transition bars.',
      'Added two distinct soaring synth lead phrases in Sections B1/B2, a bright chorus hook with dual-oscillator lead harmony, octave-bouncing basslines, and rotating arpeggio patterns.'
    ]
  },
  {
    version: 'v3.7.0',
    title: 'Build a Bike Workshop, Custom Paint Jobs & Presets, Forward-Flip Recovery',
    tag: 'Update',
    items: [
      'Added forward-flip recovery physics: leaning back (A / ArrowLeft) on the front wheel shifts rider weight off the back and actively arrests forward nose-flips up to ~64°; past the point of no return (~65°+), gravity takes over.',
      'Unlocked the full Garage Paint & Decals workshop with 12 real-world MTB paint presets, custom frame color & finish picker (Gloss, Matte, Metallic, Raw Alloy), and individual coloring for fork lowers, stanchions, rear shock/coil, rims, bars, grips, saddle, and pedals.',
      'Added the new "Build a Bike" workshop tab in the Garage — pick any frame, fork, rear shock, wheel size, rim style, tire casing, drivetrain, brakes, dropper post, and custom paint colorway, preview it live in 3D, save custom builds locally, and ride them from the Ride menu.',
      'Unlocked Wheels & Tires, Cockpit & Grips, Drivetrain, Brakes, and Dropper tabs in the Garage — every custom part changes live bike physics and persists automatically.'
    ]
  },
  {
    version: 'v3.6.3',
    title: 'True Combined Bike+Rider CG Torque on Front-Wheel Landings',
    tag: 'Update',
    items: [
      'Fixed the unrealistic counter-clockwise fork torque that slammed the rear wheel back down even when landing nearly vertical (~85°+) nose-first.',
      'Front-wheel-only ground reaction, rail constraint, and gravity lever torques now pivot around the true combined bike+rider center of mass (localToWorld(-4, -40)): mild nose landings settle back naturally, while over-center vertical nose landings naturally flip forward upside down.'
    ]
  },
  {
    version: 'v3.6.2',
    title: 'Removed Artificial OTB Auto-Ejection — Pure Regular Gravity Physics',
    tag: 'Update',
    items: [
      'Removed all artificial Over-The-Bars landing auto-ejection, endo-kick torques, and front-wheel save nerfs so small/moderate nose impacts never randomly throw you off the bike.',
      'Restored pure regular gravity, lever torque, and full front/rear counter-modulation on one-wheel landings; crashes now happen only on real head-to-ground impacts, mid-trick bails, or fork snaps.'
    ]
  },
  {
    version: 'v3.6.1',
    title: 'Authentic YT Tues Core 4 V4L Redesign, Natural Gravity Nose-Flips & Forgiving Landings',
    tag: 'Update',
    items: [
      'Rebuilt the YT Tues Core 4 3D frame and working V4L linkage to match the real YT CAD profile: sculpted turquoise monocoque headtube nose with side-visible YT crest, curved seat-mast Y-junction, straight downtube flowing into a low BB cradle, horizontal forward-wrapping turquoise V4L rocker boom pivoted directly on the downtube with recessed black bearing bolt and drop-down shock V-tab, downtube-mounted Kashima Fox Float X2 air shock, ribbed black chainstay protector, and LIVE UNCAGED chainstay branding.',
      'Reworked Over-The-Bars and nose-landing physics for far more forgiving landings: instant OTB slams now occur only on really hard impacts, while hitting the ground at a very sharp forward angle (like the fork nearly parallel to the landing) now lets real center-of-mass gravity take over and physically flip the bike forward over the front wheel.',
      'Made OTB and steep nose-landing fork snaps genuinely rare so forks no longer snap every time you go over the bars.'
    ]
  },
  {
    version: 'v3.6.0',
    title: 'Canyon Sender, Canyon Torque CF 7, YT Tues Core 4, Tougher Forks & Deeper Commencal DH Rear Travel',
    tag: 'Update',
    items: [
      'Added full 3D Canyon Sender CFR DH sled (pearl-white carbon front triangle with CANYON & gold SENDER graphics, matte-black rear stays with white stripes & rear mudguard, high-pivot chain idler, black-coil Fox DHX2 4-bar linkage, DT Swiss EX 1500 mullet wheels, and shared V10 Fox 40 fork).',
      'Added full 3D Canyon Torque CF 7 (metallic ocean-blue to emerald-teal carbon frame, 170mm black RockShox ZEB fork, working 4-bar RockShox Vivid Air shock, dropper post, and SUNringlé mullet wheels).',
      'Added full 3D YT Tues Core 4 DH race rig (gloss turquoise carbon frame with YT headtube crest, turquoise V4L wrap-around rocker driving a diagonal Kashima Fox Float X2 shock, Crankbrothers Synthesis wheels, and shared V10 Fox 40 fork).',
      'Toughened fork snap thresholds across both trail impacts and Over-The-Bars crashes so forks absorb big hits realistically and only shear off on extreme catastrophic smashes.',
      'Boosted Commencal Supreme DH V5 rear suspension travel and shock stroke for noticeably deeper, plusher 200mm+ World Cup rear travel.'
    ]
  },
  {
    version: 'v3.5.2',
    title: 'Exact Headtube-to-Fork Alignment & Clean Fox 40 Lowers',
    tag: 'Update',
    items: [
      'Auto-fitted the shared V10 Fox 40 upper crown, upper stanchions, and steerer tube dynamically to each bike\'s exact headtube length so both crowns clamp dead-flush and the steerer never pokes through the stem/bars.',
      'Fixed Commencal Supreme DH V5 headtube anchor coordinates (2.7cm forward offset) and locked all swapped forks strictly collinear with each frame\'s physical headtube axis.',
      'Removed the extra grey seal cylinders on the recolored Orange and Silver/Pink Fox 40 lowers and removed the static floating stanchion O-ring seam.'
    ]
  },
  {
    version: 'v3.5.1',
    title: 'Smooth Rock Garden Entries, Float Physics, OTB Fork Snaps & Grounded Crash Friction',
    tag: 'Update',
    items: [
      'Added gentle lead-in and exit slopes plus a continuous cobble base bed and wider overlapping slabs in rock gardens so bikes float cleanly over them without catching wheels.',
      'Improved rock-garden tire rollover & speed retention, and switched OTB landing checks to the macro trail slope so small rock bounces never cause false crashes.',
      'Major high-speed / big-air Over-The-Bars impacts now realistically snap the fork off in sparks and dirt during the crash.',
      'Fixed crashed bikes floating above their shadow by replacing the fixed drop offset with dynamic wheel-standoff grounding across all bike sizes.',
      'Added real dirt-digging Coulomb and static friction (and disabled wheel momentum boost while crashed) so fallen bikes skid realistically to a full stop.'
    ]
  },
  {
    version: 'v3.5.0',
    title: 'V10 Fox 40 Upgrade, True Swap-Fork & Rear-Shock Travel Physics, Straight Grim Donut Downtube',
    tag: 'Update',
    items: [
      'Upgraded every Fox 40 bike (Commencal Supreme DH V5, Grim Donut V2) and all Garage Fox 40 options (Black/Gold, Silver/Pink, Factory Orange) to share the high-detail Santa Cruz V10 Fox 40 3D mesh with custom recolored lowers and graphics.',
      'Fixed Garage swap-fork travel calibration so every swapped fork (80mm–400mm, including Fox 38 170mm) displays true millimeter stanchion length and full stroke aligned coaxially with every frame headtube.',
      'Expanded the Rear Shock catalog to 19 shocks across every travel range (100–120mm XC, 130–150mm Trail, 160–180mm Enduro, 200–210mm DH, 250–380mm Freeride) with Garage travel-range filters and dynamic rear-triangle extension that raises or lowers the swingarm based on shock travel.',
      'Straightened the Pinkbike Grim Donut V2 downtube (3D GLB + 2D) with flush-mounted bottle cage and fixed impact jitter by leveling front/rear axle geometry, boosting 57° fork damping stability, and smoothing tilted manual ground-contact lift.'
    ]
  },
  {
    version: 'v3.4.0',
    title: 'Randomized Trails, Spaced A-Line, Realistic OTB & 3D Crash Tumbling, Upgraded Forest & Trail Textures',
    tag: 'Update',
    items: [
      'Added deterministic seeded feature randomization across all regular trails (Green, Blue, Black, Devil\'s Spine Canyons, Whistler A-Line, and DH Bike Park) so every section and reset delivers a fresh, non-repeating feature order.',
      'Expanded and spaced out Whistler A-Line (156m sections) with generous flat run-ins, landing recovery zones, and longer gaps between tabletops and kickers.',
      'Added realistic Over-The-Bars (OTB) physics: landing steeply nose-first now catches the front wheel, kicks the rear end upward, and launches the rider over the bars instead of self-balancing back down.',
      'Upgraded 3D crash physics so wrecked bikes actively tumble end-over-end, roll, yaw sideways, skid, bounce off handlebars/saddle, and tip cleanly onto their side in the dirt.',
      'Fixed missing pine bough UVs, added 512px layered conifer needle/bark bump textures, introduced Western Red Cedar and broadleaf maple/alder tree variety, and built 1024x512 multi-zone PNW & Red-Rock Canyon terrain atlases with dual tire-track ruts, roots, pebbles, and pine needles.'
    ]
  },
  {
    version: 'v3.3.0',
    title: 'Pinkbike Grim Donut V2, Santa Cruz Nomad MX VPP, Cannondale Habit 3 & Monster 400 Overhaul',
    tag: 'Update',
    items: [
      'Added full 3D Pinkbike Grim Donut V2: iconic 57° super-slack gloss-black frame with hot-pink Grim Donut top-tube script, 200mm Fox 40 Silver/Pink Kashima dual-crown fork, working 4-bar vertical Kashima Float X2 air shock, under-top-tube mini pump, bottle cage, dropper post, and hot-pink spoked 29er Assegai wheels.',
      'Added full 3D Santa Cruz Nomad MX (29"/27.5" mullet): angular sky-blue carbon front triangle with hot-pink SANTA CRUZ downtube branding, true counter-rotating lower-link VPP 4-bar linkage, horizontal RockShox Super Deluxe piggyback shock, and 170mm black ZEB fork.',
      'Added full 3D 2025 Cannondale Habit 3 brushed raw-silver 29er trail bike with working 4-bar Horst-link Deluxe Select+ air shock, 140mm RockShox Pike fork, and SRAM NX 12-speed drivetrain.',
      'Rebuilt the Monster 400 in full 3D with slammed 59° freeride geometry, solid downtube shock clevis, working 4-bar 380mm lime coil linkage, and live chain tracking (original preserved in Legacy Bikes).',
      'Fixed rear-wheel ground clipping during manuals/stoppies, upgraded Trickshot-style scaled air handling across all bikes, and made all 3D GLB loaders auto-retry on transient load errors (fixing Capra Core 4 fallback).'
    ]
  },
  {
    version: 'v3.2.0',
    title: 'Mobile Smoothness & VSync Overhaul, Silent Touch Controls & Right-Side Trick Column',
    tag: 'Update',
    items: [
      'Replaced fixed-accumulator sawtooth steps with frame-exact substepped physics, exponential frame-rate-independent camera damping, and real VBlank integer-divisor VSync with EMA dt smoothing.',
      'Added a dedicated Mobile GPU/CPU performance profile (capped DPR, direct rendering without heavy offscreen bloom FBO, tuned 512–768px shadows, lighter particles, wider terrain rebuild chunks, and sunbeams disabled on mobile).',
      'Silenced UI menu click beeps on all mobile riding and air trick buttons so touch controls are completely quiet.',
      'Moved mobile Air Trick buttons into a clean vertical column docked on the right side of the screen above Hop & Pedal in both portrait and landscape.'
    ]
  },
  {
    version: 'v3.1.1',
    title: 'Pop-Then-Progressive Manual & Nose-Wheelie Physics',
    tag: 'Fix',
    items: [
      'Replaced the flat ground-tilt torque with a crisp initial pop off two wheels followed by progressively heavier pull resistance as manual / nose-wheelie angle gets steeper.',
      'Added smooth viscous single-wheel tilt damping (eliminating the sudden slingshot-flip when lifting off) and gentle gravity while modulating balance — zero hard angle cap.'
    ]
  },
  {
    version: 'v3.1.0',
    title: 'Unrestricted Ground Tilt, Desktop/Mobile Mode & Proportional Touch Controls',
    tag: 'Latest',
    items: [
      'Removed artificial wheelie angle cap and boosted ground tilt torque so pulling manuals and nose wheelies / stoppies is snappy, effortless, and fully player-modulated.',
      'Added nose-wheelie / stoppie scoring (SICK NOSE MANUAL!) and feather-friendly rear-wheel manual scoring (STYLISH MANUAL!).',
      'Added Desktop vs Mobile selection screen right after the main menu (also switchable anytime in Settings → Misc & UI).',
      'Desktop mode hides all mobile touch buttons and clickable trick pills for a clean unobstructed keyboard HUD.',
      'Mobile mode adds proportional viewport-scaled multi-touch controls with pointer capture (ergonomic Lean Back / Lean Fwd, stacked Hop + Brake / Pedal), compact mobile HUD, safe-area padding, and responsive menus for both portrait and landscape phones.'
    ]
  },
  {
    version: 'v3.0.0',
    title: 'Red-Rock Canyons Map, Major 3D Graphics Overhaul & Stunt Bike Extreme Suspension',
    tag: 'Major',
    items: [
      "Moved ◆◆ Devil's Spine into a brand-new Utah Red-Rock Canyons biome with stratified sandstone mesas, towering canyon walls, spires, hoodoos, terracotta trails, warm desert skies, and sagebrush/yucca flora.",
      'Major 3D graphics & trail realism overhaul: 512px procedural packed-loam & stratified sandstone textures, desaturated photorealistic PNW conifers, staggered natural boulder rock gardens, fixed earthy 3D dirt particles, 2048px shadows, and enhanced ACES filmic grading.',
      'Reworked suspension to feel like Stunt Bike Extreme: ultra-smooth critically/over-damped oil-piston feel, zero pogo bounce, supple small-bump melt, planted traction, and level cliff drop-offs without involuntary backflips.',
      'Toned down trail chatter by ~60% across all regular trails into subtle, natural rounded singletrack ripples.'
    ]
  },
  {
    version: 'v2.9.0',
    title: 'Rideable Rock Gardens, Traction Suspension, Real Drops/Gaps & Ground Chatter',
    tag: 'Latest',
    items: [
      'Lowered and widened embedded rock garden slabs (7–16 cm scaled with smoothstep bevels) so all bikes roll cleanly through rock gardens without getting hung up.',
      'Reworked suspension traction & frame stability: active wheel ground-tracking into troughs, bump-isolated pitch torque when both wheels are grounded, and smooth trail-slope stabilization (zero frame rocking!).',
      'Sculpted rounded dirt braking bumps directly into the higher-resolution 3D terrain ribbon (no fake wooden log strips) and protected chatter zones from spurious fork snaps.',
      'Built real elevated timber cliff drops with long downhill catch landings and real deep canyon gaps with sculpted dirt landing mounds across all trails.',
      "Reworked ◆◆ Devil's Spine with smoother steep alpine roll transitions, two real cliff drops, rideable rocky rollers, and a pro canyon gap."
    ]
  },
  {
    version: 'v2.8.0',
    title: "Rear-Wheel Landing Speed, Plush Suspension, Whoops & Devil's Spine",
    tag: 'Update',
    items: [
      'Fixed rear-wheel landings killing forward speed (33 → 14 mph) by aligning bottom-out pushes and damping strictly to the ground normal and conserving tangential momentum.',
      'Re-tuned default suspension for silky chatter float: supple initial stroke, early progressive ramp (58%+), high-speed compression blow-off, strong Hydraulic Bottom-Out, and critically-damped chassis rebound with fast wheel ground-tracking.',
      'Toned down Rebound Whoops to smooth 22cm rollers across a 34m test track so bikes track the terrain cleanly instead of launching every bump.',
      'Organized the Map menu into color-coded difficulty tiers (Green Beginner, Blue Intermediate, Black Expert / Pro DH) with fresh trail names.',
      "Added new double-black trail: ◆◆ Devil's Spine — steep alpine plunge chute, huge cliff drops, rocky rollers, heavy granite garden, and pro canyon gap."
    ]
  },
  {
    version: 'v2.7.0',
    title: 'Physics Rework: Weight, Wheel Sizes, Slams & Unified Manual',
    tag: 'Update',
    items: [
      'Combined Manual and Lean Back into one unified control (A / Q / Shift / ArrowLeft) with smooth PD ramp-up — fixes the first-run Shift flip launch completely.',
      'Added real gravity pivot torque on single-wheel landings so steep rear-wheel landings slam the front end down briskly (and nose-first landings slam the rear end down).',
      'Added per-bike chassis weight (11.8 kg Trickshot DJ up to 22.8 kg CityOne e-bike), heavier gravity (1140 px/s²), wheel-size-scaled unsprung mass, and matched spring/damper scaling.',
      'Differentiated 26", 27.5", and 29" wheel sizes across both physics and 3D GLB models — Propain Trickshot 2 now runs visibly compact 26" dirt jump wheels.',
      'Upgraded bump rollover and rear axle path so full-suspension rear shocks compress smoothly over square-edge landings and preserve forward speed through rough sections.'
    ]
  },
  {
    version: 'v2.6.0',
    title: 'Chase Cam, Smooth FPV Flips, Barspins, Tailwhips & Moto Whips',
    tag: 'Update',
    items: [
      'Fixed First-Person camera flips with a continuous bike-pitched up vector so 360° backflips and frontflips rotate smoothly with zero gimbal snap.',
      'Fixed Barspins on single-crown bikes so the handlebars, fork, and front wheel all spin 360° together around the exact steerer axis.',
      'Fixed Tailwhips to complete a true monotonic 360° frame + rear-wheel revolution around the headtube while bars, fork, and front wheel stay straight.',
      'Added Moto Whip (H) as a triggerable air trick available on all bikes (including dual-crown DH rigs) with laid-out 3D/2D animation and whoosh SFX.',
      'Renamed "Behind" camera to "Chase", pulled base framing back, and added smooth speed-based zoom-out and FOV widening.',
      'Gated W/S/Q/E tilt/pitch controls in Chase and First-Person views so pitch only engages high in the air (≥ 80px clear of terrain).',
      'Added bottom version readout and corner Patch Notes / Changelog viewer to both main menus.'
    ]
  },
  {
    version: 'v2.5.0',
    title: 'Automatic Dropper Posts & V10 Linkage Polish',
    tag: 'Update',
    items: [
      'Added automatic dropper seatpost actuation on trail/enduro bikes (Tyee, Capra, Meta SX, Co-op DRT 3.3) when standing up over rough terrain.',
      'Refined Santa Cruz V10 8 VPP linkage direction, DHX2 coil spring compression, fork top-out bounds, and rider elbow IK bend direction.'
    ]
  },
  {
    version: 'v2.4.0',
    title: 'Full 3D GLB Bike Fleet, Showroom & Settings',
    tag: 'Update',
    items: [
      'Upgraded 9 bikes to detailed 3D GLB models with closed-loop suspension kinematics, coaxial fork telescoping, and accurate wheel scales.',
      'Added 360° interactive Showroom showcase with turntable, free-fly camera, suspension cycle slider, and crank hide toggle.',
      'Added System Settings modal with VSync/FPS pacing, Graphics Quality presets, 2.5D/2D switcher, audio sliders, and FPS counter.'
    ]
  },
  {
    version: 'v2.0.0',
    title: 'Trail Shredder 2.5D Conversion',
    tag: 'Major',
    items: [
      'Converted Trail Shredder into a real-time 2.5D Three.js PBR world with dynamic shadows, bloom, volumetric clouds, and pine alpine scenery.',
      'Added Close-Up, Downtube Fork Cam, Chase, and First-Person camera angles.'
    ]
  },
  {
    version: 'v1.5.0',
    title: 'Garage, Manual Install Workbench & Slomo',
    tag: 'Release',
    items: [
      'Added Garage bike customization with 30+ swappable forks and rear shocks via Quick Install or interactive Manual Install workbench.',
      'Added Slow Motion mode (F / 1–4 keys) with dynamic zoom and live fork/shock travel telemetry gauges.',
      'Added main menu cover art, hub screen, bike side-preview stats card, and ambient MTB menu soundtrack.'
    ]
  }
];

const tuning = {
  bikeModel: 'v10',
  difficulty: 'blue',
  timeOfDay: 'afternoon',
  springMul: 1.0,
  compMul: 1.0,
  rebMul: 1.0,
  speedUnit: gameSettings.speedUnit || 'mph',
  showRider: gameSettings.showRider !== false,
  rendererMode: gameSettings.rendererMode || '2.5d',
  cameraMode: 'side', // 'side' | 'closeup' | 'fork' | 'chase' | 'fpv'
  showLinkageOverlay: false
};

// Per-bike custom installed forks & shocks (set via Garage Quick / Manual Install)
const bikeCustomizations = {};

const FORK_CATALOG = {
  // --- 80–120mm (Commuter E-Bike / XC / Dirt Jump) ---
  qlife_coil: {
    id: 'qlife_coil', brand: 'Qlife', name: 'CityOne 80mm Coil', short: 'Qlife 80mm',
    crown: 'Single-Crown', travelMm: 80, frontRest: 82, frontTravel: 9.5,
    fSpring: 4850, fComp: 122, fReb: 145, durability: 1.18, lowerLen: 46,
    stanchion: 'chrome', lowerColor: '#16191f', lowerHighlight: '#475569',
    decalStyle: 'qlife_coil', decalLeft: '8', decalRight: '0', decalMain: 'QLIFE', decalColor: '#e5a42c', decalAccent: '#f8fafc',
    fender: false, dialColor: '#181c22', dialHi: '#94a3b8'
  },
  fox32_sc: {
    id: 'fox32_sc', brand: 'Fox', name: '32 Step-Cast Factory', short: 'Fox 32 SC',
    crown: 'Single-Crown', travelMm: 100, frontRest: 84, frontTravel: 13.0,
    fSpring: 3780, fComp: 106, fReb: 148, durability: 1.24, lowerLen: 49,
    stanchion: 'kashima', lowerColor: '#ea580c', lowerHighlight: '#fb923c',
    decalStyle: 'fox_generic', decalLeft: '3', decalRight: '2', decalMain: 'FOX', decalColor: '#090b0f', decalAccent: '#f8fafc',
    fender: false, dialColor: '#2563eb', dialHi: '#38bdf8'
  },
  fox34_sc: {
    id: 'fox34_sc', brand: 'Fox', name: '34 Step-Cast Factory', short: 'Fox 34 SC',
    crown: 'Single-Crown', travelMm: 120, frontRest: 86, frontTravel: 14.8,
    fSpring: 3250, fComp: 96, fReb: 142, durability: 1.27, lowerLen: 49,
    stanchion: 'kashima', lowerColor: '#0e1116', lowerHighlight: '#475569',
    decalStyle: 'fox_generic', decalLeft: '3', decalRight: '4', decalMain: 'FOX', decalColor: '#c9a24b', decalAccent: '#94a3b8',
    fender: false, dialColor: '#2563eb', dialHi: '#38bdf8'
  },
  bomber_dj: {
    id: 'bomber_dj', brand: 'Marzocchi', name: 'Bomber DJ', short: 'Bomber DJ',
    crown: 'Single-Crown', travelMm: 100, frontRest: 80, frontTravel: 14.8,
    fSpring: 3880, fComp: 112, fReb: 152, durability: 1.55, lowerLen: 46,
    stanchion: 'black', lowerColor: '#dc2626', lowerHighlight: '#f87171',
    decalStyle: 'bomber_dj', decalLeft: 'DJ', decalRight: 'DJ', decalMain: 'BOMBER', decalColor: '#f8fafc', decalAccent: '#090b0f',
    fender: false, dialColor: '#eab308', dialHi: '#fde047'
  },
  rs_pike_dj: {
    id: 'rs_pike_dj', brand: 'RockShox', name: 'Pike DJ', short: 'Pike DJ',
    crown: 'Single-Crown', travelMm: 100, frontRest: 80, frontTravel: 14.8,
    fSpring: 3820, fComp: 112, fReb: 150, durability: 1.52, lowerLen: 46,
    stanchion: 'black', lowerColor: '#cbd5e1', lowerHighlight: '#f8fafc',
    decalStyle: 'generic_bold', decalLeft: 'DJ', decalRight: 'DJ', decalMain: 'PIKE', decalColor: '#0f172a', decalAccent: '#ef4444',
    fender: false, dialColor: '#2563eb', dialHi: '#60a5fa'
  },
  rs_sid: {
    id: 'rs_sid', brand: 'RockShox', name: 'SID SL Ultimate', short: 'SID SL',
    crown: 'Single-Crown', travelMm: 100, frontRest: 84, frontTravel: 13.0,
    fSpring: 3820, fComp: 106, fReb: 148, durability: 1.24, lowerLen: 49,
    stanchion: 'black', lowerColor: '#2563eb', lowerHighlight: '#60a5fa',
    decalStyle: 'generic_bold', decalLeft: 'SL', decalRight: 'SL', decalMain: 'SID', decalColor: '#f8fafc', decalAccent: '#93c5fd',
    fender: false, dialColor: '#0f172a', dialHi: '#94a3b8'
  },
  rs_sid_120: {
    id: 'rs_sid_120', brand: 'RockShox', name: 'SID Ultimate 120', short: 'SID 120',
    crown: 'Single-Crown', travelMm: 120, frontRest: 86, frontTravel: 14.8,
    fSpring: 3280, fComp: 96, fReb: 142, durability: 1.28, lowerLen: 49,
    stanchion: 'black', lowerColor: '#1d4ed8', lowerHighlight: '#60a5fa',
    decalStyle: 'generic_bold', decalLeft: '12', decalRight: '0', decalMain: 'SID', decalColor: '#f8fafc', decalAccent: '#cbd5e1',
    fender: false, dialColor: '#2563eb', dialHi: '#93c5fd'
  },
  suntour_xct: {
    id: 'suntour_xct', brand: 'SR Suntour', name: 'XCT Coil', short: 'XCT Coil',
    crown: 'Single-Crown', travelMm: 100, frontRest: 84, frontTravel: 13.0,
    fSpring: 4650, fComp: 125, fReb: 148, durability: 1.22, lowerLen: 49,
    stanchion: 'chrome', lowerColor: '#181c22', lowerHighlight: '#475569',
    decalStyle: 'suntour_xct', decalLeft: 'XC', decalRight: 'T', decalMain: 'XCT', decalColor: '#cbd5e1', decalAccent: '#64748b',
    fender: false, dialColor: '#64748b', dialHi: '#cbd5e1'
  },

  // --- 130–150mm (Trail) ---
  dvo_diamond: {
    id: 'dvo_diamond', brand: 'DVO', name: 'Diamond D1', short: 'Diamond D1',
    crown: 'Single-Crown', travelMm: 150, frontRest: 93, frontTravel: 19.0,
    fSpring: 2760, fComp: 88, fReb: 138, durability: 1.34, lowerLen: 50,
    stanchion: 'black', lowerColor: '#16a34a', lowerHighlight: '#4ade80',
    decalStyle: 'generic_bold', decalLeft: 'D', decalRight: '1', decalMain: 'DVO', decalColor: '#090b0f', decalAccent: '#f8fafc',
    fender: true, dialColor: '#16a34a', dialHi: '#86efac'
  },
  fox34: {
    id: 'fox34', brand: 'Fox', name: '34 Factory', short: 'Fox 34',
    crown: 'Single-Crown', travelMm: 140, frontRest: 90, frontTravel: 17.2,
    fSpring: 2800, fComp: 89, fReb: 140, durability: 1.30, lowerLen: 50,
    stanchion: 'kashima', lowerColor: '#0e1116', lowerHighlight: '#475569',
    decalStyle: 'fox_generic', decalLeft: '3', decalRight: '4', decalMain: 'FOX', decalColor: '#c9a24b', decalAccent: '#94a3b8',
    fender: false, dialColor: '#2563eb', dialHi: '#38bdf8'
  },
  bomber_z2: {
    id: 'bomber_z2', brand: 'Marzocchi', name: 'Bomber Z2', short: 'Bomber Z2',
    crown: 'Single-Crown', travelMm: 130, frontRest: 90, frontTravel: 16.0,
    fSpring: 3120, fComp: 94, fReb: 142, durability: 1.32, lowerLen: 50,
    stanchion: 'black', lowerColor: '#dc2626', lowerHighlight: '#f87171',
    decalStyle: 'generic_bold', decalLeft: 'Z', decalRight: '2', decalMain: 'BOMBER', decalColor: '#f8fafc', decalAccent: '#090b0f',
    fender: false, dialColor: '#181c22', dialHi: '#94a3b8'
  },
  ohlins_rxf36: {
    id: 'ohlins_rxf36', brand: 'Öhlins', name: 'RXF36 m.2', short: 'Öhlins 36',
    crown: 'Single-Crown', travelMm: 150, frontRest: 93, frontTravel: 19.0,
    fSpring: 2760, fComp: 89, fReb: 138, durability: 1.33, lowerLen: 50,
    stanchion: 'black', lowerColor: '#12151a', lowerHighlight: '#475569',
    decalStyle: 'ohlins_38', decalLeft: '3', decalRight: '6', decalMain: 'ÖHLINS', decalColor: '#facc15', decalAccent: '#fef08a',
    fender: false, dialColor: '#eab308', dialHi: '#fef08a'
  },
  rs_35: {
    id: 'rs_35', brand: 'RockShox', name: '35 Gold RL', short: 'RS 35 Gold',
    crown: 'Single-Crown', travelMm: 140, frontRest: 90, frontTravel: 17.2,
    fSpring: 2780, fComp: 89, fReb: 140, durability: 1.35, lowerLen: 50,
    stanchion: 'black', lowerColor: '#14181f', lowerHighlight: '#475569',
    decalStyle: 'rs_35', decalLeft: '3', decalRight: '5', decalMain: 'ROCKSHOX', decalColor: '#e2e8f0', decalAccent: '#94a3b8',
    fender: false, dialColor: '#2563eb', dialHi: '#38bdf8'
  },
  rs_pike: {
    id: 'rs_pike', brand: 'RockShox', name: 'Pike Ultimate', short: 'Pike Ult',
    crown: 'Single-Crown', travelMm: 130, frontRest: 90, frontTravel: 16.0,
    fSpring: 3100, fComp: 94, fReb: 142, durability: 1.34, lowerLen: 50,
    stanchion: 'black', lowerColor: '#cbd5e1', lowerHighlight: '#f8fafc',
    decalStyle: 'generic_bold', decalLeft: '13', decalRight: '0', decalMain: 'PIKE', decalColor: '#0f172a', decalAccent: '#64748b',
    fender: false, dialColor: '#2563eb', dialHi: '#38bdf8'
  },
  rs_pike_select: {
    id: 'rs_pike_select', brand: 'RockShox', name: 'Pike Select 140', short: 'Pike 140',
    crown: 'Single-Crown', travelMm: 140, frontRest: 90, frontTravel: 17.2,
    fSpring: 2820, fComp: 90, fReb: 140, durability: 1.35, lowerLen: 50,
    stanchion: 'black', lowerColor: '#14171d', lowerHighlight: '#475569',
    decalStyle: 'generic_bold', decalLeft: '14', decalRight: '0', decalMain: 'PIKE', decalColor: '#94a3b8', decalAccent: '#475569',
    fender: false, dialColor: '#2563eb', dialHi: '#38bdf8'
  },
  rs_lyrik: {
    id: 'rs_lyrik', brand: 'RockShox', name: 'Lyrik Ultimate', short: 'Lyrik Ult',
    crown: 'Single-Crown', travelMm: 150, frontRest: 93, frontTravel: 19.0,
    fSpring: 2750, fComp: 88, fReb: 138, durability: 1.35, lowerLen: 50,
    stanchion: 'black', lowerColor: '#15803d', lowerHighlight: '#4ade80',
    decalStyle: 'generic_bold', decalLeft: '15', decalRight: '0', decalMain: 'LYRIK', decalColor: '#f8fafc', decalAccent: '#cbd5e1',
    fender: false, dialColor: '#2563eb', dialHi: '#60a5fa'
  },

  // --- 160–180mm (All-Mountain / Enduro) ---
  dvo_onyx_sc: {
    id: 'dvo_onyx_sc', brand: 'DVO', name: 'Onyx SC D1', short: 'Onyx SC',
    crown: 'Single-Crown', travelMm: 180, frontRest: 96, frontTravel: 23.2,
    fSpring: 2320, fComp: 80, fReb: 130, durability: 1.35, lowerLen: 50,
    stanchion: 'black', lowerColor: '#16a34a', lowerHighlight: '#4ade80',
    decalStyle: 'generic_bold', decalLeft: 'S', decalRight: 'C', decalMain: 'ONYX', decalColor: '#090b0f', decalAccent: '#f8fafc',
    fender: true, dialColor: '#16a34a', dialHi: '#86efac'
  },
  fox36: {
    id: 'fox36', brand: 'Fox', name: '36 Factory', short: 'Fox 36',
    crown: 'Single-Crown', travelMm: 160, frontRest: 93, frontTravel: 20.5,
    fSpring: 2540, fComp: 84, fReb: 134, durability: 1.32, lowerLen: 50,
    stanchion: 'kashima', lowerColor: '#0e1116', lowerHighlight: '#475569',
    decalStyle: 'fox_generic', decalLeft: '3', decalRight: '6', decalMain: 'FOX', decalColor: '#c9a24b', decalAccent: '#94a3b8',
    fender: false, dialColor: '#2563eb', dialHi: '#38bdf8'
  },
  fox38_black: {
    id: 'fox38_black', brand: 'Fox', name: '38 Factory (Black)', short: 'Fox 38 Blk',
    crown: 'Single-Crown', travelMm: 170, frontRest: 96, frontTravel: 22.4,
    fSpring: 2420, fComp: 83, fReb: 132, durability: 1.32, lowerLen: 50,
    stanchion: 'kashima', lowerColor: '#0e1116', lowerHighlight: '#475569',
    decalStyle: 'fox38_gold', decalLeft: '3', decalRight: '8', decalMain: 'FOX', decalColor: '#c9a24b', decalAccent: '#94a3b8',
    fender: true, dialColor: '#2563eb', dialHi: '#38bdf8'
  },
  fox38_orange: {
    id: 'fox38_orange', brand: 'Fox', name: '38 Factory (Orange)', short: 'Fox 38 Org',
    crown: 'Single-Crown', travelMm: 170, frontRest: 96, frontTravel: 22.4,
    fSpring: 2420, fComp: 83, fReb: 132, durability: 1.32, lowerLen: 50,
    stanchion: 'kashima', lowerColor: '#ea580c', lowerHighlight: '#fb923c',
    decalStyle: 'fox38_black', decalLeft: '3', decalRight: '8', decalMain: 'FOX', decalColor: '#090b0f', decalAccent: '#f8fafc',
    fender: false, dialColor: '#38bdf8', dialHi: '#bae6fd'
  },
  fox38_180: {
    id: 'fox38_180', brand: 'Fox', name: '38 Factory 180', short: 'Fox 38 180',
    crown: 'Single-Crown', travelMm: 180, frontRest: 96, frontTravel: 23.2,
    fSpring: 2340, fComp: 80, fReb: 130, durability: 1.33, lowerLen: 50,
    stanchion: 'kashima', lowerColor: '#0e1116', lowerHighlight: '#475569',
    decalStyle: 'fox_generic', decalLeft: '3', decalRight: '8', decalMain: 'FOX', decalColor: '#c9a24b', decalAccent: '#94a3b8',
    fender: true, dialColor: '#2563eb', dialHi: '#38bdf8'
  },
  manitou_mezzer: {
    id: 'manitou_mezzer', brand: 'Manitou', name: 'Mezzer Pro', short: 'Mezzer Pro',
    crown: 'Single-Crown', travelMm: 180, frontRest: 96, frontTravel: 23.2,
    fSpring: 2350, fComp: 80, fReb: 130, durability: 1.34, lowerLen: 50,
    stanchion: 'black', lowerColor: '#14181f', lowerHighlight: '#475569',
    decalStyle: 'generic_bold', decalLeft: 'M', decalRight: 'Z', decalMain: 'MEZZER', decalColor: '#ef4444', decalAccent: '#f8fafc',
    fender: false, dialColor: '#dc2626', dialHi: '#f87171'
  },
  bomber_z1: {
    id: 'bomber_z1', brand: 'Marzocchi', name: 'Bomber Z1', short: 'Bomber Z1',
    crown: 'Single-Crown', travelMm: 160, frontRest: 93, frontTravel: 20.5,
    fSpring: 2560, fComp: 84, fReb: 134, durability: 1.35, lowerLen: 50,
    stanchion: 'black', lowerColor: '#dc2626', lowerHighlight: '#f87171',
    decalStyle: 'generic_bold', decalLeft: 'Z', decalRight: '1', decalMain: 'BOMBER', decalColor: '#f8fafc', decalAccent: '#090b0f',
    fender: false, dialColor: '#181c22', dialHi: '#94a3b8'
  },
  ohlins_rxf38: {
    id: 'ohlins_rxf38', brand: 'Öhlins', name: 'RXF38 m.2', short: 'Öhlins 38',
    crown: 'Single-Crown', travelMm: 170, frontRest: 96, frontTravel: 22.4,
    fSpring: 2480, fComp: 85, fReb: 134, durability: 1.34, lowerLen: 50,
    stanchion: 'black', lowerColor: '#12151a', lowerHighlight: '#475569',
    decalStyle: 'ohlins_38', decalLeft: '3', decalRight: '8', decalMain: 'ÖHLINS', decalColor: '#facc15', decalAccent: '#fef08a',
    fender: false, dialColor: '#eab308', dialHi: '#fef08a'
  },
  rs_zeb: {
    id: 'rs_zeb', brand: 'RockShox', name: 'ZEB Ultimate', short: 'ZEB Ult',
    crown: 'Single-Crown', travelMm: 170, frontRest: 96, frontTravel: 23.0,
    fSpring: 2420, fComp: 85, fReb: 134, durability: 1.36, lowerLen: 50,
    stanchion: 'black', lowerColor: '#dc2626', lowerHighlight: '#f87171',
    decalStyle: 'rs_zeb', decalLeft: '17', decalRight: '0', decalMain: 'ZEB', decalColor: '#f8fafc', decalAccent: '#cbd5e1',
    fender: false, dialColor: '#2563eb', dialHi: '#38bdf8'
  },
  rs_zeb_black: {
    id: 'rs_zeb_black', brand: 'RockShox', name: 'ZEB Ultimate 170 (Black)', short: 'ZEB Blk',
    crown: 'Single-Crown', travelMm: 170, frontRest: 96, frontTravel: 22.4,
    fSpring: 2420, fComp: 84, fReb: 134, durability: 1.37, lowerLen: 50,
    stanchion: 'black', lowerColor: '#12161d', lowerHighlight: '#475569',
    decalStyle: 'rs_zeb', decalLeft: '17', decalRight: '0', decalMain: 'ZEB', decalColor: '#cbd5e1', decalAccent: '#64748b',
    fender: false, dialColor: '#2563eb', dialHi: '#60a5fa'
  },
  rs_zeb_180: {
    id: 'rs_zeb_180', brand: 'RockShox', name: 'ZEB Ultimate 180', short: 'ZEB 180',
    crown: 'Single-Crown', travelMm: 180, frontRest: 96, frontTravel: 23.2,
    fSpring: 2350, fComp: 81, fReb: 130, durability: 1.36, lowerLen: 50,
    stanchion: 'black', lowerColor: '#12161d', lowerHighlight: '#475569',
    decalStyle: 'rs_zeb', decalLeft: '18', decalRight: '0', decalMain: 'ZEB', decalColor: '#f8fafc', decalAccent: '#94a3b8',
    fender: false, dialColor: '#2563eb', dialHi: '#60a5fa'
  },
  suntour_durolux: {
    id: 'suntour_durolux', brand: 'SR Suntour', name: 'Durolux38 EQ', short: 'Durolux 38',
    crown: 'Single-Crown', travelMm: 180, frontRest: 96, frontTravel: 23.2,
    fSpring: 2360, fComp: 81, fReb: 130, durability: 1.35, lowerLen: 50,
    stanchion: 'black', lowerColor: '#14181f', lowerHighlight: '#475569',
    decalStyle: 'generic_bold', decalLeft: '3', decalRight: '8', decalMain: 'DUROLUX', decalColor: '#e2e8f0', decalAccent: '#38bdf8',
    fender: true, dialColor: '#38bdf8', dialHi: '#bae6fd'
  },

  // --- 200mm–400mm (Downhill / Freeride) ---
  dvo_onyx_dc: {
    id: 'dvo_onyx_dc', brand: 'DVO', name: 'Onyx DC D1', short: 'Onyx DC',
    crown: 'Dual-Crown', travelMm: 200, frontRest: 108, frontTravel: 23.0,
    fSpring: 2180, fComp: 78, fReb: 128, durability: 1.36, lowerLen: 54,
    stanchion: 'black', lowerColor: '#16a34a', lowerHighlight: '#4ade80',
    decalStyle: 'generic_bold', decalLeft: 'D', decalRight: 'C', decalMain: 'ONYX', decalColor: '#090b0f', decalAccent: '#f8fafc',
    fender: true, dialColor: '#16a34a', dialHi: '#86efac'
  },
  fox40: {
    id: 'fox40', brand: 'Fox', name: '40 Factory', short: 'Fox 40',
    crown: 'Dual-Crown', travelMm: 200, frontRest: 108, frontTravel: 23.0,
    fSpring: 2160, fComp: 78, fReb: 128, durability: 1.35, lowerLen: 54,
    stanchion: 'kashima', lowerColor: '#111827', lowerHighlight: '#475569',
    decalStyle: 'fox40_gold', decalLeft: '4', decalRight: '0', decalMain: 'FOX', decalColor: '#c9a24b', decalAccent: '#94a3b8',
    fender: true, dialColor: '#2563eb', dialHi: '#38bdf8'
  },
  fox40_orange: {
    id: 'fox40_orange', brand: 'Fox', name: '40 Factory (Orange)', short: 'Fox 40 Org',
    crown: 'Dual-Crown', travelMm: 200, frontRest: 108, frontTravel: 23.0,
    fSpring: 2160, fComp: 78, fReb: 128, durability: 1.35, lowerLen: 54,
    stanchion: 'kashima', lowerColor: '#ea580c', lowerHighlight: '#fb923c',
    decalStyle: 'fox40_gold', decalLeft: '4', decalRight: '0', decalMain: 'FOX', decalColor: '#090b0f', decalAccent: '#f8fafc',
    fender: false, dialColor: '#2563eb', dialHi: '#38bdf8'
  },
  fox40_silver_pink: {
    id: 'fox40_silver_pink', brand: 'Fox', name: '40 Factory (Silver/Pink)', short: 'Fox 40 Pink',
    crown: 'Dual-Crown', travelMm: 200, frontRest: 108, frontTravel: 23.0,
    fSpring: 2120, fComp: 84, fReb: 136, durability: 1.36, lowerLen: 54,
    stanchion: 'kashima', lowerColor: '#cbd5e1', lowerHighlight: '#f8fafc',
    decalStyle: 'fox40_gold', decalLeft: '4', decalRight: '0', decalMain: 'FOX', decalColor: '#ec4899', decalAccent: '#090b0f',
    fender: false, dialColor: '#2563eb', dialHi: '#38bdf8'
  },
  manitou_dorado: {
    id: 'manitou_dorado', brand: 'Manitou', name: 'Dorado Pro', short: 'Dorado Pro',
    crown: 'Dual-Crown', travelMm: 200, frontRest: 108, frontTravel: 23.0,
    fSpring: 2190, fComp: 78, fReb: 128, durability: 1.37, lowerLen: 54,
    stanchion: 'chrome', lowerColor: '#111419', lowerHighlight: '#475569',
    decalStyle: 'generic_bold', decalLeft: 'D', decalRight: 'O', decalMain: 'DORADO', decalColor: '#ef4444', decalAccent: '#f8fafc',
    fender: false, dialColor: '#dc2626', dialHi: '#f87171'
  },
  bomber_58: {
    id: 'bomber_58', brand: 'Marzocchi', name: 'Bomber 58', short: 'Bomber 58',
    crown: 'Dual-Crown', travelMm: 200, frontRest: 108, frontTravel: 23.0,
    fSpring: 2210, fComp: 78, fReb: 128, durability: 1.38, lowerLen: 54,
    stanchion: 'black', lowerColor: '#dc2626', lowerHighlight: '#f87171',
    decalStyle: 'generic_bold', decalLeft: '5', decalRight: '8', decalMain: 'BOMBER', decalColor: '#f8fafc', decalAccent: '#090b0f',
    fender: false, dialColor: '#181c22', dialHi: '#94a3b8'
  },
  monster_400: {
    id: 'monster_400', brand: 'Monster', name: 'Monster 400mm', short: 'Monster 400',
    crown: 'Dual-Crown', travelMm: 400, frontRest: 132, frontTravel: 42.0,
    fSpring: 1400, fComp: 82, fReb: 118, durability: 1.45, lowerLen: 53,
    stanchion: 'kashima', lowerColor: '#11161f', lowerHighlight: '#475569',
    decalStyle: 'monster_400', decalLeft: '40', decalRight: '0', decalMain: 'MONSTER 400', decalColor: '#a3e635', decalAccent: '#ecfccb',
    fender: true, isMonsterFork: true, dialColor: '#65a30d', dialHi: '#a3e635'
  },
  ohlins_dh38: {
    id: 'ohlins_dh38', brand: 'Öhlins', name: 'DH38 m.1', short: 'Öhlins DH38',
    crown: 'Dual-Crown', travelMm: 200, frontRest: 108, frontTravel: 23.0,
    fSpring: 2220, fComp: 78, fReb: 128, durability: 1.36, lowerLen: 54,
    stanchion: 'black', lowerColor: '#12151a', lowerHighlight: '#475569',
    decalStyle: 'ohlins_38', decalLeft: '3', decalRight: '8', decalMain: 'ÖHLINS', decalColor: '#facc15', decalAccent: '#fef08a',
    fender: false, dialColor: '#eab308', dialHi: '#fef08a'
  },
  rs_boxxer: {
    id: 'rs_boxxer', brand: 'RockShox', name: 'BoXXer Ultimate', short: 'BoXXer Ult',
    crown: 'Dual-Crown', travelMm: 200, frontRest: 108, frontTravel: 23.0,
    fSpring: 2200, fComp: 78, fReb: 128, durability: 1.35, lowerLen: 54,
    stanchion: 'black', lowerColor: '#dc2626', lowerHighlight: '#f87171',
    decalStyle: 'rs_boxxer', decalLeft: '20', decalRight: '0', decalMain: 'BOXXER', decalColor: '#f8fafc', decalAccent: '#cbd5e1',
    fender: false, dialColor: '#2563eb', dialHi: '#38bdf8'
  }
};

const SHOCK_CATALOG = {
  // --- 100–120mm (XC / Short-Travel) ---
  fox_float_sl: {
    id: 'fox_float_sl', brand: 'Fox', name: 'Float SL Factory (100mm)', short: 'Float SL 100',
    label: 'FLOAT SL 100', travelMm: 100, style: 'air_kashima', piggyback: false,
    springColor: '#d4a024', bodyColor: '#111419',
    rSpringMul: 1.06, rCompMul: 1.04, rRebMul: 1.02
  },
  rs_sidluxe: {
    id: 'rs_sidluxe', brand: 'RockShox', name: 'SIDLuxe Ultimate (110mm)', short: 'SIDLuxe 110',
    label: 'SIDLUXE 110', travelMm: 110, style: 'air_black', piggyback: false,
    springColor: '#2563eb', bodyColor: '#111419',
    rSpringMul: 1.05, rCompMul: 1.04, rRebMul: 1.02
  },
  fox_float_dps: {
    id: 'fox_float_dps', brand: 'Fox', name: 'Float DPS Factory (120mm)', short: 'Float DPS 120',
    label: 'FLOAT DPS 120', travelMm: 120, style: 'air_kashima', piggyback: false,
    springColor: '#d4a024', bodyColor: '#111419',
    rSpringMul: 1.03, rCompMul: 1.02, rRebMul: 1.01
  },

  // --- 130–150mm (Trail) ---
  rs_deluxe: {
    id: 'rs_deluxe', brand: 'RockShox', name: 'Deluxe Select+ Air (130mm)', short: 'Deluxe 130',
    label: 'DELUXE 130', travelMm: 130, style: 'air_black', piggyback: false,
    springColor: '#18181b', bodyColor: '#111419',
    rSpringMul: 1.04, rCompMul: 0.98, rRebMul: 1.0
  },
  fox_float_x: {
    id: 'fox_float_x', brand: 'Fox', name: 'Float X Factory (140mm)', short: 'Float X 140',
    label: 'FLOAT X 140', travelMm: 140, style: 'air_kashima', piggyback: true,
    springColor: '#d4a024', bodyColor: '#111419',
    rSpringMul: 1.01, rCompMul: 1.02, rRebMul: 1.01
  },
  dvo_topaz: {
    id: 'dvo_topaz', brand: 'DVO', name: 'Topaz T3 Air (150mm)', short: 'Topaz 150',
    label: 'TOPAZ 150', travelMm: 150, style: 'air_black', piggyback: true,
    springColor: '#16a34a', bodyColor: '#111419',
    rSpringMul: 1.00, rCompMul: 1.03, rRebMul: 1.02
  },
  marz_bomber_air: {
    id: 'marz_bomber_air', brand: 'Marzocchi', name: 'Bomber Air (150mm)', short: 'Bomber Air 150',
    label: 'BOMBER 150', travelMm: 150, style: 'air_black', piggyback: true,
    springColor: '#dc2626', bodyColor: '#111419',
    rSpringMul: 1.00, rCompMul: 1.01, rRebMul: 1.00
  },

  // --- 160–180mm (All-Mountain / Enduro) ---
  rs_superdeluxe_160: {
    id: 'rs_superdeluxe_160', brand: 'RockShox', name: 'Super Deluxe Ult (160mm)', short: 'Super Dlx 160',
    label: 'SUPER DLX 160', travelMm: 160, style: 'air_black', piggyback: true,
    springColor: '#18181b', bodyColor: '#111419',
    rSpringMul: 1.01, rCompMul: 1.04, rRebMul: 1.02
  },
  fox_floatx2_165: {
    id: 'fox_floatx2_165', brand: 'Fox', name: 'Float X2 Factory (165mm)', short: 'Float X2 165',
    label: 'FLOAT X2 165', travelMm: 165, style: 'air_kashima', piggyback: true,
    springColor: '#d4a024', bodyColor: '#111419',
    rSpringMul: 1.00, rCompMul: 1.02, rRebMul: 1.01
  },
  rs_superdeluxe: {
    id: 'rs_superdeluxe', brand: 'RockShox', name: 'Super Deluxe Ult (170mm)', short: 'Super Dlx 170',
    label: 'SUPER DLX 170', travelMm: 170, style: 'air_black', piggyback: true,
    springColor: '#18181b', bodyColor: '#111419',
    rSpringMul: 1.0, rCompMul: 1.04, rRebMul: 1.02
  },
  fox_dhx2_170: {
    id: 'fox_dhx2_170', brand: 'Fox', name: 'DHX2 Factory Coil (170mm)', short: 'DHX2 170',
    label: 'DHX2 170', travelMm: 170, style: 'coil', piggyback: true,
    springColor: '#ea580c', bodyColor: '#111419',
    rSpringMul: 0.97, rCompMul: 1.02, rRebMul: 1.01
  },
  ohlins_ttx_170: {
    id: 'ohlins_ttx_170', brand: 'Öhlins', name: 'TTX22M.2 Enduro (170mm)', short: 'TTX22 170',
    label: 'TTX22 170', travelMm: 170, style: 'coil', piggyback: true,
    springColor: '#facc15', bodyColor: '#111419',
    rSpringMul: 1.02, rCompMul: 1.05, rRebMul: 1.02
  },
  rs_vivid_180: {
    id: 'rs_vivid_180', brand: 'RockShox', name: 'Vivid Coil Ult (180mm)', short: 'Vivid 180',
    label: 'VIVID 180', travelMm: 180, style: 'coil', piggyback: true,
    springColor: '#ef4444', bodyColor: '#111419',
    rSpringMul: 0.98, rCompMul: 1.04, rRebMul: 1.01
  },

  // --- 200–215mm (Downhill) ---
  fox_dhx2: {
    id: 'fox_dhx2', brand: 'Fox', name: 'DHX2 Factory DH (200mm)', short: 'DHX2 200',
    label: 'DHX2 200', travelMm: 200, style: 'coil', piggyback: true,
    springColor: '#ea580c', bodyColor: '#111419',
    rSpringMul: 0.96, rCompMul: 1.0, rRebMul: 1.0
  },
  fox_floatx2: {
    id: 'fox_floatx2', brand: 'Fox', name: 'Float X2 Factory DH (200mm)', short: 'Float X2 200',
    label: 'FLOAT X2 200', travelMm: 200, style: 'air_kashima', piggyback: true,
    springColor: '#d4a024', bodyColor: '#111419',
    rSpringMul: 1.0, rCompMul: 1.02, rRebMul: 1.0
  },
  ohlins_ttx: {
    id: 'ohlins_ttx', brand: 'Öhlins', name: 'TTX22M.2 DH Coil (200mm)', short: 'TTX22 200',
    label: 'TTX22 200', travelMm: 200, style: 'coil', piggyback: true,
    springColor: '#facc15', bodyColor: '#111419',
    rSpringMul: 1.02, rCompMul: 1.06, rRebMul: 1.02
  },
  rs_vivid: {
    id: 'rs_vivid', brand: 'RockShox', name: 'Vivid Coil DH (210mm)', short: 'Vivid 210',
    label: 'VIVID 210', travelMm: 210, style: 'coil', piggyback: true,
    springColor: '#ef4444', bodyColor: '#111419',
    rSpringMul: 0.98, rCompMul: 1.04, rRebMul: 1.0
  },

  // --- 250–380mm (Mega Freeride) ---
  bomber_cr_250: {
    id: 'bomber_cr_250', brand: 'Marzocchi', name: 'Bomber CR Freeride (250mm)', short: 'Bomber CR 250',
    label: 'BOMBER 250', travelMm: 250, style: 'coil', piggyback: true,
    springColor: '#dc2626', bodyColor: '#111419',
    rSpringMul: 0.92, rCompMul: 1.08, rRebMul: 1.04
  },
  monster_380: {
    id: 'monster_380', brand: 'Monster', name: '380mm Freeride Coil', short: 'Monster 380',
    label: '380MM COIL', travelMm: 380, style: 'coil', piggyback: true,
    springColor: '#a3e635', bodyColor: '#11161f',
    rSpringMul: 0.85, rCompMul: 1.15, rRebMul: 1.05
  }
};

function getSortedCatalogKeys(cat) {
  const norm = (s) => String(s || '').toLowerCase().replace(/ö/g, 'o').replace(/[^a-z0-9]/g, '');
  return Object.keys(cat).sort((a, b) => {
    const ba = norm(cat[a].brand);
    const bb = norm(cat[b].brand);
    if (ba !== bb) return ba.localeCompare(bb);
    return norm(cat[a].name).localeCompare(norm(cat[b].name));
  });
}

function getBikeForkSpec(modelKey) {
  const custom = bikeCustomizations[modelKey];
  if (custom && custom.fork && FORK_CATALOG[custom.fork]) return FORK_CATALOG[custom.fork];
  const spec = BIKE_SPECS[modelKey];
  if (spec && spec.defaultFork && FORK_CATALOG[spec.defaultFork]) return FORK_CATALOG[spec.defaultFork];
  return FORK_CATALOG.fox40;
}

function getBikeShockSpec(modelKey) {
  const spec = BIKE_SPECS[modelKey];
  if (!spec || spec.suspension === 'Hardtail') return null;
  const custom = bikeCustomizations[modelKey];
  if (custom && custom.shock && SHOCK_CATALOG[custom.shock]) return SHOCK_CATALOG[custom.shock];
  if (spec.defaultShock && SHOCK_CATALOG[spec.defaultShock]) return SHOCK_CATALOG[spec.defaultShock];
  return SHOCK_CATALOG.fox_dhx2;
}

const BIKE_SPECS = {
  habit3: {
    brand: 'Cannondale',
    name: 'Habit 3 (2025)',
    shortName: 'Habit 3',
    type: 'Trail',
    suspension: 'Full-Sus',
    crown: 'Single-Crown',
    defaultFork: 'rs_pike_select',
    defaultShock: 'rs_deluxe',
    sub: 'Trail • 140/130 Horst 3D',
    badge: 'HABIT 3 • 140/130',
    frontLabel: 'PIKE 140',
    rearLabel: 'DELUXE AIR',
    inertia: 38500,
    airPitchMul: 1.28,
    hopMul: 1.24,
    pedalMul: 1.15,
    manualMul: 1.34,
    chainringT: 30,
    cassette: [50, 42, 36, 32, 28, 24, 21, 18, 16, 14, 12, 11],
    startGear: 4,
    travelText: '140mm / 130mm',
    wheelSize: '29"',
    gearsText: '12-Speed NX Eagle',
    brakesText: '180mm 4-Piston Hydraulic',
    dropperText: 'TranzX Internal Dropper',
    description: 'Full 3D 2025 Cannondale Habit 3 brushed raw-silver alloy 29er trail bike featuring a 140mm black RockShox Pike fork, working 4-bar Horst-link Deluxe Select+ air shock, dropper post, SRAM NX 12-speed drivetrain, and Maxxis Dissector/Rekon tires.',
    stats: { suspension: 74, agility: 86, pop: 84, speed: 85, durability: 86 }
  },
  sender: {
    brand: 'Canyon',
    name: 'Sender CFR',
    shortName: 'Sender',
    type: 'DH',
    suspension: 'Full-Sus',
    crown: 'Dual-Crown',
    defaultFork: 'fox40',
    defaultShock: 'fox_dhx2',
    sub: 'DH • 200mm High-Pivot Coil 3D',
    badge: 'SENDER • 200mm DH',
    frontLabel: 'FOX 40',
    rearLabel: 'DHX2 COIL',
    inertia: 55000,
    airPitchMul: 0.96,
    hopMul: 0.99,
    pedalMul: 1.05,
    manualMul: 0.96,
    chainringT: 36,
    cassette: [25, 21, 19, 17, 15, 13, 11],
    startGear: 1,
    travelText: '200mm / 200mm',
    wheelSize: '29" / 27.5" Mullet',
    gearsText: '7-Speed X01 DH',
    brakesText: '220mm / 203mm 4-Piston DH',
    dropperText: 'Fixed Carbon DH Post',
    description: 'Full 3D pearl-white & carbon-black Canyon Sender CFR downhill race machine featuring a high-pivot chain idler, black-spring Fox DHX2 coil shock, rear tire mudguard, DT Swiss EX 1500 mullet wheels, and Fox 40 Factory Kashima dual-crown fork.',
    stats: { suspension: 95, agility: 66, pop: 65, speed: 96, durability: 93 }
  },
  torque: {
    brand: 'Canyon',
    name: 'Torque CF 7',
    shortName: 'Torque CF 7',
    type: 'Enduro',
    suspension: 'Full-Sus',
    crown: 'Single-Crown',
    defaultFork: 'rs_zeb_black',
    defaultShock: 'rs_superdeluxe',
    sub: 'Enduro • 170mm Vivid Air 3D',
    badge: 'TORQUE • 170mm',
    frontLabel: 'ZEB 170',
    rearLabel: 'VIVID AIR',
    inertia: 41500,
    airPitchMul: 1.21,
    hopMul: 1.21,
    pedalMul: 1.11,
    manualMul: 1.33,
    chainringT: 32,
    cassette: [51, 45, 39, 33, 28, 24, 21, 18, 16, 14, 12, 10],
    startGear: 4,
    travelText: '170mm / 170mm',
    wheelSize: '29" / 27.5" Mullet',
    gearsText: '12-Speed SLX',
    brakesText: '203mm 4-Piston Enduro',
    dropperText: 'Iridium Internal Dropper',
    description: 'Full 3D metallic ocean-blue to emerald-teal Canyon Torque CF 7 freeride/enduro carbon mullet rocking a 170mm black RockShox ZEB fork, working 4-bar RockShox Vivid Air shock, internal dropper post, and SUNringlé Maxxis wheels.',
    stats: { suspension: 85, agility: 83, pop: 83, speed: 88, durability: 90 }
  },
  commencal: {
    brand: 'Commencal',
    name: 'Supreme DH V5',
    shortName: 'Supreme DH',
    type: 'DH',
    suspension: 'Full-Sus',
    crown: 'Dual-Crown',
    defaultFork: 'fox40',
    defaultShock: 'fox_floatx2',
    sub: 'DH • 200mm High-Pivot 3D',
    badge: 'SUPREME DH • 200mm',
    frontLabel: 'FOX 40',
    rearLabel: 'FLOAT X2',
    inertia: 56000,
    airPitchMul: 0.94,
    hopMul: 0.98,
    pedalMul: 1.04,
    manualMul: 0.95,
    chainringT: 36,
    cassette: [25, 21, 19, 17, 15, 13, 11],
    startGear: 1,
    travelText: '200mm / 200mm',
    wheelSize: '29" / 27.5" Mullet',
    gearsText: '7-Speed DH',
    brakesText: '220mm / 203mm 4-Piston DH',
    dropperText: 'Fixed Alloy DH Post',
    description: 'Full 3D Commencal Supreme DH V5 World Cup race sled built around a 6-bar High Virtual Pivot linkage, high-pivot chain idler, Fox 40 Kashima fork with bolt-on mudguard, and inverted Float X2 Kashima air shock.',
    stats: { suspension: 94, agility: 64, pop: 62, speed: 95, durability: 92 }
  },
  commencal_legacy: {
    brand: 'Commencal',
    name: 'Supreme DH V5.2 (Legacy)',
    shortName: 'V5.2 Legacy',
    legacy: true,
    type: 'DH',
    suspension: 'Full-Sus',
    crown: 'Dual-Crown',
    defaultFork: 'fox40',
    defaultShock: 'fox_floatx2',
    sub: 'Legacy DH • 200mm High-Pivot',
    badge: 'V5.2 LEGACY • 200mm',
    frontLabel: 'FOX 40',
    rearLabel: 'FLOAT X2',
    inertia: 56000,
    airPitchMul: 0.94,
    hopMul: 0.98,
    pedalMul: 1.04,
    manualMul: 0.95,
    chainringT: 36,
    cassette: [25, 21, 19, 17, 15, 13, 11],
    startGear: 1,
    travelText: '200mm / 200mm',
    wheelSize: '29" / 27.5" Mullet',
    gearsText: '7-Speed DH',
    brakesText: '220mm / 203mm 4-Piston DH',
    dropperText: 'Fixed Carbon DH Post',
    description: 'Original procedural Commencal Supreme DH V5.2 preserved in Legacy Bikes — classic 6-bar High Virtual Pivot linkage with a rearward axle path that erases square-edge rock gardens at full speed.',
    stats: { suspension: 94, agility: 64, pop: 62, speed: 95, durability: 92 }
  },
  metasx: {
    brand: 'Commencal',
    name: 'META SX V5',
    shortName: 'META SX',
    type: 'Enduro',
    suspension: 'Full-Sus',
    crown: 'Single-Crown',
    defaultFork: 'fox38_black',
    defaultShock: 'fox_floatx2_165',
    sub: 'Enduro • 170/165 VCS 3D',
    badge: 'META SX • 170/165',
    frontLabel: 'FOX 38',
    rearLabel: 'FLOAT X2',
    inertia: 43000,
    airPitchMul: 1.16,
    hopMul: 1.16,
    pedalMul: 1.09,
    manualMul: 1.28,
    chainringT: 32,
    cassette: [52, 42, 36, 32, 28, 24, 21, 18, 16, 14, 12, 10],
    startGear: 4,
    travelText: '170mm / 165mm',
    wheelSize: '29" / 27.5" Mullet',
    gearsText: '12-Speed GX',
    brakesText: '203mm 4-Piston Enduro',
    dropperText: 'KS Lev Dropper',
    description: 'Full 3D gloss piano-black Commencal META SX V5 mullet enduro rig featuring a Kashima Fox 38 fork with bolt-on mudguard, closed-loop VCS 165mm linkage, under-top-tube Float X2 Kashima air shock, and DT Swiss EX 1700 wheels.',
    stats: { suspension: 84, agility: 80, pop: 78, speed: 89, durability: 90 }
  },
  metasx_legacy: {
    brand: 'Commencal',
    name: 'META SX V5 (Legacy)',
    shortName: 'META SX Legacy',
    legacy: true,
    type: 'Enduro',
    suspension: 'Full-Sus',
    crown: 'Single-Crown',
    defaultFork: 'fox38_black',
    defaultShock: 'fox_floatx2_165',
    sub: 'Legacy Enduro • 170/165 VCS',
    badge: 'META SX LEGACY • 170',
    frontLabel: 'FOX 38',
    rearLabel: 'FLOAT X2',
    inertia: 43000,
    airPitchMul: 1.16,
    hopMul: 1.16,
    pedalMul: 1.09,
    manualMul: 1.28,
    chainringT: 32,
    cassette: [52, 42, 36, 32, 28, 24, 21, 18, 16, 14, 12, 10],
    startGear: 4,
    travelText: '170mm / 165mm',
    wheelSize: '29" / 27.5" Mullet',
    gearsText: '12-Speed GX',
    brakesText: '203mm 4-Piston Enduro',
    dropperText: 'KS Lev Dropper',
    description: 'Original procedural Commencal META SX V5 preserved in Legacy Bikes — stealth gloss-black alloy enduro rig with Kashima Fox 38 fork and VCS Float X2 rear suspension.',
    stats: { suspension: 84, agility: 80, pop: 78, speed: 89, durability: 90 }
  },
  coop: {
    brand: 'Co-op',
    name: 'DRT 1.1 (2024)',
    shortName: 'DRT 1.1',
    type: 'XC Hardtail',
    suspension: 'Hardtail',
    crown: 'Single-Crown',
    defaultFork: 'suntour_xct',
    defaultShock: null,
    sub: 'XC Hardtail • 100mm Coil 3D',
    badge: 'DRT 1.1 • 100mm',
    frontLabel: 'XCT COIL',
    rearLabel: 'HARDTAIL',
    inertia: 35000,
    airPitchMul: 1.34,
    hopMul: 1.24,
    pedalMul: 1.16,
    manualMul: 1.38,
    chainringT: 32,
    cassette: [34, 28, 24, 20, 17, 14, 12],
    startGear: 2,
    travelText: '100mm / Hardtail',
    wheelSize: '27.5"',
    gearsText: '3×7 Tourney',
    brakesText: '160mm Hydraulic Disc',
    dropperText: 'Alloy Rigid Post',
    description: 'Full 3D slate blue-grey Co-op Cycles DRT 1.1 aluminum hardtail featuring crimson accent bands, swooped low-standover top tube, 100mm chrome-stanchion SR Suntour XCT coil fork, 3×7 Shimano Tourney triple drivetrain, and 27.5" Kenda tires.',
    stats: { suspension: 36, agility: 86, pop: 80, speed: 78, durability: 76 }
  },
  coop_legacy: {
    brand: 'Co-op',
    name: 'DRT 1.1 (Legacy)',
    shortName: 'DRT 1.1 Legacy',
    legacy: true,
    type: 'XC Hardtail',
    suspension: 'Hardtail',
    crown: 'Single-Crown',
    defaultFork: 'suntour_xct',
    defaultShock: null,
    sub: 'Legacy XC Hardtail • 100mm',
    badge: 'DRT 1.1 LEGACY • 100',
    frontLabel: 'XCT COIL',
    rearLabel: 'HARDTAIL',
    inertia: 35000,
    airPitchMul: 1.34,
    hopMul: 1.24,
    pedalMul: 1.16,
    manualMul: 1.38,
    chainringT: 32,
    cassette: [34, 28, 24, 20, 17, 14, 12],
    startGear: 2,
    travelText: '100mm / Hardtail',
    wheelSize: '27.5"',
    gearsText: '3×7 Tourney',
    brakesText: '160mm Hydraulic Disc',
    dropperText: 'Alloy Rigid Post',
    description: 'Original procedural Co-op Cycles DRT 1.1 preserved in Legacy Bikes — nimble aluminum hardtail with a stiff 100mm SR Suntour XCT coil fork and 3×7 Shimano Tourney drivetrain.',
    stats: { suspension: 36, agility: 86, pop: 80, speed: 78, durability: 76 }
  },
  coop33: {
    brand: 'Co-op',
    name: 'DRT 3.3 (2024)',
    shortName: 'DRT 3.3',
    type: 'Trail',
    suspension: 'Full-Sus',
    crown: 'Single-Crown',
    defaultFork: 'rs_35',
    defaultShock: 'rs_deluxe',
    sub: 'Trail • 140/130 Horst 3D',
    badge: 'DRT 3.3 • 140/130',
    frontLabel: 'ROCKSHOX 35',
    rearLabel: 'DELUXE AIR',
    inertia: 39000,
    airPitchMul: 1.26,
    hopMul: 1.22,
    pedalMul: 1.14,
    manualMul: 1.30,
    chainringT: 32,
    cassette: [51, 45, 39, 33, 28, 24, 21, 18, 16, 14, 12, 10],
    startGear: 4,
    travelText: '140mm / 130mm',
    wheelSize: '29"',
    gearsText: '12-Speed SLX',
    brakesText: '180mm 4-Piston Hydraulic',
    dropperText: 'Internal Dropper Post',
    description: 'Full 3D Co-op Cycles DRT 3.3 trail 29er in matte terracotta clay with a 140mm RockShox 35 Gold RL fork, Horst-link Deluxe Select+ air shock, dropper post, and Shimano SLX 12-speed 10–51T drivetrain.',
    stats: { suspension: 72, agility: 84, pop: 82, speed: 84, durability: 85 }
  },
  coop33_legacy: {
    brand: 'Co-op',
    name: 'DRT 3.3 (Legacy)',
    shortName: 'DRT 3.3 Legacy',
    legacy: true,
    type: 'Trail',
    suspension: 'Full-Sus',
    crown: 'Single-Crown',
    defaultFork: 'rs_35',
    defaultShock: 'rs_deluxe',
    sub: 'Legacy Trail • 140/130 Horst',
    badge: 'DRT 3.3 LEGACY • 140',
    frontLabel: 'ROCKSHOX 35',
    rearLabel: 'DELUXE AIR',
    inertia: 39000,
    airPitchMul: 1.26,
    hopMul: 1.22,
    pedalMul: 1.14,
    manualMul: 1.30,
    chainringT: 32,
    cassette: [51, 45, 39, 33, 28, 24, 21, 18, 16, 14, 12, 10],
    startGear: 4,
    travelText: '140mm / 130mm',
    wheelSize: '29"',
    gearsText: '12-Speed SLX',
    brakesText: '180mm 4-Piston Hydraulic',
    dropperText: 'Internal Dropper Post',
    description: 'Original procedural Co-op Cycles DRT 3.3 preserved in Legacy Bikes — playful 29er trail rig with low-standover geometry, RockShox 35 fork, and Horst-link Deluxe Select+ rear shock.',
    stats: { suspension: 72, agility: 84, pop: 82, speed: 84, durability: 85 }
  },
  monster: {
    brand: 'Monster',
    name: 'Monster 400',
    shortName: 'Monster',
    type: 'Freeride',
    suspension: 'Full-Sus',
    crown: 'Dual-Crown',
    defaultFork: 'monster_400',
    defaultShock: 'monster_380',
    sub: 'Freeride • 400/380 Horst 3D',
    badge: 'MONSTER • 400mm',
    frontLabel: '400MM FORK',
    rearLabel: '380MM COIL',
    inertia: 64000,
    airPitchMul: 0.80,
    hopMul: 0.92,
    pedalMul: 1.08,
    manualMul: 0.78,
    chainringT: 38,
    cassette: [28, 24, 20, 17, 15, 13, 11],
    startGear: 1,
    travelText: '400mm / 380mm',
    wheelSize: '29" / 27.5" Freeride',
    gearsText: '7-Speed Heavy DH',
    brakesText: '220mm Oversized 4-Piston',
    dropperText: 'Heavy-Duty DH Post',
    description: 'Refreshed full 3D stealth-carbon & crimson Monster 400 mega-freeride huck machine with a massive 400mm Kashima dual-crown fork, working 4-bar Horst-link 380mm acid-lime coil shock, 220mm floating rotors, and knobby Monster DH tires.',
    stats: { suspension: 100, agility: 48, pop: 54, speed: 92, durability: 96 }
  },
  monster_legacy: {
    brand: 'Monster',
    name: 'Monster 400 (Legacy)',
    shortName: 'Monster Legacy',
    legacy: true,
    type: 'Freeride',
    suspension: 'Full-Sus',
    crown: 'Dual-Crown',
    defaultFork: 'monster_400',
    defaultShock: 'monster_380',
    sub: 'Legacy Freeride • 400/380 Horst',
    badge: 'MONSTER LEGACY • 400',
    frontLabel: '400MM FORK',
    rearLabel: '380MM COIL',
    inertia: 64000,
    airPitchMul: 0.80,
    hopMul: 0.92,
    pedalMul: 1.08,
    manualMul: 0.78,
    chainringT: 38,
    cassette: [28, 24, 20, 17, 15, 13, 11],
    startGear: 1,
    travelText: '400mm / 380mm',
    wheelSize: '29" / 27.5" Freeride',
    gearsText: '7-Speed Heavy DH',
    brakesText: '220mm Oversized 4-Piston',
    dropperText: 'Heavy-Duty DH Post',
    description: 'Original procedural Monster 400 preserved in Legacy Bikes — absurdly plush freeride huck machine with 400mm front and 380mm Horst-link coil travel.',
    stats: { suspension: 100, agility: 48, pop: 54, speed: 92, durability: 96 }
  },
  grimdonut: {
    brand: 'Pinkbike',
    name: 'Grim Donut V2',
    shortName: 'Grim Donut',
    type: 'DH',
    suspension: 'Full-Sus',
    crown: 'Dual-Crown',
    defaultFork: 'fox40_silver_pink',
    defaultShock: 'fox_floatx2',
    sub: 'DH • 57° Slack 200mm 3D',
    badge: 'GRIM DONUT • 57° HA',
    frontLabel: 'FOX 40 PINK',
    rearLabel: 'FLOAT X2',
    inertia: 60000,
    airPitchMul: 0.92,
    hopMul: 0.98,
    pedalMul: 1.06,
    manualMul: 0.94,
    chainringT: 32,
    cassette: [52, 42, 36, 32, 28, 24, 21, 18, 16, 14, 12, 10],
    startGear: 4,
    travelText: '200mm / 200mm',
    wheelSize: '29" Super-Slack',
    gearsText: '12-Speed Eagle',
    brakesText: '203mm 4-Piston DH',
    dropperText: 'Long-Travel Dropper',
    description: 'Full 3D Pinkbike Grim Donut V2 meme-turned-reality downhill monster featuring a legendary 57° head angle, gloss piano-black slender frame with hot-pink Grim Donut script, under-top-tube mini pump, bottle cage, Fox 40 Silver/Pink Kashima dual-crown fork, vertical Kashima Float X2 4-bar shock, and hot-pink spoked 29er Maxxis Assegai wheels.',
    stats: { suspension: 95, agility: 60, pop: 62, speed: 98, durability: 92 }
  },
  trickshot: {
    brand: 'Propain',
    name: 'Trickshot 2',
    shortName: 'Trickshot',
    type: 'Slopestyle',
    suspension: 'Hardtail',
    crown: 'Single-Crown',
    defaultFork: 'bomber_dj',
    defaultShock: null,
    sub: 'Slopestyle • 100mm DJ 3D',
    badge: 'TRICKSHOT • DJ',
    frontLabel: 'BOMBER DJ',
    rearLabel: 'HARDTAIL',
    inertia: 31000,
    airPitchMul: 1.52,
    hopMul: 1.35,
    pedalMul: 1.14,
    manualMul: 1.65,
    chainringT: 28,
    cassette: [13],
    startGear: 0,
    travelText: '100mm / Hardtail',
    wheelSize: '26" Dirt Jump',
    gearsText: 'Single-Speed 28/13T',
    brakesText: '160mm Rear-Only Disc',
    dropperText: 'Slammed Pivotal Post',
    description: 'Full 3D champagne-sand Propain Trickshot 2 26" dirt jumper rocking a cherry-red Marzocchi Bomber DJ 100mm fork, single-speed 28/13T drivetrain, rear-only 160mm disc brake with barspin hose loop, slammed pivotal saddle, and Schwalbe Billy Bonkers tires.',
    stats: { suspension: 34, agility: 98, pop: 98, speed: 74, durability: 94 }
  },
  trickshot_legacy: {
    brand: 'Propain',
    name: 'Trickshot 2 (Legacy)',
    shortName: 'Trickshot Legacy',
    legacy: true,
    type: 'Slopestyle',
    suspension: 'Hardtail',
    crown: 'Single-Crown',
    defaultFork: 'bomber_dj',
    defaultShock: null,
    sub: 'Legacy Slopestyle • 100mm DJ',
    badge: 'TRICKSHOT LEGACY • DJ',
    frontLabel: 'BOMBER DJ',
    rearLabel: 'HARDTAIL',
    inertia: 31000,
    airPitchMul: 1.52,
    hopMul: 1.35,
    pedalMul: 1.14,
    manualMul: 1.65,
    chainringT: 28,
    cassette: [13],
    startGear: 0,
    travelText: '100mm / Hardtail',
    wheelSize: '26" Dirt Jump',
    gearsText: 'Single-Speed 28/13T',
    brakesText: '160mm Rear-Only Disc',
    dropperText: 'Slammed Pivotal Post',
    description: 'Original procedural Propain Trickshot 2 preserved in Legacy Bikes — ultra-flickable 26" dirt jumper with a Marzocchi Bomber DJ fork and single-speed 28/13T drivetrain.',
    stats: { suspension: 34, agility: 98, pop: 98, speed: 74, durability: 94 }
  },
  tyee: {
    brand: 'Propain',
    name: 'Tyee 6 AL',
    shortName: 'Tyee',
    type: 'Enduro',
    suspension: 'Full-Sus',
    crown: 'Single-Crown',
    defaultFork: 'rs_zeb',
    defaultShock: 'rs_superdeluxe_160',
    sub: 'Enduro • 170/160 PRO10 3D',
    badge: 'TYEE • 170/160',
    frontLabel: 'ZEB ULT',
    rearLabel: 'SUPER DLX',
    inertia: 41500,
    airPitchMul: 1.19,
    hopMul: 1.19,
    pedalMul: 1.11,
    manualMul: 1.30,
    chainringT: 32,
    cassette: [52, 42, 36, 32, 28, 24, 21, 18, 16, 14, 12, 10],
    startGear: 4,
    travelText: '170mm / 160mm',
    wheelSize: '29"',
    gearsText: '12-Speed X0',
    brakesText: '203mm 4-Piston Hydraulic',
    dropperText: 'Bikeyoke Revive Dropper',
    description: 'Full 3D raw brushed-alloy Propain Tyee 6 AL enduro machine rocking a cherry-red RockShox ZEB Ultimate 38mm fork, counter-rotating PRO10 floating vertical Super Deluxe Ultimate air shock, DT Swiss EX 1700 wheels, and SRAM X0 12-speed drivetrain.',
    stats: { suspension: 82, agility: 83, pop: 82, speed: 87, durability: 88 }
  },
  tyee_legacy: {
    brand: 'Propain',
    name: 'Tyee 6 AL (Legacy)',
    shortName: 'Tyee Legacy',
    legacy: true,
    type: 'Enduro',
    suspension: 'Full-Sus',
    crown: 'Single-Crown',
    defaultFork: 'rs_zeb',
    defaultShock: 'rs_superdeluxe',
    sub: 'Legacy Enduro • 170/160 PRO10',
    badge: 'TYEE LEGACY • 170/160',
    frontLabel: 'ZEB ULT',
    rearLabel: 'SUPER DLX',
    inertia: 41500,
    airPitchMul: 1.19,
    hopMul: 1.19,
    pedalMul: 1.11,
    manualMul: 1.30,
    chainringT: 32,
    cassette: [52, 42, 36, 32, 28, 24, 21, 18, 16, 14, 12, 10],
    startGear: 4,
    travelText: '170mm / 160mm',
    wheelSize: '29"',
    gearsText: '12-Speed X0',
    brakesText: '203mm 4-Piston Hydraulic',
    dropperText: 'Bikeyoke Revive Dropper',
    description: 'Original procedural Propain Tyee 6 AL preserved in Legacy Bikes — raw brushed-alloy enduro rig with red RockShox ZEB Ultimate fork and vertical floating PRO10 Super Deluxe air shock.',
    stats: { suspension: 82, agility: 83, pop: 82, speed: 87, durability: 88 }
  },
  cityone: {
    brand: 'Qlife',
    name: 'CityOne 2.0',
    shortName: 'CityOne 2.0',
    type: 'E-Bike',
    suspension: 'Hardtail',
    crown: 'Single-Crown',
    defaultFork: 'qlife_coil',
    defaultShock: null,
    sub: 'E-Bike • 500W Hub Motor 3D',
    badge: 'CITYONE 2.0 • 500W',
    frontLabel: 'QLIFE 80',
    rearLabel: '500W HUB',
    inertia: 44000,
    airPitchMul: 0.90,
    hopMul: 1.02,
    pedalMul: 1.34,
    manualMul: 1.12,
    chainringT: 44,
    cassette: [28, 24, 22, 20, 18, 16, 14],
    startGear: 3,
    travelText: '80mm / Hardtail',
    wheelSize: '26" Commuter',
    gearsText: '7-Speed + 500W Hub',
    brakesText: 'Weak 160mm Mech Disc (Squeaky)',
    dropperText: 'Spring Comfort Saddle',
    description: 'Full 3D matte-black Qlife CityOne 2.0 electric commuter MTB with a humming 500W rear hub motor, integrated downtube battery (5% thermal-runaway explosion risk!), front LED headlight, plush spring saddle, and weak squeaky mechanical disc brakes.',
    stats: { suspension: 28, agility: 66, pop: 52, speed: 92, durability: 48 }
  },
  cityone_legacy: {
    brand: 'Qlife',
    name: 'CityOne 2.0 (Legacy)',
    shortName: 'CityOne Legacy',
    legacy: true,
    type: 'E-Bike',
    suspension: 'Hardtail',
    crown: 'Single-Crown',
    defaultFork: 'qlife_coil',
    defaultShock: null,
    sub: 'Legacy E-Bike • 500W Hub',
    badge: 'CITYONE LEGACY • 500W',
    frontLabel: 'QLIFE 80',
    rearLabel: '500W HUB',
    inertia: 44000,
    airPitchMul: 0.90,
    hopMul: 1.02,
    pedalMul: 1.34,
    manualMul: 1.12,
    chainringT: 44,
    cassette: [28, 24, 22, 20, 18, 16, 14],
    startGear: 3,
    travelText: '80mm / Hardtail',
    wheelSize: '26" Commuter',
    gearsText: '7-Speed + 500W Hub',
    brakesText: 'Weak 160mm Mech Disc (Squeaky)',
    dropperText: 'Spring Comfort Saddle',
    description: 'Original procedural Qlife CityOne 2.0 preserved in Legacy Bikes — 500W hub motor whine, weak squeaking mechanical disc brakes, and a 5% chance of catastrophic battery explosion.',
    stats: { suspension: 28, agility: 66, pop: 52, speed: 92, durability: 48 }
  },
  nomad: {
    brand: 'Santa Cruz',
    name: 'Nomad MX',
    shortName: 'Nomad',
    type: 'Enduro',
    suspension: 'Full-Sus',
    crown: 'Single-Crown',
    defaultFork: 'rs_zeb_black',
    defaultShock: 'rs_superdeluxe',
    sub: 'Enduro • 170mm Lower-Link VPP 3D',
    badge: 'NOMAD • 170mm VPP',
    frontLabel: 'ZEB 170',
    rearLabel: 'VPP SUPER DLX',
    inertia: 41000,
    airPitchMul: 1.20,
    hopMul: 1.20,
    pedalMul: 1.11,
    manualMul: 1.34,
    chainringT: 32,
    cassette: [52, 42, 36, 32, 28, 24, 21, 18, 16, 14, 12, 10],
    startGear: 4,
    travelText: '170mm / 170mm',
    wheelSize: '29" / 27.5" Mullet',
    gearsText: '12-Speed GX T-Type',
    brakesText: '200mm 4-Piston Hydraulic',
    dropperText: 'OneUp Internal Dropper',
    description: 'Full 3D gloss sky-blue & hot-pink Santa Cruz Nomad MX mullet enduro sled with a true counter-rotating lower-link VPP 4-bar linkage, horizontal RockShox Super Deluxe piggyback air shock, 170mm black ZEB fork, Reserve wheels, and Maxxis tires.',
    stats: { suspension: 86, agility: 84, pop: 82, speed: 88, durability: 90 }
  },
  v10: {
    brand: 'Santa Cruz',
    name: 'V10 8',
    shortName: 'V10',
    type: 'DH',
    suspension: 'Full-Sus',
    crown: 'Dual-Crown',
    defaultFork: 'fox40',
    defaultShock: 'fox_dhx2',
    sub: 'DH • 200mm VPP',
    badge: 'V10 • 200mm',
    frontLabel: 'FOX 40',
    rearLabel: 'VPP COIL',
    inertia: 54000,
    airPitchMul: 0.98,
    hopMul: 1.0,
    pedalMul: 1.0,
    manualMul: 1.0,
    chainringT: 36,
    cassette: [25, 21, 19, 17, 15, 13, 11],
    startGear: 1,
    travelText: '200mm / 200mm',
    wheelSize: '29" / 27.5" Mullet',
    gearsText: '7-Speed DH',
    brakesText: '220mm / 203mm 4-Piston DH',
    dropperText: 'Carbon DH Post',
    description: 'Iconic Santa Cruz carbon DH chassis featuring legendary VPP coil suspension. Balanced, composed, and lethal across steep race tracks and jump lines.',
    stats: { suspension: 92, agility: 68, pop: 66, speed: 94, durability: 90 }
  },
  v10_legacy: {
    brand: 'Santa Cruz',
    name: 'V10 8 (Legacy)',
    shortName: 'V10 Legacy',
    legacy: true,
    type: 'DH',
    suspension: 'Full-Sus',
    crown: 'Dual-Crown',
    defaultFork: 'fox40',
    defaultShock: 'fox_dhx2',
    sub: 'Legacy DH • 200mm VPP',
    badge: 'V10 LEGACY • 200mm',
    frontLabel: 'FOX 40',
    rearLabel: 'VPP COIL',
    inertia: 54000,
    airPitchMul: 0.98,
    hopMul: 1.0,
    pedalMul: 1.0,
    manualMul: 1.0,
    chainringT: 36,
    cassette: [25, 21, 19, 17, 15, 13, 11],
    startGear: 1,
    travelText: '200mm / 200mm',
    wheelSize: '29" / 27.5" Mullet',
    gearsText: '7-Speed DH',
    brakesText: '220mm / 203mm 4-Piston DH',
    dropperText: 'Carbon DH Post',
    description: 'The original procedural Santa Cruz V10 8 carbon DH model with sculpted monocoque front triangle and classic VPP coil suspension.',
    stats: { suspension: 92, agility: 68, pop: 66, speed: 94, durability: 90 }
  },
  status2: {
    brand: 'Specialized',
    name: 'Status 2 170',
    shortName: 'Status 2',
    type: 'Enduro',
    suspension: 'Full-Sus',
    crown: 'Single-Crown',
    defaultFork: 'fox38_black',
    defaultShock: 'fox_dhx2_170',
    sub: 'Enduro • 170mm FSR Coil 3D',
    badge: 'STATUS 2 • 170mm',
    frontLabel: 'FOX 38',
    rearLabel: 'FSR COIL',
    inertia: 42200,
    airPitchMul: 1.22,
    hopMul: 1.22,
    pedalMul: 1.09,
    manualMul: 1.34,
    chainringT: 32,
    cassette: [51, 45, 39, 33, 28, 24, 21, 18, 16, 14, 12, 10],
    startGear: 4,
    travelText: '170mm / 170mm',
    wheelSize: '29" / 27.5" Mullet',
    gearsText: '12-Speed Deore',
    brakesText: '200mm 4-Piston',
    dropperText: 'X-Fusion Manic Dropper',
    description: 'Full 3D Specialized Status 2 170 freeride/enduro alloy mullet in Satin Harvest Gold & Obsidian fade, featuring an articulated 4-bar FSR Horst-Link driving a Fox DHX Performance coil shock, 170mm black-stanchion Fox 38 Rhythm fork, side-load bottle cage, Butcher T9 tires, and Shimano Deore 12-speed drivetrain.',
    stats: { suspension: 87, agility: 84, pop: 85, speed: 87, durability: 93 }
  },
  demo11: {
    brand: 'Specialized',
    name: 'S-Works Demo 11',
    shortName: 'Demo 11',
    type: 'DH',
    suspension: 'Full-Sus',
    crown: 'Dual-Crown',
    defaultFork: 'ohlins_dh38',
    defaultShock: 'ohlins_ttx',
    sub: 'DH • 200mm High-Pivot 6-Bar 3D',
    badge: 'DEMO 11 • 200mm',
    frontLabel: 'ÖHLINS DH38',
    rearLabel: 'TTX22M 6-BAR',
    inertia: 54500,
    airPitchMul: 0.96,
    hopMul: 0.98,
    pedalMul: 1.02,
    manualMul: 0.98,
    chainringT: 32,
    cassette: [25, 22, 19, 17, 15, 13, 11],
    startGear: 2,
    travelText: '200mm / 200mm',
    wheelSize: '29" / 27.5" Mullet',
    gearsText: '7-Speed SRAM XX DH',
    brakesText: '220mm / 203mm 4-Piston DH',
    dropperText: 'Thomson DH Post',
    description: 'Full 3D Specialized S-Works Demo 11 World Cup DH mullet in Marbled Crimson carbon featuring the 6-bar High-Pivot Pull-Link Bellcrank suspension, HighGear mid-mounted drive box, Öhlins DH38 m.2 dual-crown fork, Öhlins TTX22M.2 yellow coil shock, and DT Swiss EX 471 rims.',
    stats: { suspension: 97, agility: 66, pop: 64, speed: 97, durability: 93 }
  },
  capra: {
    brand: 'YT',
    name: 'Capra Core 4',
    shortName: 'Capra',
    type: 'Enduro',
    suspension: 'Full-Sus',
    crown: 'Single-Crown',
    defaultFork: 'fox38_orange',
    defaultShock: 'fox_dhx2_170',
    sub: 'Enduro • 170mm V4L 3D',
    badge: 'CAPRA • 170mm',
    frontLabel: 'FOX 38',
    rearLabel: 'DHX2 COIL',
    inertia: 42000,
    airPitchMul: 1.18,
    hopMul: 1.18,
    pedalMul: 1.10,
    manualMul: 1.32,
    chainringT: 32,
    cassette: [52, 42, 36, 32, 28, 24, 21, 18, 16, 14, 12, 10],
    startGear: 4,
    travelText: '170mm / 170mm',
    wheelSize: '29" / 27.5" Mullet',
    gearsText: '12-Speed GX Eagle',
    brakesText: '200mm 4-Piston Enduro',
    dropperText: 'YT Postman Dropper',
    description: 'Full 3D YT Capra UNCAGED mullet enduro shredder in metallic forest teal & raw silver with a gloss-orange Fox 38 Factory Kashima fork, V4L Fox DHX2 orange coil shock, under-top-tube tool pod, and Crankbrothers Synthesis wheels.',
    stats: { suspension: 82, agility: 82, pop: 80, speed: 86, durability: 86 }
  },
  capra_legacy: {
    brand: 'YT',
    name: 'Capra Core 4 (Legacy)',
    shortName: 'Capra Legacy',
    legacy: true,
    type: 'Enduro',
    suspension: 'Full-Sus',
    crown: 'Single-Crown',
    defaultFork: 'fox38_orange',
    defaultShock: 'fox_dhx2_170',
    sub: 'Legacy Enduro • 170mm V4L',
    badge: 'CAPRA LEGACY • 170mm',
    frontLabel: 'FOX 38',
    rearLabel: 'DHX2 COIL',
    inertia: 42000,
    airPitchMul: 1.18,
    hopMul: 1.18,
    pedalMul: 1.10,
    manualMul: 1.32,
    chainringT: 32,
    cassette: [52, 42, 36, 32, 28, 24, 21, 18, 16, 14, 12, 10],
    startGear: 4,
    travelText: '170mm / 170mm',
    wheelSize: '29" / 27.5" Mullet',
    gearsText: '12-Speed GX Eagle',
    brakesText: '200mm 4-Piston Enduro',
    dropperText: 'YT Postman Dropper',
    description: 'Original procedural YT Capra Core 4 preserved in Legacy Bikes — aggressive single-crown mullet enduro rig pairing an orange Fox 38 fork with V4L DHX2 coil rear travel.',
    stats: { suspension: 82, agility: 82, pop: 80, speed: 86, durability: 86 }
  },
  tues: {
    brand: 'YT',
    name: 'Tues Core 4',
    shortName: 'Tues Core 4',
    type: 'DH',
    suspension: 'Full-Sus',
    crown: 'Dual-Crown',
    defaultFork: 'fox40',
    defaultShock: 'fox_floatx2',
    sub: 'DH • 200mm V4L Float X2 3D',
    badge: 'TUES • 200mm DH',
    frontLabel: 'FOX 40',
    rearLabel: 'FLOAT X2',
    inertia: 54500,
    airPitchMul: 0.97,
    hopMul: 1.01,
    pedalMul: 1.04,
    manualMul: 0.98,
    chainringT: 36,
    cassette: [25, 21, 19, 17, 15, 13, 11],
    startGear: 1,
    travelText: '200mm / 200mm',
    wheelSize: '29" / 27.5" Mullet',
    gearsText: '7-Speed X01 DH',
    brakesText: '220mm / 203mm 4-Piston DH',
    dropperText: 'SDG Alloy DH Post',
    description: 'Full 3D gloss-turquoise YT Tues Core 4 carbon downhill machine featuring YT\'s signature sculpted turquoise V4L linkage, diagonal Kashima Fox Float X2 air shock, Crankbrothers Synthesis DH wheels, Maxxis Assegai tires, and Fox 40 Factory Kashima fork.',
    stats: { suspension: 94, agility: 68, pop: 68, speed: 95, durability: 92 }
  }
};

function getSortedBikeKeys(includeLegacy = false) {
  const norm = (s) => String(s || '').toLowerCase().replace(/[^a-z0-9]/g, '');
  return Object.keys(BIKE_SPECS)
    .filter((k) => includeLegacy || !BIKE_SPECS[k].legacy)
    .sort((a, b) => {
      const ba = norm(BIKE_SPECS[a].brand);
      const bb = norm(BIKE_SPECS[b].brand);
      if (ba !== bb) return ba.localeCompare(bb);
      return norm(BIKE_SPECS[a].name).localeCompare(norm(BIKE_SPECS[b].name));
    });
}

function getLegacyBikeKeys() {
  const norm = (s) => String(s || '').toLowerCase().replace(/[^a-z0-9]/g, '');
  return Object.keys(BIKE_SPECS)
    .filter((k) => !!BIKE_SPECS[k].legacy)
    .sort((a, b) => {
      const ba = norm(BIKE_SPECS[a].brand);
      const bb = norm(BIKE_SPECS[b].brand);
      if (ba !== bb) return ba.localeCompare(bb);
      return norm(BIKE_SPECS[a].name).localeCompare(norm(BIKE_SPECS[b].name));
    });
}

// =========================================================================
// CUSTOMIZATION CATALOGS, REAL MTB PAINT PRESETS & CUSTOM BIKE BUILDER
// =========================================================================
const WHEEL_CATALOG = {
  wheel_29:     { id: 'wheel_29',     label: '29" / 29" Full 29er',   short: '29"',          frontRadius: 40,   rearRadius: 40,   weightDelta:  0.4, agilityMul: 0.95 },
  wheel_mullet: { id: 'wheel_mullet', label: '29" / 27.5" Mullet',    short: '29"/27.5"',    frontRadius: 40,   rearRadius: 35.5, weightDelta:  0.0, agilityMul: 1.00 },
  wheel_275:    { id: 'wheel_275',    label: '27.5" / 27.5" Playful', short: '27.5"',        frontRadius: 35.5, rearRadius: 35.5, weightDelta: -0.35, agilityMul: 1.08 },
  wheel_26:     { id: 'wheel_26',     label: '26" / 26" Dirt Jump',   short: '26"',          frontRadius: 29.5, rearRadius: 29.5, weightDelta: -0.85, agilityMul: 1.18 }
};

const RIM_CATALOG = {
  rim_stealth: { id: 'rim_stealth', name: 'Stealth Carbon', color: '#181c24' },
  rim_alloy:   { id: 'rim_alloy',   name: 'Brushed Alloy',  color: '#cbd5e1' },
  rim_gold:    { id: 'rim_gold',    name: 'Kashima Gold',   color: '#eab308' },
  rim_bronze:  { id: 'rim_bronze',  name: 'I9 Bronze',      color: '#b45309' },
  rim_pink:    { id: 'rim_pink',    name: 'Hot Pink',       color: '#ec4899' },
  rim_cyan:    { id: 'rim_cyan',    name: 'Electric Cyan',  color: '#06b6d4' },
  rim_red:     { id: 'rim_red',     name: 'Team Crimson',   color: '#dc2626' },
  rim_lime:    { id: 'rim_lime',    name: 'Acid Lime',      color: '#84cc16' }
};

const TIRE_CATALOG = {
  tire_dh:      { id: 'tire_dh',      name: 'Maxxis Assegai DH',   sidewall: 'black',   desc: 'Heavy-duty black rubber grip.' },
  tire_tanwall: { id: 'tire_tanwall', name: 'Tanwall Enduro',      sidewall: 'tan',     desc: 'Classic tan sidewall casing.' },
  tire_gumwall: { id: 'tire_gumwall', name: 'Gumwall Slopestyle',  sidewall: 'gum',     desc: 'Light amber fast-roll sidewall.' },
  tire_xc:      { id: 'tire_xc',      name: 'Fast-Roll XC Black',  sidewall: 'stealth', desc: 'Lightweight low-profile black.' }
};

const DRIVETRAIN_CATALOG = {
  dt_dh7:     { id: 'dt_dh7',     brand: 'SRAM',    name: 'X01 DH 7-Speed',     gearsText: '7-Speed X01 DH',      chainringT: 36, cassette: [25, 21, 19, 17, 15, 13, 11], startGear: 2, pedalMul: 1.06 },
  dt_eagle12: { id: 'dt_eagle12', brand: 'SRAM',    name: 'X01 Eagle 12-Speed', gearsText: '12-Speed X01 Eagle',  chainringT: 32, cassette: [52, 42, 36, 32, 28, 24, 21, 18, 16, 14, 12, 10], startGear: 4, pedalMul: 1.00 },
  dt_xtr12:   { id: 'dt_xtr12',   brand: 'Shimano', name: 'XTR 12-Speed',       gearsText: '12-Speed XTR',        chainringT: 34, cassette: [51, 45, 39, 33, 28, 24, 21, 18, 16, 14, 12, 10], startGear: 4, pedalMul: 1.04 },
  dt_ss:      { id: 'dt_ss',      brand: 'Single',  name: 'Slopestyle SS',      gearsText: 'Single-Speed 30/13T', chainringT: 30, cassette: [13], startGear: 0, pedalMul: 1.12 }
};

const BRAKE_CATALOG = {
  brk_dh220:     { id: 'brk_dh220',     name: '220mm 4-Piston DH',     brakeMul: 1.20, desc: 'Maximum stopping power for steep chutes.' },
  brk_enduro200: { id: 'brk_enduro200', name: '200mm 4-Piston Enduro', brakeMul: 1.00, desc: 'Balanced modulation and bite.' },
  brk_trail180:  { id: 'brk_trail180',  name: '180mm Trail Hydraulic', brakeMul: 0.88, desc: 'Lightweight crisp trail feel.' }
};

const DROPPER_CATALOG = {
  drop_170:   { id: 'drop_170',   name: '170mm Stealth Dropper', desc: 'Auto-slams down when standing up.' },
  drop_150:   { id: 'drop_150',   name: '150mm Trail Dropper',   desc: 'Quick drop on trail & jump lines.' },
  drop_fixed: { id: 'drop_fixed', name: 'Fixed DH / DJ Post',    desc: 'Ultra-stiff fixed carbon seatpost.' }
};

const PAINT_SWATCHES = [
  '#dc2626', '#ef4444', '#f97316', '#f59e0b', '#eab308', '#84cc16', '#16a34a',
  '#0f766e', '#06b6d4', '#38bdf8', '#2563eb', '#7c3aed', '#ec4899', '#111827',
  '#334155', '#94a3b8', '#e5e7eb', '#9a3412'
];

const PAINT_PRESETS = {
  v10_red: {
    name: 'V10 Gloss Red', brand: 'Santa Cruz',
    frame: '#cc1d22', finish: 'gloss', accent: '#111827',
    forkLowers: '#141820', stanchions: 'kashima', shock: '#111827',
    rims: '#141820', bars: '#141820', grips: '#141820', saddle: '#181c22', pedals: '#1f2937'
  },
  tues_turq: {
    name: 'Uncaged Turquoise', brand: 'YT Industries',
    frame: '#0d7e7f', finish: 'gloss', accent: '#111827',
    forkLowers: '#111827', stanchions: 'kashima', shock: '#eab308',
    rims: '#181c24', bars: '#181c24', grips: '#111827', saddle: '#181c22', pedals: '#334155'
  },
  nomad_sky: {
    name: 'Nomad Sky / Pink', brand: 'Santa Cruz',
    frame: '#38bdf8', finish: 'gloss', accent: '#ec4899',
    forkLowers: '#141820', stanchions: 'black', shock: '#ec4899',
    rims: '#181c24', bars: '#181c24', grips: '#ec4899', saddle: '#181c22', pedals: '#ec4899'
  },
  grim_donut: {
    name: 'Grim Donut Pink', brand: 'Pinkbike',
    frame: '#111419', finish: 'gloss', accent: '#ec4899',
    forkLowers: '#cbd5e1', stanchions: 'kashima', shock: '#ec4899',
    rims: '#ec4899', bars: '#111419', grips: '#ec4899', saddle: '#181c22', pedals: '#ec4899'
  },
  commencal_raw: {
    name: 'Raw Brushed Alloy', brand: 'Commencal',
    frame: '#d4dce6', finish: 'raw', accent: '#0f172a',
    forkLowers: '#111827', stanchions: 'kashima', shock: '#f97316',
    rims: '#1e293b', bars: '#111827', grips: '#0f172a', saddle: '#181c22', pedals: '#94a3b8'
  },
  fox_team: {
    name: 'Fox Factory Team', brand: 'Fox Racing',
    frame: '#27303f', finish: 'metallic', accent: '#f97316',
    forkLowers: '#f97316', stanchions: 'kashima', shock: '#f97316',
    rims: '#181c24', bars: '#181c24', grips: '#f97316', saddle: '#181c22', pedals: '#f97316'
  },
  capra_emerald: {
    name: 'Racing Emerald', brand: 'YT Industries',
    frame: '#0f5132', finish: 'metallic', accent: '#f97316',
    forkLowers: '#f97316', stanchions: 'kashima', shock: '#f97316',
    rims: '#181c24', bars: '#141820', grips: '#141820', saddle: '#181c22', pedals: '#f97316'
  },
  tyee_silver_red: {
    name: 'Silver / BoXXer Red', brand: 'Propain',
    frame: '#d1d5db', finish: 'metallic', accent: '#dc2626',
    forkLowers: '#dc2626', stanchions: 'black', shock: '#dc2626',
    rims: '#1e293b', bars: '#141820', grips: '#dc2626', saddle: '#181c22', pedals: '#dc2626'
  },
  monster_lime: {
    name: 'Freeride Lime', brand: 'Monster',
    frame: '#181c24', finish: 'matte', accent: '#a3e635',
    forkLowers: '#181c24', stanchions: 'black', shock: '#a3e635',
    rims: '#a3e635', bars: '#141820', grips: '#a3e635', saddle: '#181c22', pedals: '#a3e635'
  },
  coop_rust: {
    name: 'Desert Terracotta', brand: 'Co-op',
    frame: '#9a3412', finish: 'matte', accent: '#f59e0b',
    forkLowers: '#181c24', stanchions: 'black', shock: '#181c24',
    rims: '#181c24', bars: '#181c24', grips: '#9a3412', saddle: '#181c22', pedals: '#d97706'
  },
  stealth_carbon: {
    name: 'Stealth Black / Gold', brand: 'Custom',
    frame: '#141820', finish: 'matte', accent: '#eab308',
    forkLowers: '#111827', stanchions: 'kashima', shock: '#eab308',
    rims: '#eab308', bars: '#111827', grips: '#111827', saddle: '#111827', pedals: '#eab308'
  },
  midnight_slick: {
    name: 'Midnight Purple', brand: 'Custom',
    frame: '#5b21b6', finish: 'metallic', accent: '#06b6d4',
    forkLowers: '#0f172a', stanchions: 'kashima', shock: '#06b6d4',
    rims: '#06b6d4', bars: '#0f172a', grips: '#06b6d4', saddle: '#181c22', pedals: '#06b6d4'
  }
};

const customBikeDefs = {};

function getBaseModelKey(modelKey) {
  const spec = BIKE_SPECS[modelKey];
  return (spec && spec.baseModel) ? spec.baseModel : modelKey;
}

function getBikeAppearanceKey(modelKey) {
  const c = bikeCustomizations[modelKey];
  if (!c) return 'stock';
  const p = c.paint;
  const pStr = p
    ? [p.frame, p.finish, p.accent, p.forkLowers, p.stanchions, p.shock, p.rims, p.bars, p.grips, p.saddle, p.pedals].map((v) => v || '').join(',')
    : '';
  return `${c.wheelSize || ''}|${c.rim || ''}|${c.tire || ''}|${c.drivetrain || ''}|${c.brakes || ''}|${c.dropper || ''}|${pStr}`;
}

function getCustomBikeKeys() {
  return Object.keys(customBikeDefs).filter((k) => !!BIKE_SPECS[k]);
}

function _buildCustomSpecFromDef(def) {
  const base = BIKE_SPECS[def.baseModel] || BIKE_SPECS.v10;
  const fSpec = FORK_CATALOG[def.fork] || FORK_CATALOG[base.defaultFork] || FORK_CATALOG.fox40;
  const isHardtail = base.suspension === 'Hardtail';
  const sSpec = isHardtail ? null : (SHOCK_CATALOG[def.shock] || SHOCK_CATALOG[base.defaultShock] || SHOCK_CATALOG.fox_dhx2);
  const wSpec = WHEEL_CATALOG[def.wheelSize] || WHEEL_CATALOG.wheel_mullet;
  const dtSpec = DRIVETRAIN_CATALOG[def.drivetrain] || DRIVETRAIN_CATALOG.dt_dh7;
  const brkSpec = BRAKE_CATALOG[def.brakes] || BRAKE_CATALOG.brk_enduro200;
  const dropSpec = DROPPER_CATALOG[def.dropper] || DROPPER_CATALOG.drop_170;
  const rearTxt = isHardtail ? 'Hardtail' : `${sSpec.travelMm || 200}mm`;
  const cleanName = String(def.name || 'Custom Build').trim().slice(0, 26) || 'Custom Build';
  const suspScore = Math.max(40, Math.min(99, Math.round((fSpec.travelMm + (isHardtail ? 0 : (sSpec.travelMm || 200))) / 4.2)));
  return {
    brand: 'Custom',
    name: cleanName,
    shortName: cleanName.slice(0, 14),
    type: base.type,
    suspension: base.suspension,
    crown: fSpec.crown,
    baseModel: def.baseModel,
    isCustomBuild: true,
    defaultFork: fSpec.id,
    defaultShock: sSpec ? sSpec.id : null,
    sub: `Custom ${base.name} • ${fSpec.travelMm}/${rearTxt}`,
    badge: `${cleanName.toUpperCase()} • ${fSpec.travelMm}mm`,
    frontLabel: fSpec.short.toUpperCase(),
    rearLabel: sSpec ? sSpec.label : 'HARDTAIL',
    inertia: base.inertia,
    airPitchMul: base.airPitchMul,
    hopMul: base.hopMul,
    pedalMul: base.pedalMul,
    manualMul: base.manualMul || 1.0,
    chainringT: dtSpec.chainringT,
    cassette: dtSpec.cassette.slice(),
    startGear: dtSpec.startGear || 0,
    travelText: `${fSpec.travelMm}mm / ${rearTxt}`,
    wheelSize: wSpec.label,
    gearsText: dtSpec.gearsText,
    brakesText: brkSpec.name,
    dropperText: dropSpec.name,
    description: `Custom built on the ${base.brand} ${base.name} frame with ${fSpec.brand} ${fSpec.name} fork${sSpec ? `, ${sSpec.brand} ${sSpec.name} shock` : ''}, ${wSpec.short} wheels, and ${dtSpec.gearsText}.`,
    stats: {
      suspension: suspScore,
      agility: Math.max(45, Math.min(99, Math.round(base.stats.agility * wSpec.agilityMul))),
      pop: base.stats.pop,
      speed: Math.max(45, Math.min(99, Math.round(base.stats.speed * (0.94 + dtSpec.pedalMul * 0.06)))),
      durability: base.stats.durability
    }
  };
}

function saveGarageStorage() {
  try {
    const saveCust = {};
    Object.keys(bikeCustomizations).forEach((k) => {
      if (k === '__builder_preview__') return;
      saveCust[k] = bikeCustomizations[k];
    });
    localStorage.setItem('trailShredder_customizations_v1', JSON.stringify(saveCust));
    localStorage.setItem('trailShredder_customBikes_v1', JSON.stringify(customBikeDefs));
  } catch (_e) { /* storage disabled */ }
}

function loadGarageStorage() {
  try {
    const rawDefs = localStorage.getItem('trailShredder_customBikes_v1');
    if (rawDefs) {
      const parsed = JSON.parse(rawDefs);
      if (parsed && typeof parsed === 'object') {
        Object.keys(parsed).forEach((k) => {
          const def = parsed[k];
          if (def && BIKE_SPECS[def.baseModel]) {
            customBikeDefs[k] = def;
            BIKE_SPECS[k] = _buildCustomSpecFromDef(def);
          }
        });
      }
    }
    const rawCust = localStorage.getItem('trailShredder_customizations_v1');
    if (rawCust) {
      const parsed = JSON.parse(rawCust);
      if (parsed && typeof parsed === 'object') {
        Object.keys(parsed).forEach((k) => {
          if (k === '__builder_preview__') return;
          if (parsed[k] && typeof parsed[k] === 'object') {
            bikeCustomizations[k] = parsed[k];
          }
        });
      }
    }
  } catch (_e) { /* storage disabled */ }
}

function registerCustomBike(def) {
  const key = def.id || `custom_${Date.now()}`;
  const cleanDef = Object.assign({}, def, { id: key });
  customBikeDefs[key] = cleanDef;
  BIKE_SPECS[key] = _buildCustomSpecFromDef(cleanDef);
  bikeCustomizations[key] = {
    fork: cleanDef.fork,
    shock: cleanDef.shock || null,
    wheelSize: cleanDef.wheelSize || 'wheel_mullet',
    rim: cleanDef.rim || 'rim_stealth',
    tire: cleanDef.tire || 'tire_dh',
    drivetrain: cleanDef.drivetrain || 'dt_dh7',
    brakes: cleanDef.brakes || 'brk_dh220',
    dropper: cleanDef.dropper || 'drop_170',
    paint: cleanDef.paint ? Object.assign({}, cleanDef.paint) : null
  };
  saveGarageStorage();
  return key;
}

function deleteCustomBike(key) {
  if (!customBikeDefs[key]) return;
  delete customBikeDefs[key];
  delete BIKE_SPECS[key];
  delete bikeCustomizations[key];
  saveGarageStorage();
  if (tuning.bikeModel === key) {
    tuning.bikeModel = 'v10';
  }
}

// Override getSortedBikeKeys so custom builds live in their own shelf
const _origGetSortedBikeKeys = getSortedBikeKeys;
getSortedBikeKeys = function (includeLegacy = false) {
  return _origGetSortedBikeKeys(includeLegacy).filter((k) => !BIKE_SPECS[k].isCustomBuild && k !== '__builder_preview__');
};

loadGarageStorage();

const DIFF_CONFIG = {
  green: {
    label: '● Mossy Meadow',
    grade: 0.055,
    chatterAmp: 0.35,
    rockAmp: 0.0,
    kickerH: 64,
    gapWidth: 0,
    gapDepth: 0,
    dropDepth: 0
  },
  blue: {
    label: '■ Pine Ridge',
    grade: 0.082,
    chatterAmp: 0.55,
    rockAmp: 0.9,
    kickerH: 112,
    gapWidth: 260,
    gapDepth: 115,
    dropDepth: 145
  },
  black: {
    label: '◆ Granite Gorge',
    grade: 0.115,
    chatterAmp: 0.72,
    rockAmp: 1.3,
    kickerH: 150,
    gapWidth: 350,
    gapDepth: 165,
    dropDepth: 195
  },
  black_extreme: {
    label: "◆◆ Devil's Spine",
    grade: 0.140,
    chatterAmp: 0.62,
    rockAmp: 1.18,
    kickerH: 155,
    gapWidth: 420,
    gapDepth: 265,
    dropDepth: 245
  },
  aline: {
    label: '◆ Whistler A-Line',
    grade: 0.092,
    chatterAmp: 0.45,
    rockAmp: 0.0,
    kickerH: 175,
    gapWidth: 340,
    gapDepth: 155,
    dropDepth: 160
  },
  dhpark: {
    label: '■ Timberline Park',
    grade: 0.095,
    chatterAmp: 0.60,
    rockAmp: 1.15,
    kickerH: 155,
    gapWidth: 320,
    gapDepth: 155,
    dropDepth: 185
  },
  test_chatter: {
    label: '🧪 Test: Trail Chatter',
    grade: 0.0,
    chatterAmp: 1.35,
    rockAmp: 0.0,
    kickerH: 0,
    gapWidth: 0,
    gapDepth: 0,
    dropDepth: 0
  },
  test_whoops: {
    label: '🧪 Test: Rebound Whoops',
    grade: 0.0,
    chatterAmp: 0.0,
    rockAmp: 0.0,
    kickerH: 0,
    gapWidth: 0,
    gapDepth: 0,
    dropDepth: 0
  },
  test_stairs: {
    label: '🧪 Test: Staircase',
    grade: 0.0,
    chatterAmp: 0.0,
    rockAmp: 0.0,
    kickerH: 0,
    gapWidth: 0,
    gapDepth: 0,
    dropDepth: 0
  },
  test_huck: {
    label: '🧪 Test: Huck to Flat',
    grade: 0.0,
    chatterAmp: 0.0,
    rockAmp: 0.0,
    kickerH: 0,
    gapWidth: 0,
    gapDepth: 0,
    dropDepth: 0
  },
  test_rocks: {
    label: '🧪 Test: Rock Garden',
    grade: 0.0,
    chatterAmp: 0.0,
    rockAmp: 1.45,
    kickerH: 0,
    gapWidth: 0,
    gapDepth: 0,
    dropDepth: 0
  },
  test_gout: {
    label: '🧪 Test: G-Out Bowls',
    grade: 0.0,
    chatterAmp: 0.0,
    rockAmp: 0.0,
    kickerH: 0,
    gapWidth: 0,
    gapDepth: 0,
    dropDepth: 0
  }
};

function isTestMap(diff) {
  return typeof diff === 'string' && diff.startsWith('test_');
}

const TIME_PALETTES = {
  sunrise: {
    skyTop: '#1e1b4b',
    skyMid: '#be4b62',
    skyBot: '#f59e0b',
    isNight: false,
    sunX: 0.78,
    sunY: 0.42,
    sunR: 34,
    sunGlow: 'rgba(253, 186, 116, 0.52)',
    sunColor: '#fef08a',
    farMtn: '#3b2447',
    midMtn: '#271c36',
    trees: '#181426'
  },
  noon: {
    skyTop: '#0284c7',
    skyMid: '#38bdf8',
    skyBot: '#bae6fd',
    isNight: false,
    sunX: 0.56,
    sunY: 0.16,
    sunR: 28,
    sunGlow: 'rgba(254, 249, 195, 0.55)',
    sunColor: '#fefce8',
    farMtn: '#335c75',
    midMtn: '#234252',
    trees: '#152e2b'
  },
  afternoon: {
    skyTop: '#1d3b53',
    skyMid: '#3d6982',
    skyBot: '#769cb0',
    isNight: false,
    sunX: 0.74,
    sunY: 0.24,
    sunR: 30,
    sunGlow: 'rgba(254, 240, 138, 0.40)',
    sunColor: '#fef3c7',
    farMtn: '#263e4d',
    midMtn: '#1b3038',
    trees: '#122624'
  },
  sunset: {
    skyTop: '#1c1236',
    skyMid: '#9a3412',
    skyBot: '#fb923c',
    isNight: false,
    sunX: 0.80,
    sunY: 0.46,
    sunR: 38,
    sunGlow: 'rgba(251, 146, 60, 0.58)',
    sunColor: '#fed7aa',
    farMtn: '#361b30',
    midMtn: '#241322',
    trees: '#160c17'
  },
  night: {
    skyTop: '#030712',
    skyMid: '#0f172a',
    skyBot: '#1e293b',
    isNight: true,
    sunX: 0.76,
    sunY: 0.20,
    sunR: 22,
    sunGlow: 'rgba(226, 232, 240, 0.24)',
    sunColor: '#f1f5f9',
    farMtn: '#0d1526',
    midMtn: '#09101d',
    trees: '#050a12'
  }
};

const PRESETS = {
  plush: { springMul: 0.82, compMul: 0.78, rebMul: 0.90 },
  trail: { springMul: 1.00, compMul: 1.00, rebMul: 1.00 },
  stiff: { springMul: 1.28, compMul: 1.32, rebMul: 1.15 }
};


// =========================================================================
// SHARED RUNTIME STATE & INPUT FLAGS
// =========================================================================
const keys = { up: false, down: false, left: false, right: false, hop: false, manual: false, touchLeft: false, touchRight: false };
const SECTION_LEN = 10400;
let runSeed = Math.floor(Math.random() * 100000);
let bike = null;
let camera = { x: 0, y: 0, zoom: 1, focusX: 0, focusY: 0, lookAhead: 140, smoothAirH: 0 };
let isRunning = false;
let isCrashed = false;
let timeScale = 1.0;
let targetTimeScale = 1.0;
let lastSlomoScale = 0.25;
let slomoZoom = true;
let simTime = 0;
let ragdoll = null;
let crashTimer = 0;
let crashReason = 'Over The Bars';
let crashModalShown = false;
let score = 0;
let startXRef = 120;
let airTime = 0;
let airFlipAccum = 0;
let lastLandingImpact = 0;
let manualTimer = 0;
let manualToastDone = false;
let particles = [];
let toastTimer = null;
