/* Gully Arcade — Mumbai Local 3D: shared rules, routes, runners, power-ups.
   Pure data + helpers, no DOM or WebGL. Runs in the browser (window.LocalCore)
   and in Node (module.exports) so the rules can be unit-tested headlessly. */
(function (root, factory) {
  "use strict";
  const api = factory();
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  if (root) root.LocalCore = api;
})(typeof window !== "undefined" ? window : (typeof globalThis !== "undefined" ? globalThis : this), function () {
  "use strict";

  /* ---------------- World scale ---------------- */
  const COACH_LEN = 24;                 // world units from one coupling to the next
  const GAP_HALF = 1.05;                // half-length of the open coupling gap
  const GAP_START = 25;                 // base z of the first gap row
  const GAP_PHASES = [-3.0, 0.0, 3.15]; // per-lane stagger — learning to hop tracks dodges gaps
  const LANES = [-4.1, 0, 4.1];         // x of the three travel tracks
  const ROOF_HALF = 1.45;               // half-width of a train roof
  const TRAIN_HALF = 1.5;               // half-width of the coach body
  const TRACK_OUTER = [-11.25, 11.25];  // express tracks used by passing trains
  const PLATFORM_X = [6.6, 9.0];        // platform inner / outer edge (mirrored)
  const RAIL_Y = -3.75;                 // rail-top height (roof running surface is y = 0)
  const GROUND_Y = -4.35;
  const MAX_GAP = 4.2;
  const START_GAP = 4.0;
  const CATCH_GAP = 0.62;
  const GRAVITY = 25.5;
  const JUMP_V = 8.7;
  const SLIDE_TIME = 0.62;
  const TC_PER_M = 1.55;
  const UMBRELLA_TIME = 9.0;
  const CHAI_TIME = 5.2;
  const MAGNET_TIME = 8.0;

  /* ---------------- Keys ---------------- */
  const KEYS = {
    tutorial: "ga-ml-tutorial-v1",
    daily: "ga-ml-daily-v1",
    quality: "ga-ml-quality",
    stats: "ga-ml-stats",
    skin: "ga-ml-skin",
    mode: "ga-ml-mode"
  };

  /* ---------------- Runners ---------------- */
  const CHARACTERS = [
    {
      id: "student", name: "Aarav", role: "College Student", short: "Student",
      blurb: "Late for the 7:14 lecture, but fast on the roof.",
      swatch: "#f47a1f", accent: "#ffd23f",
      unlock: null, unlockText: "Default runner",
      look: { skin: "#9a5f38", hair: "#121116", hairStyle: "fringe", shirt: "#f47a1f", shirtHi: "#ffb056", sleeve: "#d95f10", pants: "#1a2238", shoe: "#f3f0e8", sole: "#e05a16", accent: "#ffd23f", bag: "#ffcf33", detail: "backpack" }
    },
    {
      id: "dabbawala", name: "Raju", role: "Dabbawala", short: "Dabbawala",
      blurb: "Six sigma tiffin logistics. Zero derailments since 1890.",
      swatch: "#f2ead8", accent: "#2f8f5b",
      unlock: { type: "bestKm", value: 5 }, unlockText: "Run 5 km in one run",
      look: { skin: "#8a5632", hair: "#15130f", hairStyle: "cap", shirt: "#f4eee0", shirtHi: "#ffffff", sleeve: "#e3dccb", pants: "#e9e2d2", shoe: "#5b3a22", sole: "#2f8f5b", accent: "#2f8f5b", cap: "#fbf7ec", detail: "tiffin", moustache: true }
    },
    {
      id: "corporate", name: "Meera", role: "Corporate", short: "Corporate",
      blurb: "Back-to-back calls in BKC, one eye on the Churchgate fast.",
      swatch: "#2b4a7a", accent: "#39d0c3",
      unlock: { type: "bestScore", value: 4000 }, unlockText: "Score 4,000 in one run",
      look: { skin: "#a16a44", hair: "#1a1110", hairStyle: "ponytail", shirt: "#2b4a7a", shirtHi: "#3b63a4", sleeve: "#223c66", pants: "#18233c", shoe: "#f4f1ea", sole: "#39d0c3", accent: "#39d0c3", detail: "corporate", blouse: "#f3f5f8" }
    },
    {
      id: "cricketer", name: "Veer", role: "Gully Cricketer", short: "Cricketer",
      blurb: "Gully finals at 6, local roof run at 7. Cover drive optional.",
      swatch: "#1f5fd0", accent: "#ff8a2a",
      unlock: { type: "completed", value: 1 }, unlockText: "Finish any route to Churchgate",
      look: { skin: "#8e5a36", hair: "#14110f", hairStyle: "cap", shirt: "#1f5fd0", shirtHi: "#3f7ef0", sleeve: "#184aa8", pants: "#f1f0ea", shoe: "#f4f1ea", sole: "#1f5fd0", accent: "#ff8a2a", cap: "#1a4db8", detail: "cricket", number: "07" }
    },
    {
      id: "filmy", name: "Rocky", role: "Filmy Hero", short: "Filmy Hero",
      blurb: "Entry in slow motion. Dialogues in stereo. Roof run in style.",
      swatch: "#8f1f3a", accent: "#ffcf4a",
      unlock: { type: "totalTickets", value: 150 }, unlockText: "Collect 150 tickets in total",
      look: { skin: "#9b623d", hair: "#0f0d0d", hairStyle: "pompadour", shirt: "#8f1f3a", shirtHi: "#c33a56", sleeve: "#70142a", pants: "#f2eee4", shoe: "#f6f2e8", sole: "#14121a", accent: "#ffcf4a", detail: "filmy", sunglasses: true }
    }
  ];

  /* ---------------- Western Line master stations (north -> south) ---------------- */
  const STATION_MASTER = [
    { id: "BSR",  en: "Vasai Road",     mr: "वसई रोड",       hi: "वसई रोड",        km: 51.0,  theme: "creek" },
    { id: "NSP",  en: "Nallasopara",    mr: "नालासोपारा",     hi: "नालासोपारा",      km: 55.4,  theme: "suburb" },
    { id: "NIG",  en: "Naigaon",        mr: "नायगाव",        hi: "नायगांव",        km: 46.7,  theme: "creek" },
    { id: "BYR",  en: "Bhayandar",      mr: "भाईंदर",        hi: "भायंदर",         km: 41.9,  theme: "suburb" },
    { id: "MIR",  en: "Mira Road",      mr: "मीरा रोड",      hi: "मीरा रोड",       km: 38.4,  theme: "commercial" },
    { id: "DIC",  en: "Dahisar",        mr: "दहिसर",         hi: "दहिसर",          km: 35.9,  theme: "suburb" },
    { id: "BVI",  en: "Borivali",       mr: "बोरीवली",       hi: "बोरीवली",        km: 33.98, major: true, theme: "suburb" },
    { id: "KILE", en: "Kandivali",      mr: "कांदिवली",      hi: "कांदिवली",       km: 31.22, theme: "suburb" },
    { id: "MDD",  en: "Malad",          mr: "मालाड",         hi: "मालाड",          km: 29.32, theme: "commercial" },
    { id: "GMN",  en: "Goregaon",       mr: "गोरेगाव",       hi: "गोरेगांव",       km: 26.90, theme: "suburb" },
    { id: "RMAR", en: "Ram Mandir",     mr: "राम मंदिर",     hi: "राम मंदिर",      km: 25.00, theme: "slum" },
    { id: "JOS",  en: "Jogeshwari",     mr: "जोगेश्वरी",     hi: "जोगेश्वरी",      km: 23.52, theme: "slum" },
    { id: "ADH",  en: "Andheri",        mr: "अंधेरी",        hi: "अन्धेरी",        km: 21.83, major: true, theme: "commercial" },
    { id: "VLP",  en: "Vile Parle",     mr: "विलेपार्ले",     hi: "विले पार्ले",     km: 19.67, theme: "suburb" },
    { id: "STC",  en: "Santacruz",      mr: "सांताक्रुझ",     hi: "सांताक्रूज़",     km: 17.61, theme: "commercial" },
    { id: "KHAR", en: "Khar Road",      mr: "खार रोड",       hi: "खार रोड",        km: 16.29, theme: "commercial" },
    { id: "BA",   en: "Bandra",         mr: "वांद्रे",         hi: "बान्द्रा",        km: 14.66, major: true, theme: "creek" },
    { id: "MM",   en: "Mahim Junction", mr: "माहिम जंक्शन",   hi: "माहिम जंक्शन",   km: 12.93, theme: "slum" },
    { id: "MRU",  en: "Matunga Road",   mr: "माटुंगा रोड",    hi: "माटुंगा रोड",     km: 11.75, theme: "oldcity" },
    { id: "DDR",  en: "Dadar",          mr: "दादर",          hi: "दादर",           km: 10.17, major: true, theme: "oldcity" },
    { id: "PBHD", en: "Prabhadevi",     mr: "प्रभादेवी",       hi: "प्रभादेवी",        km: 8.98,  theme: "mills" },
    { id: "PL",   en: "Lower Parel",    mr: "लोअर परळ",      hi: "लोअर परेल",      km: 7.67,  theme: "mills" },
    { id: "MX",   en: "Mahalaxmi",      mr: "महालक्ष्मी",      hi: "महालक्ष्मी",       km: 5.95,  theme: "oldcity" },
    { id: "MMCT", en: "Mumbai Central", mr: "मुंबई सेंट्रल",    hi: "मुंबई सेंट्रल",     km: 4.48,  major: true, theme: "oldcity" },
    { id: "GTR",  en: "Grant Road",     mr: "ग्रँट रोड",       hi: "ग्रांट रोड",       km: 3.59,  theme: "oldcity" },
    { id: "CYR",  en: "Charni Road",    mr: "चर्नी रोड",      hi: "चर्नी रोड",       km: 2.21,  theme: "sea" },
    { id: "MEL",  en: "Marine Lines",   mr: "मरीन लाइन्स",    hi: "मरीन लाइन्स",     km: 1.30,  theme: "sea" },
    { id: "CCG",  en: "Churchgate",     mr: "चर्चगेट",        hi: "चर्चगेट",         km: 0,     major: true, theme: "oldcity", terminus: true },
    { id: "VR",   en: "Virar",          mr: "विरार",          hi: "विरार",           km: 60.2,  major: true, theme: "suburb", terminus: true }
  ];
  // Sort north -> south so indices read in travel order. (Vasai Road sits between
  // Nallasopara and Naigaon on the real line; keep that geographical order.)
  STATION_MASTER.sort(function (a, b) { return b.km - a.km; });

  const SLOW_STOP_IDS = ["BVI", "KILE", "MDD", "GMN", "RMAR", "JOS", "ADH", "VLP", "STC", "KHAR", "BA", "MM", "MRU", "DDR", "PBHD", "PL", "MX", "MMCT", "GTR", "CYR", "MEL", "CCG"];
  const FAST_STOP_IDS = ["BVI", "ADH", "BA", "DDR", "MMCT", "CCG"];
  const VIRAR_STOP_IDS = STATION_MASTER.map(function (s) { return s.id; });

  const MODES = [
    {
      id: "slow", badge: "SLOW LOCAL", name: "Borivali → Churchgate Slow", shortName: "Slow Local",
      from: "Borivali", to: "Churchgate", startKm: 33.98, endKm: 0, unitsPerKm: 64.7,
      baseSpeed: 11.4, rampSpeed: 6.4, turboSpeed: 4.4, tcDrain: 0.021, tcDrainRamp: 0.03,
      skyStart: 1.25, skyEnd: 4.55, rainKeys: [[0, 0], [0.12, 0], [0.18, 0.42], [0.24, 0.34], [0.3, 0], [0.56, 0], [0.62, 0.55], [0.7, 1], [0.78, 0.8], [0.84, 0], [1, 0]], rainScale: 1.1,
      stopIds: SLOW_STOP_IDS, order: 0, accent: "#f4c321",
      tagline: "All 22 stops. Sunset over the suburbs, a proper Dadar cloudburst and the classic roof run.",
      detail: "22 stops · 34.0 km · evening monsoon"
    },
    {
      id: "fast", badge: "FAST LOCAL", name: "Borivali → Churchgate Fast", shortName: "Fast Local",
      from: "Borivali", to: "Churchgate", startKm: 33.98, endKm: 0, unitsPerKm: 64.7,
      baseSpeed: 12.8, rampSpeed: 7.1, turboSpeed: 4.6, tcDrain: 0.026, tcDrainRamp: 0.031,
      skyStart: 0.85, skyEnd: 4.05, rainKeys: [[0, 0], [0.28, 0], [0.4, 0.35], [0.52, 0], [0.63, 0], [0.7, 0.85], [0.8, 0.6], [0.86, 0], [1, 0]], rainScale: 1.0,
      stopIds: FAST_STOP_IDS, order: 1, accent: "#5ab8ff",
      tagline: "Six halts, no mercy. Andheri, Bandra, Dadar, Mumbai Central — then Churchgate. Faster, meaner, fewer tea breaks.",
      detail: "6 halts · 34.0 km · golden hour sprint"
    },
    {
      id: "virar", badge: "VIRAR FULL LINE", name: "Virar → Churchgate Full Line", shortName: "Virar Full",
      from: "Virar", to: "Churchgate", startKm: 60.2, endKm: 0, unitsPerKm: 43.5,
      baseSpeed: 11.2, rampSpeed: 6.0, turboSpeed: 4.4, tcDrain: 0.019, tcDrainRamp: 0.026,
      skyStart: 0.1, skyEnd: 4.25, rainKeys: [[0, 0], [0.2, 0], [0.25, 0.3], [0.31, 0.15], [0.37, 0], [0.62, 0], [0.68, 0.5], [0.75, 0.9], [0.82, 0.5], [0.88, 0], [1, 0]], rainScale: 0.9,
      stopIds: VIRAR_STOP_IDS, order: 2, accent: "#8f7bff",
      tagline: "The marathon: Virar to Churchgate, all 29 stations, ~60 km of Western Line rooftops from morning to dusk.",
      detail: "29 stops · 60.2 km · full-day epic"
    }
  ];

  /* ---------------- Sky keyframes ---------------- */
  // Five-plus-one moods from bright morning to deep night.
  const SKY_KEYS = [
    { id: "morning", top: [40, 104, 186], mid: [118, 176, 224], low: [255, 218, 172], sun: [255, 246, 218], haze: [255, 210, 168], fog: [172, 190, 212], star: 0, dark: 0.0 },
    { id: "golden",  top: [42, 78, 152],  mid: [236, 128, 74],  low: [255, 190, 96],  sun: [255, 236, 170], haze: [255, 176, 104], fog: [208, 148, 118], star: 0, dark: 0.08 },
    { id: "evening", top: [30, 52, 122],  mid: [202, 80, 72],   low: [255, 143, 72],  sun: [255, 214, 140], haze: [255, 130, 86],  fog: [182, 108, 104], star: 0.05, dark: 0.18 },
    { id: "dusk",    top: [22, 34, 92],   mid: [124, 52, 92],   low: [238, 104, 88],  sun: [255, 170, 120], haze: [214, 94, 108],  fog: [122, 76, 112], star: 0.22, dark: 0.32 },
    { id: "twilight",top: [12, 19, 58],   mid: [46, 36, 88],    low: [150, 72, 96],   sun: [255, 140, 110], haze: [120, 74, 120],  fog: [74, 60, 106], star: 0.5, dark: 0.48 },
    { id: "night",   top: [6, 9, 30],     mid: [16, 22, 58],    low: [46, 42, 76],    sun: [220, 226, 255], haze: [44, 48, 96],   fog: [36, 40, 78], star: 0.85, dark: 0.64 }
  ];

  /* ---------------- Power-ups ---------------- */
  const POWERS = {
    chai:    { id: "chai",    label: "Chai Turbo",     short: "Chai Turbo",     icon: "🫖", color: "#ffb43a", duration: CHAI_TIME, hud: "ml-power-chai" },
    tiffin:  { id: "tiffin",  label: "Vada Pav Shield", short: "Vada Pav Shield", icon: "🥪", color: "#6fe3ff", duration: 0,        hud: "ml-power-shield" },
    umbrella:{ id: "umbrella",label: "Umbrella Glide", short: "Umbrella Glide", icon: "☔", color: "#74c7ff", duration: UMBRELLA_TIME, hud: "ml-power-umbrella" },
    magnet:  { id: "magnet",  label: "Ticket Magnet",  short: "Ticket Magnet",  icon: "🧲", color: "#ff6b8b", duration: MAGNET_TIME, hud: "ml-power-magnet" }
  };

  /* ---------------- Daily missions ---------------- */
  const DAILY_DEFS = [
    { id: "tickets", icon: "🎫", label: "Collect 30 tickets", target: 30, fmt: function (v) { return Math.floor(v) + "/30"; } },
    { id: "chai", icon: "🫖", label: "Drink 2 cutting chais", target: 2, fmt: function (v) { return Math.floor(v) + "/2"; } },
    { id: "distance", icon: "🛤️", label: "Cover 6.0 km today", target: 6.0, fmt: function (v) { return Math.min(6, v).toFixed(1) + "/6.0 km"; } },
    { id: "magnet", icon: "🧲", label: "Use 1 ticket magnet", target: 1, fmt: function (v) { return Math.min(1, Math.floor(v)) + "/1"; } }
  ];

  /* ---------------- Tutorial ---------------- */
  const TUT_STEPS = [
    { key: "lane", title: "Hop the tracks", text: "Press ← or → (or swipe left / right) to switch between the three train roofs. Gaps are staggered — sometimes changing track is quicker than jumping." },
    { key: "jump", title: "Leap the gaps", text: "Press ↑ / W / Space (or swipe up) to jump coupling gaps, AC units and crates. Release early for a shorter hop; hold in the air with the umbrella to glide." },
    { key: "slide", title: "Duck the gantries", text: "Press ↓ / S (or swipe down) to slide under the yellow roof gantries. Chai = turbo, vada pav = shield, umbrella = glide, magnet = ticket vacuum." }
  ];

  /* ---------------- Themes ---------------- */
  const THEMES = {
    suburb:     { hMin: 5.5, hMax: 11,  walls: ["#2b3450", "#333d5c", "#3c3650", "#3f4a6c"], tower: 0.12, tree: 0.55, hoardings: 0.3 },
    commercial: { hMin: 8,   hMax: 22,  walls: ["#232f52", "#2c3a63", "#343258", "#1f3a5e"], tower: 0.58, tree: 0.2,  hoardings: 0.45 },
    slum:       { hMin: 2.6, hMax: 5.6, walls: ["#3a2f3c", "#42333b", "#34303f", "#4a3b3a"], tower: 0.02, tree: 0.2,  hoardings: 0.28 },
    oldcity:    { hMin: 5,   hMax: 13,  walls: ["#333047", "#3b354e", "#2e334b", "#443a52"], tower: 0.22, tree: 0.32, hoardings: 0.4 },
    mills:      { hMin: 4,   hMax: 10,  walls: ["#3c3346", "#453748", "#333247", "#3f3440"], tower: 0.34, tree: 0.28, hoardings: 0.38, chimney: 0.5 },
    creek:      { hMin: 4,   hMax: 10,  walls: ["#2b3654", "#343f60", "#2f3b58", "#33405e"], tower: 0.36, tree: 0.45, hoardings: 0.25, water: true },
    sea:        { hMin: 3.6, hMax: 9,   walls: ["#2c3757", "#374262", "#2d3752", "#3a4566"], tower: 0.22, tree: 0.45, hoardings: 0.3, water: true }
  };

  /* ---------------- Mode helpers ---------------- */
  function modeById(id) {
    for (let i = 0; i < MODES.length; i++) if (MODES[i].id === id) return MODES[i];
    return MODES[0];
  }
  function buildMode(modeOrId) {
    const mode = typeof modeOrId === "string" ? modeById(modeOrId) : modeOrId;
    const unitsPerKm = mode.unitsPerKm;
    const totalKm = mode.startKm - mode.endKm;
    const routeZ = totalKm * unitsPerKm;
    const stopSet = {};
    mode.stopIds.forEach(function (id) { stopSet[id] = true; });
    const stations = [];
    // Master is already sorted north -> south; select those between start and end.
    STATION_MASTER.forEach(function (raw, masterIdx) {
      if (raw.km > mode.startKm + 1e-6 || raw.km < mode.endKm - 1e-6) return;
      const z = (mode.startKm - raw.km) * unitsPerKm;
      const copy = {};
      for (const k in raw) copy[k] = raw[k];
      copy.masterIdx = masterIdx;
      copy.z = z;
      copy.p = routeZ > 0 ? z / routeZ : 0;
      copy.isStop = !!stopSet[raw.id];
      stations.push(copy);
    });
    stations.sort(function (a, b) { return a.z - b.z; });
    const stops = stations.filter(function (s) { return s.isStop; });
    stops.forEach(function (s, i) { s.stopIdx = i; });
    // stopIndex -> station map
    const stopStations = stops;
    return {
      mode: mode, stations: stations, stops: stopStations, passStations: stations.filter(function (s) { return !s.isStop; }),
      totalKm: totalKm, unitsPerKm: unitsPerKm, routeZ: routeZ, startZ: 0,
      from: stops[0] || stations[0], to: stops[stops.length - 1] || stations[stations.length - 1]
    };
  }

  function gapCenter(lane, k) {
    return GAP_START + GAP_PHASES[lane] + k * COACH_LEN;
  }
  function nearestGap(lane, z) {
    const base = GAP_START + GAP_PHASES[lane];
    const k = Math.round((z - base) / COACH_LEN);
    const center = base + k * COACH_LEN;
    return { center: center, dist: Math.abs(z - center), k: k };
  }
  function coachCenter(lane, k) {
    // Coach k sits between gap k and gap k+1 on that lane's train.
    return gapCenter(lane, k) + GAP_HALF + (COACH_LEN - GAP_HALF * 2) / 2;
  }
  const COACH_BODY_LEN = COACH_LEN - GAP_HALF * 2;
  function nearAnyGap(z, margin) {
    for (let lane = 0; lane < 3; lane++) {
      if (nearestGap(lane, z).dist < margin) return true;
    }
    return false;
  }

  /* ---------------- Stats / unlocks ---------------- */
  function defaultStats() {
    return { runs: 0, bestScore: 0, bestKm: 0, completed: 0, coins: 0, bestCombo: 0, catches: 0, modes: {} };
  }
  function mergeStats(raw) {
    const base = defaultStats();
    if (raw && typeof raw === "object") {
      for (const k in base) {
        if (k === "modes") continue;
        if (typeof raw[k] === "number" && isFinite(raw[k])) base[k] = raw[k];
      }
      if (raw.modes && typeof raw.modes === "object") {
        MODES.forEach(function (m) {
          const rm = raw.modes[m.id];
          if (!rm || typeof rm !== "object") return;
          base.modes[m.id] = {
            runs: Math.max(0, Number(rm.runs) || 0),
            bestScore: Math.max(0, Number(rm.bestScore) || 0),
            bestKm: Math.max(0, Number(rm.bestKm) || 0),
            completed: Math.max(0, Number(rm.completed) || 0)
          };
        });
      }
    }
    return base;
  }
  function modeStats(stats, modeId) {
    const s = stats && stats.modes ? stats.modes[modeId] : null;
    return s || { runs: 0, bestScore: 0, bestKm: 0, completed: 0 };
  }
  function unlockProgress(ch, stats) {
    const u = ch.unlock;
    if (!u) return { unlocked: true, have: 1, need: 1, pct: 1 };
    let have = 0;
    if (u.type === "bestKm") have = Number(stats.bestKm) || 0;
    else if (u.type === "bestScore") have = Number(stats.bestScore) || 0;
    else if (u.type === "completed") have = Number(stats.completed) || 0;
    else if (u.type === "totalTickets") have = Number(stats.coins) || 0;
    const unlocked = have >= u.value;
    return { unlocked: unlocked, have: have, need: u.value, pct: Math.max(0, Math.min(1, have / u.value)) };
  }
  function isUnlocked(idx, stats) {
    const ch = CHARACTERS[idx];
    if (!ch) return false;
    return unlockProgress(ch, stats || defaultStats()).unlocked;
  }
  function unlockText(ch) {
    return ch.unlockText;
  }

  /* ---------------- Daily helpers ---------------- */
  function todayKey(d) {
    d = d || new Date();
    return d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0");
  }
  function defaultDaily(d) {
    return { date: todayKey(d), progress: { tickets: 0, chai: 0, distance: 0, magnet: 0 }, rewarded: {} };
  }
  function normalizeDaily(raw, d) {
    const base = defaultDaily(d);
    if (!raw || typeof raw !== "object" || raw.date !== base.date) return base;
    const p = raw.progress && typeof raw.progress === "object" ? raw.progress : {};
    for (const k in base.progress) {
      const v = Number(p[k]);
      if (isFinite(v) && v > 0) base.progress[k] = k === "distance" ? Math.round(v * 100) / 100 : Math.floor(v);
    }
    if (raw.rewarded && typeof raw.rewarded === "object") {
      for (const k in base.progress) if (raw.rewarded[k]) base.rewarded[k] = true;
    }
    return base;
  }
  function dailyPct(def, daily) {
    const v = (daily && daily.progress && daily.progress[def.id]) || 0;
    return Math.max(0, Math.min(1, v / def.target));
  }

  /* ---------------- Sections & small helpers ---------------- */
  function sectionForKm(km) {
    if (km > 56) return { en: "VIRAR – NALLASOPARA", code: "SECTION 01" };
    if (km > 47) return { en: "VASAI ROAD – NAIGAON", code: "SECTION 02" };
    if (km > 38) return { en: "BHAYANDAR – MIRA ROAD", code: "SECTION 03" };
    if (km > 31.5) return { en: "DAHISAR – BORIVALI", code: "SECTION 04" };
    if (km > 24) return { en: "KANDIVALI – GOREGAON", code: "SECTION 05" };
    if (km > 18) return { en: "RAM MANDIR – ANDHERI", code: "SECTION 06" };
    if (km > 13) return { en: "VILE PARLE – BANDRA", code: "SECTION 07" };
    if (km > 8) return { en: "MAHIM – DADAR – PRABHADEVI", code: "SECTION 08" };
    if (km > 3.5) return { en: "LOWER PAREL – MUMBAI CENTRAL", code: "SECTION 09" };
    return { en: "GRANT ROAD – CHURCHGATE", code: "SECTION 10" };
  }
  function themeForKm(km, stations) {
    // Use the station just passed (north of the current km) for zone theming.
    let best = null;
    for (let i = 0; i < stations.length; i++) {
      const s = stations[i];
      if (s.km >= km - 0.001) { if (!best || s.km < best.km) best = s; }
    }
    if (!best) best = stations[stations.length - 1];
    return THEMES[best.theme] || THEMES.suburb;
  }
  function interpKeys(keys, p) {
    if (p <= keys[0][0]) return keys[0][1];
    for (let i = 1; i < keys.length; i++) {
      if (p <= keys[i][0]) {
        const a = keys[i - 1], b = keys[i];
        const t = (p - a[0]) / Math.max(1e-6, b[0] - a[0]);
        return a[1] + (b[1] - a[1]) * t;
      }
    }
    return keys[keys.length - 1][1];
  }
  function hash2(a, b) {
    let h = (a * 374761393 + b * 668265263) | 0;
    h = (h ^ (h >>> 13)) * 1274126177 | 0;
    return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
  }
  function skyAt(t) {
    const i = Math.max(0, Math.min(SKY_KEYS.length - 2, Math.floor(t)));
    const f = Math.max(0, Math.min(1, t - i));
    const a = SKY_KEYS[i], b = SKY_KEYS[i + 1];
    function mix(c1, c2) { return [c1[0] + (c2[0] - c1[0]) * f, c1[1] + (c2[1] - c1[1]) * f, c1[2] + (c2[2] - c1[2]) * f]; }
    return { top: mix(a.top, b.top), mid: mix(a.mid, b.mid), low: mix(a.low, b.low), sun: mix(a.sun, b.sun), haze: mix(a.haze, b.haze), fog: mix(a.fog, b.fog), star: a.star + (b.star - a.star) * f, dark: a.dark + (b.dark - a.dark) * f };
  }

  return {
    COACH_LEN: COACH_LEN, COACH_BODY_LEN: COACH_BODY_LEN, GAP_HALF: GAP_HALF, GAP_START: GAP_START, GAP_PHASES: GAP_PHASES,
    LANES: LANES, ROOF_HALF: ROOF_HALF, TRAIN_HALF: TRAIN_HALF, TRACK_OUTER: TRACK_OUTER, PLATFORM_X: PLATFORM_X,
    RAIL_Y: RAIL_Y, GROUND_Y: GROUND_Y, MAX_GAP: MAX_GAP, START_GAP: START_GAP, CATCH_GAP: CATCH_GAP,
    GRAVITY: GRAVITY, JUMP_V: JUMP_V, SLIDE_TIME: SLIDE_TIME, TC_PER_M: TC_PER_M,
    UMBRELLA_TIME: UMBRELLA_TIME, CHAI_TIME: CHAI_TIME, MAGNET_TIME: MAGNET_TIME,
    KEYS: KEYS, CHARACTERS: CHARACTERS, STATION_MASTER: STATION_MASTER, MODES: MODES, SKY_KEYS: SKY_KEYS,
    POWERS: POWERS, DAILY_DEFS: DAILY_DEFS, TUT_STEPS: TUT_STEPS, THEMES: THEMES,
    modeById: modeById, buildMode: buildMode, gapCenter: gapCenter, nearestGap: nearestGap, coachCenter: coachCenter,
    nearAnyGap: nearAnyGap, defaultStats: defaultStats, mergeStats: mergeStats, modeStats: modeStats,
    unlockProgress: unlockProgress, isUnlocked: isUnlocked, unlockText: unlockText,
    todayKey: todayKey, defaultDaily: defaultDaily, normalizeDaily: normalizeDaily, dailyPct: dailyPct,
    sectionForKm: sectionForKm, themeForKm: themeForKm, interpKeys: interpKeys, hash2: hash2, skyAt: skyAt
  };
});
