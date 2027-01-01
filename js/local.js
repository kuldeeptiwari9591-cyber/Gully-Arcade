/* Gully Arcade — Game 2: Mumbai Local (original rooftop runner) */
(function () {
  "use strict";
  const A = window.Arcade;
  const TAU = Math.PI * 2;
  const $ = A.$;

  /* ---------------- World constants ---------------- */
  const COACH_LEN = 30;          // world units per coach
  const GAP_HALF = 1.15;         // half-width of the coupling gap between coaches
  const LANES = [-1.7, 0, 1.7];
  const ROOF_HALF = 2.95;
  const UNIT_PER_KM = 64.7;      // compressed world scale -> full run ~2.5 min
  const TOTAL_KM = 33.98;
  const ROUTE_Z = TOTAL_KM * UNIT_PER_KM; // ~2198 world units
  const MAX_GAP = 4.2;
  const START_GAP = 4.0;
  const CATCH_GAP = 0.62;
  const GRAVITY = 25.5;
  const JUMP_V = 8.7;
  const SLIDE_TIME = 0.62;
  const TC_PER_M = 1.55;         // world units behind player per metre of TC gap
  const UMBRELLA_TIME = 9.0;
  const TUT_KEY = "ga-ml-tutorial-v1";
  const DAILY_KEY = "ga-ml-daily-v1";
  const QUALITY_KEY = "ga-ml-quality";
  const DAILY_DEFS = [
    { id: "tickets", icon: "🎫", label: "Collect 30 tickets", target: 30, fmt: function (v) { return Math.floor(v) + "/30"; } },
    { id: "chai", icon: "🫖", label: "Drink 2 cutting chais", target: 2, fmt: function (v) { return Math.floor(v) + "/2"; } },
    { id: "distance", icon: "🛤️", label: "Cover 6.0 km today", target: 6.0, fmt: function (v) { return Math.min(6, v).toFixed(1) + "/6.0 km"; } }
  ];

  const STATIONS = [
    { id: "BVI",  en: "Borivali",       mr: "बोरीवली",      hi: "बोरीवली",       km: 33.98, major: true,  theme: "suburb" },
    { id: "KILE", en: "Kandivali",      mr: "कांदिवली",     hi: "कांदिवली",      km: 31.22, theme: "suburb" },
    { id: "MDD",  en: "Malad",          mr: "मालाड",        hi: "मालाड",         km: 29.32, theme: "commercial" },
    { id: "GMN",  en: "Goregaon",       mr: "गोरेगाव",      hi: "गोरेगांव",      km: 26.90, theme: "suburb" },
    { id: "RMAR", en: "Ram Mandir",     mr: "राम मंदिर",    hi: "राम मंदिर",     km: 25.00, theme: "slum" },
    { id: "JOS",  en: "Jogeshwari",     mr: "जोगेश्वरी",     hi: "जोगेश्वरी",      km: 23.52, theme: "slum" },
    { id: "ADH",  en: "Andheri",        mr: "अंधेरी",        hi: "अन्धेरी",        km: 21.83, major: true,  theme: "commercial" },
    { id: "VLP",  en: "Vile Parle",     mr: "विलेपार्ले",     hi: "विले पार्ले",     km: 19.67, theme: "suburb" },
    { id: "STC",  en: "Santacruz",      mr: "सांताक्रुझ",     hi: "सांताक्रूज़",     km: 17.61, theme: "commercial" },
    { id: "KHAR", en: "Khar Road",      mr: "खार रोड",      hi: "खार रोड",       km: 16.29, theme: "commercial" },
    { id: "BA",   en: "Bandra",         mr: "वांद्रे",        hi: "बान्द्रा",        km: 14.66, major: true,  theme: "creek" },
    { id: "MM",   en: "Mahim Junction", mr: "माहिम जंक्शन",  hi: "माहिम जंक्शन",  km: 12.93, theme: "slum" },
    { id: "MRU",  en: "Matunga Road",   mr: "माटुंगा रोड",   hi: "माटुंगा रोड",    km: 11.75, theme: "oldcity" },
    { id: "DDR",  en: "Dadar",          mr: "दादर",         hi: "दादर",          km: 10.17, major: true,  theme: "oldcity" },
    { id: "PBHD", en: "Prabhadevi",     mr: "प्रभादेवी",      hi: "प्रभादेवी",       km: 8.98,  theme: "mills" },
    { id: "PL",   en: "Lower Parel",    mr: "लोअर परळ",     hi: "लोअर परेल",     km: 7.67,  theme: "mills" },
    { id: "MX",   en: "Mahalaxmi",      mr: "महालक्ष्मी",     hi: "महालक्ष्मी",      km: 5.95,  theme: "oldcity" },
    { id: "MMCT", en: "Mumbai Central", mr: "मुंबई सेंट्रल",   hi: "मुंबई सेंट्रल",    km: 4.48, major: true,  theme: "oldcity" },
    { id: "GTR",  en: "Grant Road",     mr: "ग्रँट रोड",      hi: "ग्रांट रोड",      km: 3.59,  theme: "oldcity" },
    { id: "CYR",  en: "Charni Road",    mr: "चर्नी रोड",      hi: "चर्नी रोड",       km: 2.21,  theme: "sea" },
    { id: "MEL",  en: "Marine Lines",   mr: "मरीन लाइन्स",   hi: "मरीन लाइन्स",    km: 1.30,  theme: "sea" },
    { id: "CCG",  en: "Churchgate",     mr: "चर्चगेट",       hi: "चर्चगेट",        km: 0,    major: true, theme: "oldcity", terminus: true }
  ];
  STATIONS.forEach(function (s) {
    s.z = (TOTAL_KM - s.km) * UNIT_PER_KM;
    s.p = s.z / ROUTE_Z;
  });

  // Evening timeline keyframes (progress 0..1 -> sky index 0..4)
  const TOD_KEYS = [
    [0, 0.35], [STATIONS[3].p, 0.8], [STATIONS[6].p, 1.15], [STATIONS[9].p, 1.75],
    [STATIONS[10].p, 2.0], [STATIONS[12].p, 2.25], [STATIONS[13].p, 2.7],
    [STATIONS[15].p, 3.1], [STATIONS[17].p, 3.6], [STATIONS[19].p, 3.8], [1, 4.0]
  ];
  // Two passing showers: a light one through the western suburbs, then the
  // heavy monsoon cloudburst around Dadar -> Lower Parel -> Mumbai Central.
  const RAIN_KEYS = [
    [0, 0], [0.13, 0], [0.19, 0.42], [0.24, 0.34], [0.31, 0],
    [STATIONS[13].p, 0], [STATIONS[14].p, 0.55], [STATIONS[15].p, 1],
    [STATIONS[16].p, 0.8], [STATIONS[17].p, 0], [1, 0]
  ];

  const SKY_KEYS = [
    { top: [42, 78, 152],  mid: [236, 128, 74],  low: [255, 190, 96],  sun: [255, 236, 170], haze: [255, 176, 104], star: 0,    dark: 0.0 },
    { top: [30, 52, 122],  mid: [202, 80, 72],   low: [255, 143, 72],  sun: [255, 214, 140], haze: [255, 130, 86],  star: 0.05, dark: 0.12 },
    { top: [22, 34, 92],   mid: [124, 52, 92],   low: [238, 104, 88],  sun: [255, 170, 120], haze: [214, 94, 108],  star: 0.22, dark: 0.28 },
    { top: [12, 19, 58],   mid: [46, 36, 88],    low: [150, 72, 96],   sun: [255, 140, 110], haze: [120, 74, 120],  star: 0.5,  dark: 0.46 },
    { top: [6, 9, 30],     mid: [16, 22, 58],    low: [46, 42, 76],    sun: [220, 226, 255], haze: [44, 48, 96],    star: 0.85, dark: 0.62 }
  ];

  const SKINS = [
    { id: "student",   name: "Student",   shirt: "#e07a1f", shirtHi: "#f6a23f", sleeve: "#b95a12", pants: "#171c2b", cap: "#10131f", accent: "#ffd23f", hair: "#101014", unlock: "" },
    { id: "dabbawala", name: "Dabbawala", shirt: "#f0e9d6", shirtHi: "#fffaf0", sleeve: "#ded4bb", pants: "#e6dec9", cap: "#f7f2e6", accent: "#2f8f5b", hair: "#101014", unlock: "Run 5 km in one go" },
    { id: "office",    name: "Office",    shirt: "#dce8f6", shirtHi: "#f4f9ff", sleeve: "#bdd1e8", pants: "#202b45", cap: "#1a2440", accent: "#2b64d8", hair: "#101014", unlock: "Score 4,000 in one run" }
  ];

  const C = {
    roof: "#7f8aa3", roofDark: "#4f5871", roofLight: "#b8c2d6", seam: "#39415a",
    void: "#0b0d18", ballast: "#2a2230", rail: "#94a0b8", grass: "#1c2236",
    pole: "#1c1d2a", wire: "rgba(14,15,24,.82)",
    ac: "#d8dde6", crate: "#b06a34", gantry: "#f2b21b", gantryDark: "#14172a"
  };

  /* ---------------- DOM ---------------- */
  const canvas = $("ml-canvas");
  const el = {
    loading: $("ml-loading"), loadBar: $("ml-load-bar"), loadText: $("ml-load-text"),
    hud: $("ml-hud"), overlay: $("ml-overlay"), menu: $("ml-menu"), body: $("ml-menu-body"),
    pause: $("ml-pause"), toast: $("ml-toast"), toastKick: $("ml-toast-kicker"),
    toastMain: $("ml-toast-main"), toastLocal: $("ml-toast-local"),
    pop: $("ml-pop"), combo: $("ml-combo"), comboNum: $("ml-combo-num"),
    nextStation: $("ml-next-station"), nextLocal: $("ml-next-local"), score: $("ml-score"),
    from: $("ml-from-station"), distLabel: $("ml-dist-label"), to: $("ml-to-station"),
    lineFill: $("ml-line-fill"), lineTrain: $("ml-line-train"), stops: $("ml-line-stops"),
    tcMeter: $("ml-tc-meter"), tcText: $("ml-tc-text"), tcFill: $("ml-tc-bar-fill"), tcWarn: $("ml-tc-warn"),
    powerShield: $("ml-power-shield"), powerUmbrella: $("ml-power-umbrella"), powerChai: $("ml-power-chai"),
    back: $("ml-back"), mute: $("ml-mute"), fullscreen: $("ml-fullscreen"), pauseBtn: $("ml-pause-btn"),
    resume: $("ml-resume"), restart: $("ml-restart"), quit: $("ml-quit"),
    tLeft: $("ml-t-left"), tRight: $("ml-t-right"), tUp: $("ml-t-up"), tDown: $("ml-t-down"),
    tutorial: $("ml-tutorial"), tutStep: $("ml-tut-step"), tutTitle: $("ml-tut-title"), tutText: $("ml-tut-text"),
    tutDots: $("ml-tut-dots"), tutSkip: $("ml-tut-skip")
  };
  let ctx = null, CW = 0, CH = 0, DPR = 1;

  /* ---------------- State ---------------- */
  const STATS_KEY = "ga-ml-stats";
  const SKIN_KEY = "ga-ml-skin";
  function defaultStats() { return { runs: 0, bestScore: 0, bestKm: 0, completed: 0, coins: 0, bestCombo: 0, catches: 0 }; }
  function loadStats() {
    const s = A.storeGet(STATS_KEY, null);
    const base = defaultStats();
    if (s && typeof s === "object") {
      for (const k in base) if (typeof s[k] === "number" && isFinite(s[k])) base[k] = s[k];
    }
    return base;
  }
  let stats = loadStats();

  function todayKey() {
    const d = new Date();
    return d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0");
  }
  function defaultDaily() {
    return { date: todayKey(), progress: { tickets: 0, chai: 0, distance: 0 }, rewarded: {} };
  }
  function loadDaily() {
    const base = defaultDaily();
    const d = A.storeGet(DAILY_KEY, null);
    if (!d || typeof d !== "object" || d.date !== base.date) return base;
    const p = d.progress && typeof d.progress === "object" ? d.progress : {};
    for (const k in base.progress) {
      const v = Number(p[k]);
      if (isFinite(v) && v > 0) base.progress[k] = k === "distance" ? Math.round(v * 100) / 100 : Math.floor(v);
    }
    if (d.rewarded && typeof d.rewarded === "object") {
      for (const k in base.progress) if (d.rewarded[k]) base.rewarded[k] = true;
    }
    return base;
  }
  function saveDaily(d) { A.storeSet(DAILY_KEY, d); }
  function dailyPct(def, daily) { return clamp((daily.progress[def.id] || 0) / def.target, 0, 1); }

  function detectLowSpec() {
    try {
      if (!A.isTouch) return false;
      const small = Math.min(window.innerWidth || 9999, window.innerHeight || 9999) < 700;
      const mem = Number(navigator.deviceMemory) || 8;
      const cores = Number(navigator.hardwareConcurrency) || 8;
      return small || mem <= 4 || cores <= 4;
    } catch (e) { return false; }
  }
  function resolveLowGfx() {
    const pref = A.storeGet(QUALITY_KEY, "auto");
    if (pref === "low") return true;
    if (pref === "high") return false;
    return detectLowSpec();
  }
  function applyLowGfxClass() {
    const scr = $("local");
    if (scr) scr.classList.toggle("low-fx", !!S.lowGfx);
  }

  const S = {
    phase: "menu", open: false, raf: 0, lastTs: 0, wasOpen: false, loadTimer: 0, loadP: 0, loaded: false,
    playerZ: 4, prevZ: 4, laneIdx: 1, x: 0, y: 0, vy: 0, xV: 0, onGround: true,
    slideT: 0, sliding: false, runT: 0, stepT: 0, lean: 0, slideTilt: 0,
    jumpT: 0, jumpHeld: false, jumpBuf: 0, slideBuf: 0, coyote: 0,
    speed: 0, turboT: 0, shield: false, shieldT: 0, gap: START_GAP,
    combo: 0, comboT: 0, maxCombo: 0, coins: 0, score: 0, bonusScore: 0, distPts: 0,
    nextStation: 1, elapsed: 0, shake: 0, flash: 0, flashColor: "255,255,255",
    hitFlash: 0, invulnT: 0, stumbleT: 0, caughtT: 0, finishT: 0, countT: 0, countShown: 0,
    rain: 0, rainLoud: false, rainTick: 0, tod: 0,
    w: { rain: 0, wet: 0, cloud: 0.22, wind: 0.15, boltT: 0, boltSeed: 1, nextBolt: 2.5, thunderT: 0, flash: 0, rainPop: false },
    cine: { intro: 0, title: 0, caught: 0, finish: 0 },
    meme: { nearCd: 0, slapCd: 0, caughtPlayed: false },
    entities: [], parts: [], floats: [], nextRowZ: 40, nextSpecialZ: 55, genZ: 40, seed: 1,
    cam: { x: 0, bob: 0, tilt: 0, roll: 0 }, skinIdx: 0, result: null,
    skylineSeed: 1, pausedFrom: null, toastTimer: 0, popTimer: 0,
    hud: { score: -1, station: -1, km: -1, tcTxt: "", tcCls: "", tcW: -1, shield: null, umbrella: null, turbo: null, combo: -1, prog: -1 },
    keys: {}, swipe: null, runId: 0, finished: false, stationFx: [], nextHintShown: false,
    lowGfx: false, umbrellaT: 0, gliding: false, chaiDrinks: 0, hornT: 5.5, menuNotice: "",
    tutorial: { active: false, step: 0, doneMask: 0, pending: false, auto: false }, speechT: 0
  };

  /* ---------------- Small helpers ---------------- */
  function rr(c, x, y, w, h, r) { A.roundRect(c, x, y, w, h, r); }
  function circ(c, x, y, r) { c.beginPath(); c.arc(x, y, r, 0, TAU); }
  function lerp(a, b, t) { return a + (b - a) * t; }
  function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }
  function smooth(t) { t = clamp(t, 0, 1); return t * t * (3 - 2 * t); }
  function lerp3(a, b, t) { return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t]; }
  function rgb(c, a) { return "rgb(" + (c[0] | 0) + "," + (c[1] | 0) + "," + (c[2] | 0) + ")"; }
  function rgba(c, a) { return "rgba(" + (c[0] | 0) + "," + (c[1] | 0) + "," + (c[2] | 0) + "," + a + ")"; }
  function makeRng(seed) {
    let s = (seed >>> 0) || 1;
    return function () { s ^= s << 13; s ^= s >>> 17; s ^= s << 5; s >>>= 0; return s / 4294967296; };
  }
  function hash2(a, b) {
    let h = (a * 374761393 + b * 668265263) | 0;
    h = (h ^ (h >>> 13)) * 1274126177 | 0;
    return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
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
  function skyAt(t) {
    const i = clamp(Math.floor(t), 0, 3), f = clamp(t - i, 0, 1), a = SKY_KEYS[i], b = SKY_KEYS[i + 1];
    return {
      top: lerp3(a.top, b.top, f), mid: lerp3(a.mid, b.mid, f), low: lerp3(a.low, b.low, f),
      sun: lerp3(a.sun, b.sun, f), haze: lerp3(a.haze, b.haze, f),
      star: lerp(a.star, b.star, f), dark: lerp(a.dark, b.dark, f)
    };
  }
  function progress() { return clamp(S.playerZ / ROUTE_Z, 0, 1); }
  function kmDone() { return clamp(S.playerZ / UNIT_PER_KM, 0, TOTAL_KM); }

  /* ---------------- Audio helpers ---------------- */
  function sfx(name, opts) { if (window.ArcadeAudio) window.ArcadeAudio.sfx(name, opts); }
  function audio() { return window.ArcadeAudio || null; }
  function playClip(name, opts) {
    const au = audio();
    if (au && au.playClip) return au.playClip(name, opts);
    return false;
  }
  function stopClip(name) {
    const au = audio();
    if (au && au.stopClip) au.stopClip(name);
  }
  function playSlap() {
    if (!S.meme) return;
    if (S.meme.slapCd > 0) return;
    S.meme.slapCd = 4.2;
    playClip("slap", { volume: 0.52 });
  }

  /* ---------------- HUD helpers ---------------- */
  function showToast(kicker, main, local, hold) {
    if (!el.toast) return;
    el.toastKick.textContent = kicker || "";
    el.toastMain.textContent = main || "";
    el.toastLocal.textContent = local || "";
    el.toast.classList.add("show");
    S.toastTimer = hold || 2.0;
  }
  function hideToast() { if (el.toast) el.toast.classList.remove("show"); S.toastTimer = 0; }
  function pop(text, cls) {
    if (!el.pop) return;
    el.pop.textContent = text;
    el.pop.className = "ml-pop" + (cls ? " " + cls : "");
    void el.pop.offsetWidth;
    el.pop.classList.add("show");
    clearTimeout(S.popTimer);
    S.popTimer = setTimeout(function () { el.pop.classList.remove("show"); }, 950);
  }
  function setCombo(n) {
    if (n >= 2) {
      if (el.combo.hidden) el.combo.hidden = false;
      if (S.hud.combo !== n) { S.hud.combo = n; el.comboNum.textContent = "x" + n; }
    } else if (!el.combo.hidden) {
      el.combo.hidden = true; S.hud.combo = -1;
    }
  }
  function resetHudCache() {
    S.hud = { score: -1, station: -1, km: -1, tcTxt: "", tcCls: "", tcW: -1, shield: null, turbo: null, combo: -1, prog: -1 };
    if (el.combo) el.combo.hidden = true;
  }
  function buildStops() {
    if (!el.stops) return;
    let html = "";
    for (let i = 0; i < STATIONS.length; i++) {
      const s = STATIONS[i];
      html += '<i class="ml-stop-dot" data-stop="' + i + '" style="left:' + (s.p * 100).toFixed(2) + '%"></i>';
    }
    el.stops.innerHTML = html;
    S.stopDots = Array.prototype.slice.call(el.stops.querySelectorAll(".ml-stop-dot"));
  }
  function updateHud(force) {
    const H = S.hud, p = progress(), km = kmDone();
    const si = clamp(S.nextStation, 0, STATIONS.length - 1), st = STATIONS[si];
    if (force || H.station !== si) {
      H.station = si;
      el.nextStation.textContent = st.en;
      el.nextLocal.textContent = st.mr + " · " + st.hi;
    }
    const sc = Math.floor(S.score);
    if (force || H.score !== sc) { H.score = sc; el.score.textContent = A.pad(sc, 6); }
    if (force || Math.abs(H.km - km) > 0.02) {
      H.km = km;
      el.distLabel.textContent = km.toFixed(1) + " / " + TOTAL_KM.toFixed(1) + " km";
      const pw = (p * 100).toFixed(2) + "%";
      el.lineFill.style.width = pw;
      el.lineTrain.style.left = pw;
    }
    if (force || Math.abs(H.prog - p) > 0.001) {
      H.prog = p;
      if (S.stopDots) {
        for (let i = 0; i < S.stopDots.length; i++) {
          const d = S.stopDots[i];
          d.classList.toggle("passed", i < si);
          d.classList.toggle("current", i === si);
        }
      }
    }
    // ticket checker meter
    const gw = clamp(S.gap / MAX_GAP, 0, 1) * 100;
    const cls = S.gap < 1.55 ? "danger" : (S.gap > 3.15 ? "safe" : "");
    let txt;
    if (S.gap < 1.55) txt = S.gap.toFixed(1) + " m — RIGHT THERE!";
    else if (S.gap < 2.6) txt = S.gap.toFixed(1) + " m — closing in";
    else txt = S.gap.toFixed(1) + " m behind";
    if (force || H.tcTxt !== txt) { H.tcTxt = txt; el.tcText.textContent = txt; }
    if (force || H.tcCls !== cls) { H.tcCls = cls; el.tcMeter.classList.toggle("danger", cls === "danger"); el.tcMeter.classList.toggle("safe", cls === "safe"); }
    if (force || Math.abs(H.tcW - gw) > 0.6) { H.tcW = gw; el.tcFill.style.width = gw.toFixed(1) + "%"; }
    // power badges
    if (force || H.shield !== S.shield) { H.shield = S.shield; el.powerShield.hidden = !S.shield; }
    const umbOn = S.umbrellaT > 0;
    if (force || H.umbrella !== umbOn) { H.umbrella = umbOn; el.powerUmbrella.hidden = !umbOn; }
    if (umbOn) {
      const ub = el.powerUmbrella.querySelector("b");
      const ut = (S.gliding ? "Gliding! " : "Umbrella glide ") + Math.ceil(S.umbrellaT) + "s";
      if (ub && ub.textContent !== ut) ub.textContent = ut;
    }
    const chai = S.turboT > 0;
    if (force || H.turbo !== chai) {
      H.turbo = chai;
      el.powerChai.hidden = !chai;
      el.powerChai.querySelector("b").textContent = chai ? "Chai turbo " + S.turboT.toFixed(1) + "s" : "Chai turbo";
      const scr = $("local"); if (scr) scr.classList.toggle("turbo", chai);
    } else if (chai) {
      const bob = el.powerChai.querySelector("b");
      const t = "Chai turbo " + S.turboT.toFixed(1) + "s";
      if (bob && bob.textContent !== t) bob.textContent = t;
    }
    setCombo(S.combo);
  }

  /* ---------------- Menu / Results markup ---------------- */
  function isSkinUnlocked(i) {
    const sk = SKINS[i];
    if (!sk) return false;
    if (!sk.unlock) return true;
    stats = stats || loadStats();
    if (sk.id === "dabbawala") return (stats.bestKm || 0) >= 5;
    if (sk.id === "office") return (stats.bestScore || 0) >= 4000;
    return true;
  }
  function safeSkinIdx() {
    const i = clamp(A.storeGet(SKIN_KEY, 0) | 0, 0, SKINS.length - 1);
    return isSkinUnlocked(i) ? i : 0;
  }
  function waShareUrl(text) {
    let href = "";
    try { if (window.location && window.location.href) href = String(window.location.href).split("#")[0]; } catch (e) { /* ignore */ }
    return "https://wa.me/?text=" + encodeURIComponent(text + (href ? " " + href : ""));
  }
  function dailyPanelHtml() {
    const daily = loadDaily();
    const rows = DAILY_DEFS.map(function (def) {
      const v = daily.progress[def.id] || 0;
      const pct = Math.round(dailyPct(def, daily) * 100);
      const done = v >= def.target;
      return '<div class="ml-daily-row' + (done ? " done" : "") + '">' +
        '<span class="ico" aria-hidden="true">' + def.icon + "</span>" +
        '<div class="ml-daily-info"><span>' + def.label + "<em>" + def.fmt(Math.min(v, def.target)) + "</em></span>" +
        '<div class="ml-daily-bar"><i style="width:' + pct + '%"></i></div></div>' +
        '<span class="ml-daily-check" aria-hidden="true">' + (done ? "✓" : "") + "</span></div>";
    }).join("");
    return '<div class="ml-daily" aria-label="Daily missions"><div class="ml-daily-head"><b>DAILY MISSIONS</b><small>resets at midnight</small></div>' +
      '<div class="ml-daily-list">' + rows + "</div></div>";
  }
  function skinSwatches() {
    return SKINS.map(function (s, i) {
      const locked = !isSkinUnlocked(i);
      return '<button type="button" class="ml-swatch' + (i === S.skinIdx ? " on" : "") + (locked ? " locked" : "") + '" data-ml-skin="' + i + '"' +
        (locked ? ' aria-disabled="true" title="Locked — ' + s.unlock + '"' : ' title="' + s.name + ' runner"') + ">" +
        '<i style="background:' + s.shirt + ';border-color:' + s.accent + '"></i>' + s.name +
        (locked ? '<span class="lock" aria-hidden="true">🔒</span>' : "") + "</button>";
    }).join("");
  }
  function renderMenu() {
    stats = loadStats();
    if (!isSkinUnlocked(S.skinIdx)) S.skinIdx = 0;
    const hasBest = stats.runs > 0 && stats.bestScore > 0;
    const bestShareTxt = "I scored " + A.pad(stats.bestScore, 6) + " (" + stats.bestKm.toFixed(1) + " km) on Mumbai Local! Can you beat my run? 🚆";
    el.body.innerHTML =
      '<div class="ml-menu-head"><div>' +
        '<span class="ml-kicker">WESTERN LINE · SLOW LOCAL · BORIVALI → CHURCHGATE</span>' +
        '<h2>MUMBAI <em>LOCAL</em></h2>' +
      "</div></div>" +
      '<p class="ml-menu-sub">Run the roof from <b>Borivali to Churchgate</b>. Dodge AC units, duck the gantries, leap the coach gaps — and keep one eye on the <b>ticket checker</b> behind you. Chai gives turbo, the tiffin box gives one free hit, and the umbrella lets you glide.</p>' +
      '<div class="ml-runner-pick"><span class="ml-pick-label">Runner</span>' + skinSwatches() + "</div>" +
      (S.menuNotice ? '<div class="ml-menu-notice" role="status">' + S.menuNotice + "</div>" : "") +
      dailyPanelHtml() +
      '<div class="ml-brief-grid">' +
        '<div class="ml-brief"><span>🏃</span><b>ROOF RUN</b><small>Change lanes, jump gaps &amp; AC units, slide under gantries.</small></div>' +
        '<div class="ml-brief"><span>👮</span><b>TICKET CHECKER</b><small>He closes in every second and after every hit. Chai &amp; stations buy you room.</small></div>' +
        '<div class="ml-brief"><span>🎫</span><b>KAAM KI CHEEZ</b><small>Tickets build combo. Chai = turbo. Tiffin box = shield. Umbrella = glide.</small></div>' +
      "</div>" +
      '<div class="ml-cta-row">' +
        '<button class="btn-poster yellow" type="button" data-ml-start>🚆 BOARD THE LOCAL · RUN!</button>' +
        '<button class="btn-poster ink" type="button" data-ml-home>Home</button>' +
      "</div>" +
      '<div class="ml-settings-row">' +
        '<button type="button" class="ml-chip-btn' + (S.lowGfx ? " on" : "") + '" data-ml-quality aria-pressed="' + (S.lowGfx ? "true" : "false") + '">⚙️ Low graphics: ' + (S.lowGfx ? "ON" : "OFF") + "</button>" +
        '<button type="button" class="ml-chip-btn" data-ml-replay-tut>🎓 Replay tutorial</button>' +
        (hasBest ? '<a class="ml-share-link" href="' + waShareUrl(bestShareTxt) + '" target="_blank" rel="noopener noreferrer">💬 Share best on WhatsApp</a>' : "") +
      "</div>" +
      '<div class="ml-best-row"><span>Best score <b>' + (hasBest ? A.pad(stats.bestScore, 6) : "—") + "</b></span>" +
        "<span>Best distance <b>" + (hasBest ? stats.bestKm.toFixed(1) + " km" : "—") + "</b></span>" +
        "<span>Churchgate runs <b>" + stats.completed + "</b></span></div>" +
      '<p class="ml-safety"><b>Safety warning:</b> This is only a game. On a real train the wire above the roof carries 25,000 volts and roof riding kills. Never climb on a train.</p>' +
      '<p class="ml-how"><kbd>←</kbd><kbd>→</kbd> or <kbd>A</kbd><kbd>D</kbd> change lane · <kbd>↑</kbd>/<kbd>W</kbd>/<kbd>Space</kbd> jump (hold in air to glide with umbrella) · <kbd>↓</kbd>/<kbd>S</kbd> slide · <kbd>Esc</kbd>/<kbd>P</kbd> pause · <kbd>M</kbd> mute. On touch: swipe or use the on-screen buttons.</p>';
  }
  function renderResults() {
    const r = S.result; if (!r) return;
    const win = r.completed;
    const total = Math.floor(r.score);
    const best = stats.bestScore;
    let stopName = STATIONS[r.stationIdx] ? STATIONS[r.stationIdx].en : "Borivali";
    const shareTxt = win
      ? "I finished Mumbai Local — Borivali to Churchgate (33.98 km) in " + A.fmtTime(r.time) + " with " + A.pad(total, 6) + " points! 🚆 Can you beat my run?"
      : "I ran " + r.km.toFixed(1) + " km on Mumbai Local before the ticket checker caught me! 🎫 Score " + A.pad(total, 6) + ". Beat it?";
    const shareHref = waShareUrl(shareTxt);
    const newDailyTxt = (r.newDaily && r.newDaily.length)
      ? '<div class="ml-result-daily">🎯 Daily mission' + (r.newDaily.length > 1 ? "s" : "") + ' complete: <b>' + r.newDaily.map(function (d) { return d.label; }).join(" · ") + "</b></div>"
      : "";
    let body =
      '<div class="ml-result-head">' +
        '<div class="ml-result-stamp' + (win ? " win" : "") + '">' + (win ? "CHURCHGATE EXPRESS" : "CAUGHT WITHOUT TICKET") + "</div>" +
        "<h2>" + (win ? "AA GAYA <em>CHURCHGATE!</em>" : "LOCAL <em>PAKDI GAYI!</em>") + "</h2>" +
        "<p>" + (win
          ? "Full roof run done — Borivali to Churchgate without falling into the gap or getting caught. Legendary bhagoda energy."
          : "The ticket checker got you near <b>" + stopName + "</b>. Grab more tickets, drink chai, and keep that gap wide.") + "</p>" +
      "</div>" +
      '<div class="ml-result-stats">' +
        '<div class="ml-result-stat"><small>Score</small><b class="yellow">' + A.pad(total, 6) + "</b></div>" +
        '<div class="ml-result-stat"><small>Distance</small><b>' + r.km.toFixed(1) + '<span> km</span></b></div>' +
        '<div class="ml-result-stat"><small>Tickets</small><b>' + r.coins + "</b></div>" +
        '<div class="ml-result-stat"><small>Best combo</small><b>' + r.maxCombo + '<span> x</span></b></div>' +
      "</div>" +
      (r.newBest ? '<div style="text-align:center"><span class="ml-new-best">NEW BEST SCORE!</span></div>' : "") +
      '<div class="ml-result-route">Borivali → <b>' + stopName + "</b> · " + r.km.toFixed(1) + " of " + TOTAL_KM.toFixed(1) + " km covered · " +
        (win ? "reached Churchgate in <b>" + A.fmtTime(r.time) + "</b>" : "ticket checker caught you after <b>" + A.fmtTime(r.time) + "</b>") + "</div>" +
      newDailyTxt +
      '<div class="ml-cta-row">' +
        '<button class="btn-poster yellow" type="button" data-ml-again>🔁 RUN AGAIN</button>' +
        '<a class="btn-poster wa" href="' + shareHref + '" target="_blank" rel="noopener noreferrer">💬 WhatsApp</a>' +
        '<button class="btn-poster ink" type="button" data-ml-home>Home</button>' +
      "</div>" +
      '<div class="ml-best-row"><span>Best score <b>' + A.pad(stats.bestScore, 6) + "</b></span>" +
        "<span>Best distance <b>" + stats.bestKm.toFixed(1) + " km</b></span>" +
        "<span>Churchgate runs <b>" + stats.completed + "</b></span></div>";
    el.body.innerHTML = body;
  }
  function showOverlay() { el.overlay.hidden = false; }
  function hideOverlay() { el.overlay.hidden = true; }

  /* ---------------- Loading ---------------- */
  function startLoading() {
    S.loaded = false; S.loadP = 0;
    el.loading.classList.remove("done");
    el.loadBar.style.width = "0%";
    el.loadText.textContent = "Borivali platform 4 · coach is arriving";
    const lines = [
      [0.28, "Borivali platform 4 · coach is arriving"],
      [0.55, "Checking the roof, greasing the chappals…"],
      [0.82, "Ticket checker spotted near the vestibule…"],
      [1.0, "All clear. Board the local!"]
    ];
    let t = 0;
    clearInterval(S.loadTimer);
    S.loadTimer = setInterval(function () {
      t += 1;
      S.loadP = Math.min(1, S.loadP + 0.11 + Math.random() * 0.09);
      el.loadBar.style.width = (S.loadP * 100).toFixed(0) + "%";
      for (let i = 0; i < lines.length; i++) if (S.loadP <= lines[i][0] + 0.02) { el.loadText.textContent = lines[i][1]; break; }
      if (S.loadP >= 1) {
        clearInterval(S.loadTimer); S.loadTimer = 0;
        setTimeout(function () {
          if (!S.open) return;
          S.loaded = true;
          el.loading.classList.add("done");
        }, 210);
      }
    }, 95);
  }

  /* ---------------- Menu interaction ---------------- */
  function setSkin(i) {
    i = clamp(i | 0, 0, SKINS.length - 1);
    if (!isSkinUnlocked(i)) {
      const sk = SKINS[i];
      S.menuNotice = sk.name + " is locked — " + sk.unlock + ".";
      if (S.phase === "menu") renderMenu();
      return;
    }
    S.skinIdx = i;
    S.menuNotice = "";
    A.storeSet(SKIN_KEY, S.skinIdx);
    if (S.phase === "menu") renderMenu();
  }
  function toggleQuality() {
    const next = !S.lowGfx;
    A.storeSet(QUALITY_KEY, next ? "low" : "high");
    S.lowGfx = next;
    S.menuNotice = "";
    applyLowGfxClass();
    resize();
    if (S.phase === "menu") renderMenu();
  }
  function onClick(ev) {
    const t = ev.target && ev.target.closest ? ev.target.closest("[data-ml-start],[data-ml-again],[data-ml-home],[data-ml-skin],[data-ml-quality],[data-ml-replay-tut]") : null;
    if (!t) return;
    sfx("click");
    if (t.hasAttribute("data-ml-skin")) {
      setSkin(parseInt(t.getAttribute("data-ml-skin"), 10) || 0); return;
    }
    if (t.hasAttribute("data-ml-quality")) { toggleQuality(); return; }
    if (t.hasAttribute("data-ml-replay-tut")) {
      A.storeSet(TUT_KEY, "");
      S.menuNotice = "Tutorial will show when you start your next run.";
      if (S.phase === "menu") renderMenu();
      return;
    }
    if (t.hasAttribute("data-ml-home")) { quitToHome(); return; }
    startRun();
  }

  /* ---------------- First-run tutorial ---------------- */
  const TUT_STEPS = [
    { key: "lane", title: "Change lane", text: "Press ← or → (or swipe left / right) to switch between the three roof lanes." },
    { key: "jump", title: "Jump", text: "Press ↑ / W / Space (or swipe up) to jump AC units and coach gaps. Release early for a shorter hop." },
    { key: "slide", title: "Slide", text: "Press ↓ / S (or swipe down) to slide under the yellow gantries." }
  ];
  function hideTutorialUi() {
    if (!el.tutorial) return;
    el.tutorial.classList.remove("show");
    el.tutorial.hidden = true;
  }
  function finishTutorial(completed) {
    if (!S.tutorial) return;
    S.tutorial.active = false;
    S.tutorial.pending = false;
    A.storeSet(TUT_KEY, "done");
    hideTutorialUi();
    if (completed) pop("TUTORIAL COMPLETE! 🎓", "good");
  }
  function showTutorialStep() {
    if (!S.tutorial || !S.tutorial.active) return;
    const step = TUT_STEPS[S.tutorial.step];
    if (!step) { finishTutorial(true); return; }
    if (!el.tutorial) return;
    el.tutorial.hidden = false;
    if (el.tutStep) el.tutStep.textContent = "STEP " + (S.tutorial.step + 1) + " OF " + TUT_STEPS.length;
    if (el.tutTitle) el.tutTitle.textContent = step.title;
    if (el.tutText) el.tutText.textContent = step.text;
    if (el.tutDots) {
      const dots = el.tutDots.querySelectorAll ? el.tutDots.querySelectorAll("i") : [];
      for (let i = 0; i < dots.length; i++) {
        dots[i].classList.toggle("done", i < S.tutorial.step);
        dots[i].classList.toggle("on", i === S.tutorial.step);
      }
    }
    el.tutorial.classList.add("show");
  }
  function beginTutorial() {
    if (!S.tutorial || !S.tutorial.pending) return;
    S.tutorial.active = true;
    S.tutorial.step = 0;
    S.tutorial.doneMask = 0;
    showTutorialStep();
  }
  function tutorialEvent(key) {
    if (!S.tutorial || !S.tutorial.active) return;
    const step = TUT_STEPS[S.tutorial.step];
    if (!step || step.key !== key) return;
    S.tutorial.doneMask |= (1 << S.tutorial.step);
    S.tutorial.step++;
    if (S.tutorial.step >= TUT_STEPS.length) finishTutorial(true);
    else showTutorialStep();
  }

  /* ---------------- Input ---------------- */
  function moveLane(dir) {
    if (S.phase !== "run") return;
    const n = clamp(S.laneIdx + dir, 0, 2);
    if (n === S.laneIdx) { S.shake = Math.max(S.shake, 1.5); return; }
    S.laneIdx = n;
    S.lean += dir * 0.06;
    tutorialEvent("lane");
    sfx("hover");
  }
  function startJump() {
    S.sliding = false; S.slideT = 0; S.slideQueued = false; S.slideBuf = 0;
    S.vy = JUMP_V; S.onGround = false; S.coyote = 0; S.jumpT = 0; S.jumpHeld = true; S.jumpBuf = 0;
    tutorialEvent("jump");
    sfx("jump");
    spawnDust(0.35);
  }
  function doJump() {
    if (S.phase !== "run") return;
    if (S.onGround || S.coyote > 0) {
      startJump();
    } else {
      // remember the press briefly so a slightly-early jump still fires on landing
      S.jumpBuf = 0.14; S.jumpHeld = true;
    }
  }
  function jumpKeyUp() {
    if (S.phase !== "run" || !S.jumpHeld) return;
    S.jumpHeld = false;
    // releasing early trims the jump apex (variable-height jump)
    if (!S.onGround && S.jumpT < 0.17 && S.vy > 3.2) S.vy *= 0.58;
  }
  function doSlide() {
    if (S.phase !== "run") return;
    tutorialEvent("slide");
    const wetBonus = S.w ? S.w.wet * 0.16 : 0;
    if (S.onGround) {
      S.sliding = true; S.slideT = SLIDE_TIME + wetBonus;
      S.jumpHeld = false;
      sfx("slide");
      spawnDust(0.5);
    } else {
      // fast-fall + buffer the slide so it triggers on touchdown
      S.vy = Math.min(S.vy, -12.5);
      S.slideBuf = 0.18;
      S.jumpHeld = false;
    }
  }
  function onKeyUp(ev) {
    if (!S.open) return;
    const k = ev.key;
    if (k === "ArrowUp" || k === "w" || k === "W" || k === " " || k === "Spacebar") jumpKeyUp();
  }
  function onKeyDown(ev) {
    if (!S.open) return;
    const k = ev.key;
    const tag = (ev.target && ev.target.tagName) || "";
    if (S.phase === "menu" || S.phase === "results") {
      if (k === "Escape") { /* let overlay stay */ }
      return;
    }
    if (S.phase === "paused") {
      if (k === "Escape" || k === "p" || k === "P" || k === "Enter") { ev.preventDefault(); resumeGame(); }
      else if (k === "m" || k === "M") toggleMute();
      else if (k === "r" || k === "R") { ev.preventDefault(); startRun(); }
      return;
    }
    if (S.phase === "run" || S.phase === "count") {
      if (["ArrowLeft", "ArrowRight", "ArrowUp", "ArrowDown", " ", "Spacebar"].indexOf(k) !== -1) ev.preventDefault();
      if (ev.repeat) return;
      if (k === "Escape" || k === "p" || k === "P") { ev.preventDefault(); pauseGame("user"); return; }
      if (k === "m" || k === "M") { toggleMute(); return; }
      if (S.phase !== "run") return;
      if (k === "ArrowLeft" || k === "a" || k === "A") moveLane(-1);
      else if (k === "ArrowRight" || k === "d" || k === "D") moveLane(1);
      else if (k === "ArrowUp" || k === "w" || k === "W" || k === " ") doJump();
      else if (k === "ArrowDown" || k === "s" || k === "S") doSlide();
    }
  }
  function toggleMute() {
    const au = audio(); if (!au) return;
    au.unlock(); au.toggleMuted(); A.muteIcons();
  }
  function setupInput() {
    window.addEventListener("keydown", onKeyDown);
    window.addEventListener("keyup", onKeyUp);
    el.overlay.addEventListener("click", onClick);

    function press(btn, fn) {
      if (!btn) return;
      btn.addEventListener("pointerdown", function (ev) {
        ev.preventDefault(); ev.stopPropagation();
        if (S.phase === "run") fn();
      });
    }
    if (el.tutSkip) el.tutSkip.addEventListener("click", function (ev) {
      ev.preventDefault(); ev.stopPropagation();
      sfx("back"); finishTutorial(false);
    });
    press(el.tLeft, function () { moveLane(-1); });
    press(el.tRight, function () { moveLane(1); });
    press(el.tUp, doJump);
    press(el.tDown, doSlide);

    canvas.style.touchAction = "none";
    canvas.addEventListener("pointerdown", function (ev) {
      if (S.phase !== "run") return;
      S.swipe = { id: ev.pointerId, x: ev.clientX, y: ev.clientY, t: performance.now() };
      try { canvas.setPointerCapture(ev.pointerId); } catch (e) { /* ignore */ }
    });
    canvas.addEventListener("pointerup", function (ev) {
      const sw = S.swipe; if (!sw || sw.id !== ev.pointerId) return;
      S.swipe = null;
      const dx = ev.clientX - sw.x, dy = ev.clientY - sw.y;
      const adx = Math.abs(dx), ady = Math.abs(dy);
      if (Math.max(adx, ady) < 24) { doJump(); return; }
      if (adx > ady) moveLane(dx > 0 ? 1 : -1);
      else if (dy < 0) doJump(); else doSlide();
    });
    canvas.addEventListener("pointercancel", function () { S.swipe = null; });
  }

  /* ============================================================
     RUN SETUP + PROCEDURAL GENERATION
     ============================================================ */
  function nearGap(z, margin) {
    const b = Math.round(z / COACH_LEN) * COACH_LEN;
    return Math.abs(z - b) < margin;
  }
  function stationNear(z, margin) {
    for (let i = 0; i < STATIONS.length; i++) {
      if (Math.abs(z - STATIONS[i].z) < margin) return true;
    }
    return false;
  }
  function addEnt(e) { S.entities.push(e); return e; }
  function spawnCoinLine(z0, lane, count, step) {
    for (let i = 0; i < count; i++) {
      addEnt({ type: "coin", x: LANES[lane], y: 0.75, z: z0 + i * (step || 2.35), hit: false, spin: i * 0.7 });
    }
  }
  function emulateLanePick(h) { return h < 0.36 ? 0 : h < 0.68 ? 1 : 2; }
  function placeSpecial(kind, z) {
    let tries = 0;
    while ((nearGap(z, 4.2) || stationNear(z, 5) || S.entities.some(function (e) { return Math.abs(e.z - z) < 4.5; })) && tries < 14) { z += 2.4; tries++; }
    const h = hash2(Math.floor(z * 7) + 3, 91);
    addEnt({ type: kind, x: LANES[emulateLanePick(h)], y: 0.92, z: z, hit: false, spin: 0 });
    return z;
  }
  function placeRow(z, p) {
    const idx = Math.floor(z / 3) + 11;
    const r = hash2(idx, 17);
    const r2 = hash2(idx, 53);
    const r3 = hash2(idx, 87);
    // full-width gantry (slide under) — never too early
    if (p > 0.035 && r < 0.16) {
      addEnt({ type: "gantry", z: z, x: 0, hit: false });
      return;
    }
    // coin breather
    if (r > 0.7) {
      const lane = emulateLanePick(r2);
      const n = 4 + Math.floor(r3 * 2.5);
      spawnCoinLine(z - 2.4 * (n - 1) * 0.5, lane, n, 2.35);
      return;
    }
    // AC units / crates: one lane early, two lanes later (one lane is always free)
    const lanes = [0, 1, 2];
    // deterministic shuffle
    for (let i = 2; i > 0; i--) {
      const j = Math.floor(hash2(idx + i * 9, 29) * (i + 1));
      const t = lanes[i]; lanes[i] = lanes[j]; lanes[j] = t;
    }
    const blocked = p > 0.22 ? (r3 < 0.12 + p * 0.5 ? 2 : 1) : 1;
    for (let i = 0; i < blocked; i++) {
      const lane = lanes[i];
      const isAc = hash2(idx + i * 5, 71) > 0.36;
      addEnt({ type: isAc ? "ac" : "crate", lane: lane, x: LANES[lane], z: z + i * 0.9, hit: false });
    }
  }
  function generateAhead() {
    const horizonZ = S.playerZ + 155;
    let guard = 0;
    // specials first so rows can dodge them
    while (S.nextSpecialZ < horizonZ && guard++ < 40) {
      const p = clamp(S.nextSpecialZ / ROUTE_Z, 0, 1);
      const roll = hash2(Math.floor(S.nextSpecialZ), 5);
      const kind = roll < (p > 0.2 ? 0.44 : 0.56) ? "chai" : (roll < 0.78 ? "vada" : "umbrella");
      const placed = placeSpecial(kind, S.nextSpecialZ);
      S.nextSpecialZ = placed + 66 + hash2(Math.floor(placed), 13) * 28;
    }
    guard = 0;
    while (S.nextRowZ < horizonZ && guard++ < 60) {
      let z = S.nextRowZ;
      let p = clamp(z / ROUTE_Z, 0, 1);
      // keep rows out of station zones and away from coach gaps / specials
      let tries = 0;
      while ((nearGap(z, 4.8) || stationNear(z, 23) || S.entities.some(function (e) { return (e.type === "chai" || e.type === "vada" || e.type === "umbrella" || e.type === "gantry") && Math.abs(e.z - z) < 4.2; })) && tries < 30) { z += 2.2; tries++; }
      p = clamp(z / ROUTE_Z, 0, 1);
      if (!nearGap(z, 4.8) && !stationNear(z, 23)) placeRow(z, p);
      const spacing = lerp(23, 18.5, p) + hash2(Math.floor(z * 3), 41) * 4.5;
      S.nextRowZ = z + spacing;
    }
  }
  function clearTransient() {
    S.parts.length = 0; S.floats.length = 0;
    hideToast();
    if (el.pop) el.pop.classList.remove("show");
    clearTimeout(S.popTimer);
  }
  function resetRun() {
    S.runId++;
    S.playerZ = 6; S.prevZ = 6; S.laneIdx = 1; S.x = 0; S.xV = 0; S.y = 0; S.vy = 0; S.onGround = true;
    S.lean = 0; S.slideTilt = 0; S.jumpT = 0; S.jumpHeld = false; S.jumpBuf = 0; S.slideBuf = 0; S.coyote = 0;
    S.sliding = false; S.slideT = 0; S.slideQueued = false; S.runT = 0; S.stepT = 0; S.speed = 0;
    S.turboT = 0; S.shield = false; S.gap = START_GAP; S.combo = 0; S.comboT = 0; S.maxCombo = 0;
    S.coins = 0; S.score = 0; S.distPts = 0; S.bonusScore = 0; S.nextStation = 1; S.elapsed = 0;
    S.shake = 0; S.flash = 0; S.flashColor = "255,255,255"; S.hitFlash = 0; S.invulnT = 0; S.stumbleT = 0;
    S.caughtT = 0; S.finishT = 0; S.finished = false; S.win = false; S.pausedFrom = null;
    S.entities = []; S.parts = []; S.floats = [];
    S.genRowN = 0; S.nextRowZ = 46; S.nextSpecialZ = 34;
    S.rain = 0; S.rainLoud = false; S.rainTick = 0; S.tod = interpKeys(TOD_KEYS, 0);
    S.w = { rain: 0, wet: 0, cloud: 0.24, wind: 0.15, boltT: 0, boltSeed: 1, nextBolt: 2.6, thunderT: 0, flash: 0, rainPop: false };
    S.cine = { intro: 1, title: 0, caught: 0, finish: 0 };
    S.meme = { nearCd: 0, slapCd: 0, caughtPlayed: false };
    S.cam = { x: 0, bob: 0, tilt: 0, roll: 0 };
    S.result = null; S.coinSfxT = 0;
    S.umbrellaT = 0; S.gliding = false; S.chaiDrinks = 0; S.hornT = 5.5; S.speechT = 0;
    S.tutorial = { active: false, step: 0, doneMask: 0, pending: A.storeGet(TUT_KEY, "") !== "done", auto: false };
    hideTutorialUi();
    resetHudCache();
    if (audio()) { if (audio().stopClip) audio().stopClip(); }
    // friendly opening: a trail of tickets on the centre lane and a chai ahead
    spawnCoinLine(20, 1, 5, 2.35);
    addEnt({ type: "chai", x: LANES[2], y: 0.92, z: 39, hit: false, spin: 0 });
    generateAhead();
    updateHud(true);
  }

  /* ============================================================
     FX (particles, floats)
     ============================================================ */
  function spawnDust(power) {
    const n = 2 + Math.floor(Math.random() * 2);
    for (let i = 0; i < n; i++) {
      S.parts.push({
        x: S.x + (Math.random() - 0.5) * 0.5, y: 0.05 + Math.random() * 0.1, z: S.playerZ - 0.25 + Math.random() * 0.2,
        vx: (Math.random() - 0.5) * 1.3, vy: 0.5 + Math.random() * 0.9, vz: -1.2 - Math.random() * 1.6,
        life: 0.38, max: 0.38, size: 0.1 + Math.random() * 0.11, color: "rgba(214,224,244,.52)", kind: "dust"
      });
    }
  }
  function spawnBurst(x, y, z, colors, n, speed) {
    for (let i = 0; i < n; i++) {
      const a = Math.random() * TAU, up = Math.random() * 3.2 + 0.5, sp = (speed || 3.5) * (0.4 + Math.random() * 0.8);
      S.parts.push({
        x: x, y: y, z: z, vx: Math.cos(a) * sp * 0.6, vy: up, vz: Math.sin(a) * sp * 0.6,
        life: 0.55 + Math.random() * 0.25, max: 0.8, size: 0.07 + Math.random() * 0.1,
        color: colors[i % colors.length], kind: "spark", spin: Math.random() * TAU
      });
    }
  }
  function addFloat(text, color, dx, dz, size) {
    S.floats.push({ text: text, color: color || "#f4c321", x: (S.x + (dx || 0)), y: 1.7, z: S.playerZ + (dz || 0.4), life: 0.85, max: 0.85, size: size || 1 });
  }
  function updateFx(dt) {
    for (let i = S.parts.length - 1; i >= 0; i--) {
      const p = S.parts[i]; p.life -= dt;
      if (p.life <= 0) { S.parts.splice(i, 1); continue; }
      p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt;
      if (p.kind === "dust") { p.vx *= Math.exp(-1.5 * dt); p.vz *= Math.exp(-1.2 * dt); p.vy *= Math.exp(-1.5 * dt); }
      else { p.vy -= 9 * dt; p.vz *= Math.exp(-0.6 * dt); p.vx *= Math.exp(-0.6 * dt); }
      if (p.y < 0.02) { p.y = 0.02; p.vy *= -0.35; }
    }
    for (let i = S.floats.length - 1; i >= 0; i--) {
      const f = S.floats[i]; f.life -= dt;
      if (f.life <= 0) { S.floats.splice(i, 1); continue; }
      f.y += 1.25 * dt; f.z += S.speed * dt * 0.55;
    }
  }

  /* ============================================================
     COLLISIONS / EVENTS
     ============================================================ */
  function addCombo(n) {
    S.combo = Math.min(9, S.combo + n);
    S.comboT = 2.4;
    if (S.combo > S.maxCombo) S.maxCombo = S.combo;
    setCombo(S.combo);
  }
  function collectCoin(e) {
    e.hit = true;
    addCombo(1);
    const mult = Math.min(5, 1 + Math.floor((S.combo - 1) / 2));
    const pts = 50 * mult;
    S.bonusScore += pts;
    S.coins++;
    S.gap = Math.min(MAX_GAP, S.gap + 0.014);
    if (S.coinSfxT <= 0) { sfx("coin", { pitch: Math.min(1.7, 0.9 + S.combo * 0.08) }); S.coinSfxT = 0.045; }
    addFloat("+" + pts, "#f4c321", 0, 0.3, 1);
  }
  function collectSpecial(e) {
    e.hit = true;
    if (e.type === "chai") {
      S.turboT = 5.2; S.gap = Math.min(MAX_GAP, S.gap + 1.5); S.bonusScore += 150;
      S.chaiDrinks++;
      sfx("boost"); sfx("power");
      pop("CHAI TURBO! 🫖", "good"); addFloat("TURBO!", "#ffd36b", 0, 0.4, 1.15);
      spawnBurst(S.x, 1.0, S.playerZ, ["#ffd76b", "#f4c321", "#ffffff"], 16, 4.2);
      S.flash = 0.22; S.flashColor = "255,211,107"; A.vibrate(25);
    } else if (e.type === "umbrella") {
      S.umbrellaT = UMBRELLA_TIME; S.gap = Math.min(MAX_GAP, S.gap + 0.35); S.bonusScore += 130;
      sfx("umbrella"); pop("UMBRELLA GLIDE! ☔", "good"); addFloat("HOLD JUMP TO GLIDE", "#9ed7ff", 0, 0.4, 1);
      spawnBurst(S.x, 1.0, S.playerZ, ["#9ed7ff", "#ffffff", "#f4c321"], 14, 3.8);
      S.flash = 0.16; S.flashColor = "158,215,255"; A.vibrate(20);
    } else {
      S.shield = true; S.gap = Math.min(MAX_GAP, S.gap + 0.25); S.bonusScore += 120;
      sfx("shield"); pop("TIFFIN BOX SHIELD! 🍱", "good"); addFloat("SHIELD!", "#ffd36b", 0, 0.4, 1.1);
      spawnBurst(S.x, 1.0, S.playerZ, ["#f4c321", "#fff3c4", "#e8932e"], 14, 3.6);
      S.flash = 0.18; S.flashColor = "255,211,107";
    }
    A.vibrate(20);
    updateHud(false);
  }
  function absorbWithShield(label) {
    S.shield = false; S.invulnT = 0.95; S.shake = Math.max(S.shake, 7);
    S.flash = 0.26; S.flashColor = "255,211,107";
    sfx("shield"); pop(label, "good");
    spawnBurst(S.x, 1.0, S.playerZ, ["#f4c321", "#fff3c4", "#ffffff"], 14, 4.2);
    A.vibrate(35);
    updateHud(false);
  }
  function tookHit(popText, heavySound) {
    if (S.invulnT > 0) return;
    if (S.shield) { absorbWithShield("TIFFIN BOX SAVED YOU! 🍱"); return; }
    S.gap -= 0.92; S.invulnT = 1.05; S.stumbleT = 0.55;
    S.shake = 11; S.flash = 0.36; S.flashColor = "255,75,62"; S.hitFlash = 0.55;
    S.combo = 0; S.comboT = 0; setCombo(0);
    sfx(heavySound || "crash"); playSlap(); A.vibrate(75);
    pop(popText, "bad");
    spawnBurst(S.x, 1.0, S.playerZ, ["#ff6a5e", "#ffd36b", "#ffffff"], 16, 4.6);
    addFloat("-0.9m", "#ff6a5e", 0, 0.5, 1);
    updateHud(false);
    if (S.gap <= CATCH_GAP) caught();
  }
  function collideEntity(e, prevZ) {
    if (e.hit || S.phase !== "run") return;
    const dx = Math.abs(S.x - e.x);
    if (e.type === "coin") {
      if (dx < 0.68 && S.y < 1.25) collectCoin(e); else e.hit = true;
    } else if (e.type === "chai" || e.type === "vada" || e.type === "umbrella") {
      if (dx < 0.76 && S.y < 1.35) collectSpecial(e); else e.hit = true;
    } else if (e.type === "gantry") {
      if (S.sliding || (S.y > 0.1 && S.y < 0.3 && false)) {
        // clean duck
        if (S.combo < 1) addCombo(1);
      } else {
        tookHit("GANTRY! SLIDE NEXT TIME!");
      }
    } else if (e.type === "ac" || e.type === "crate") {
      if (dx < 0.74) {
        if (S.y >= 0.98) {
          // clean jump over
          if (!e.clear) {
            e.clear = true;
            addCombo(1);
            S.bonusScore += 35 * Math.min(5, 1 + Math.floor((S.combo - 1) / 2));
            addFloat("CLOSE CALL! +" + (35 * Math.min(5, 1 + Math.floor((S.combo - 1) / 2))), "#86f2c4", 0, 0.2, 0.95);
            if (S.coinSfxT <= 0) { sfx("hover"); S.coinSfxT = 0.06; }
          }
        } else {
          tookHit(e.type === "ac" ? "AC UNIT! DHADAAM!" : "CRATE! DHADAAM!");
        }
      }
    }
  }
  function gapFall() {
    if (S.invulnT > 0) return;
    if (S.shield) {
      // shield lets you scramble back up
      S.onGround = false; S.vy = 5.6; S.y = 0.06;
      absorbWithShield("TIFFIN BOX PULLED YOU UP! 🍱");
      return;
    }
    S.onGround = false; S.vy = 5.4; S.y = 0.06;
    S.gap -= 0.95; S.invulnT = 1.1; S.stumbleT = 0.65;
    S.shake = 12; S.flash = 0.38; S.flashColor = "255,75,62"; S.hitFlash = 0.55;
    S.combo = 0; S.comboT = 0; setCombo(0);
    sfx("crash"); playSlap(); A.vibrate(80);
    pop("COACH GAP! ALMOST FELL!", "bad");
    spawnBurst(S.x, 0.2, S.playerZ, ["#ff6a5e", "#ffd36b", "#d6e0f4"], 16, 4.0);
    addFloat("-0.9m", "#ff6a5e", 0, 0.5, 1);
    updateHud(false);
    if (S.gap <= CATCH_GAP) caught();
  }
  function arriveStation(i) {
    const st = STATIONS[i];
    S.nextStation = i + 1;
    const restore = st.major ? 0.35 : 0.15;
    S.gap = Math.min(MAX_GAP, S.gap + restore);
    sfx("announce");
    if (!st.terminus) {
      const bonus = st.major ? 420 : 210;
      S.bonusScore += bonus;
      addCombo(1);
      sfx("station");
      if (st.major) setTimeout(function () { if (S.phase === "run") sfx("whistle"); }, 260);
      showToast("NOW ARRIVING", st.en, st.mr + " · " + st.hi, 1.85);
      pop("+ " + bonus + " STATION BONUS", "good");
      addFloat("+" + restore.toFixed(2) + "m", "#86f2c4", 0, 0.5, 0.9);
      updateHud(true);
    } else {
      S.bonusScore += 2500;
      showToast("TERMINUS · FULL MARKS", st.en, st.mr + " · " + st.hi, 2.2);
      updateHud(true);
      startFinish();
    }
  }
  function caught() {
    if (S.phase !== "run") return;
    S.phase = "caught"; S.caughtT = 0.95; S.gap = 0;
    S.combo = 0; setCombo(0); S.shake = 12;
    S.cine.caught = 0;
    pop("PAKDI GAYE! 👮", "bad");
    sfx("caught"); A.vibrate(100);
    stopClip("pakad");
    S.meme.caughtPlayed = playClip("caught", { volume: 0.95 });
    if (S.rainLoud && window.ArcadeAudio) { window.ArcadeAudio.setRain(false); S.rainLoud = false; }
    if (window.ArcadeAudio) { window.ArcadeAudio.setEngine(false); window.ArcadeAudio.stopMusic(); }
    updateHud(true);
  }
  function startFinish() {
    if (S.phase !== "run") return;
    S.phase = "finish"; S.finishT = 0.95; S.win = true; S.cine.finish = 0;
    stopClip("pakad");
    sfx("win"); A.vibrate(40);
    for (let i = 0; i < 46; i++) {
      S.parts.push({
        x: (Math.random() - 0.5) * 5, y: 1.2 + Math.random() * 2, z: S.playerZ - 1 + Math.random() * 9,
        vx: (Math.random() - 0.5) * 2.2, vy: 1 + Math.random() * 3.6, vz: (Math.random() - 0.5) * 2.5,
        life: 1.4, max: 1.4, size: 0.08 + Math.random() * 0.08,
        color: ["#f4c321", "#ff6a5e", "#4dd0a8", "#ffffff", "#4f8ff7"][i % 5], kind: "confetti", spin: Math.random() * TAU
      });
    }
    if (S.rainLoud && window.ArcadeAudio) { window.ArcadeAudio.setRain(false); S.rainLoud = false; }
    if (window.ArcadeAudio) { window.ArcadeAudio.setEngine(false); window.ArcadeAudio.stopMusic(); }
  }
  function finalizeRun(win) {
    if (S.phase === "results") return;
    S.phase = "results"; S.finished = true;
    clearTransient();
    const total = Math.floor(S.score);
    const r = {
      win: win, completed: win, km: win ? TOTAL_KM : kmDone(), coins: S.coins,
      maxCombo: Math.max(1, S.maxCombo), score: total, time: S.elapsed,
      stationIdx: clamp(S.nextStation, 0, STATIONS.length - 1), newBest: false
    };
    stats = loadStats();
    stats.runs += 1;
    stats.coins += r.coins;
    if (r.km > stats.bestKm) stats.bestKm = Math.round(r.km * 100) / 100;
    if (r.maxCombo > stats.bestCombo) stats.bestCombo = r.maxCombo;
    if (win) stats.completed += 1; else stats.catches += 1;
    if (r.score > stats.bestScore) { r.newBest = true; stats.bestScore = r.score; }
    A.storeSet(STATS_KEY, stats);
    const daily = loadDaily();
    daily.progress.tickets += r.coins;
    daily.progress.chai += S.chaiDrinks || 0;
    daily.progress.distance = Math.min(99, Math.round((daily.progress.distance + r.km) * 100) / 100);
    r.newDaily = [];
    for (let i = 0; i < DAILY_DEFS.length; i++) {
      const def = DAILY_DEFS[i];
      if (daily.progress[def.id] >= def.target && !daily.rewarded[def.id]) {
        daily.rewarded[def.id] = true;
        r.newDaily.push({ id: def.id, label: def.label });
      }
    }
    saveDaily(daily);
    S.result = r;
    if (!win && !(S.meme && S.meme.caughtPlayed)) sfx("lose");
    renderResults();
    showOverlay();
    updateHud(true);
    if (window.ArcadeNav && window.ArcadeNav.refreshHome) window.ArcadeNav.refreshHome();
  }

  /* ============================================================
     UPDATE — main run loop logic
     ============================================================ */
  function updateWeather(dt, p, live) {
    const w = S.w;
    const rainTarget = live ? interpKeys(RAIN_KEYS, p) : 0;
    S.rain += (rainTarget - S.rain) * (1 - Math.exp(-1.9 * dt));
    if (S.rain < 0.001) S.rain = 0;
    w.rain = S.rain;
    const cloudTarget = clamp(0.16 + S.rain * 0.84 + Math.sin(p * Math.PI * 2.2) * 0.05 + 0.04, 0, 1);
    w.cloud += (cloudTarget - w.cloud) * (1 - Math.exp(-0.55 * dt));
    const wetTarget = S.rain > 0.06 ? clamp(S.rain * 1.25, 0, 1) : 0;
    if (wetTarget > w.wet) w.wet += (wetTarget - w.wet) * (1 - Math.exp(-1.5 * dt));
    else w.wet = Math.max(0, w.wet - dt * 0.055);
    w.wind = 0.2 + S.rain * 1.15 + 0.18 * Math.sin(S.elapsed * 0.65 + 1.2) + 0.08 * Math.sin(S.elapsed * 1.9);
    if (w.flash > 0) w.flash = Math.max(0, w.flash - dt * 3.4);
    if (w.boltT > 0) w.boltT = Math.max(0, w.boltT - dt);
    if (w.thunderT > 0) {
      w.thunderT -= dt;
      if (w.thunderT <= 0) { if (S.open) sfx("thunder"); w.thunderT = 0; }
    }
    if (live && S.rain > 0.45) {
      w.nextBolt -= dt;
      if (w.nextBolt <= 0) {
        w.nextBolt = 2.4 + Math.random() * 4.6;
        w.boltT = 0.34;
        w.boltSeed = ((Math.random() * 997) | 0) + 1;
        w.flash = 1;
        w.thunderT = 0.3 + Math.random() * 0.55;
        S.shake = Math.max(S.shake, 1.8);
      }
    } else if (!live) {
      w.nextBolt = Math.max(w.nextBolt, 1.0);
    }
  }
  function updateCountdown(dt) {
    const prev = S.countShown;
    S.countT -= dt;
    const n = Math.ceil(S.countT / 0.7);
    if (n !== prev && n > 0 && n <= 3) {
      S.countShown = n;
      pop(String(n), "");
      sfx("count");
    }
    S.runT += dt * 0.3;
    S.tod = interpKeys(TOD_KEYS, 0);
    S.cine.intro = clamp(S.countT / 2.1, 0, 1);
    S.cine.caught = 0; S.cine.finish = 0;
    S.cam.bob = Math.sin(S.runT * 1.6) * 0.012;
    updateWeather(dt, 0, false);
    if (S.countT <= 0) {
      S.phase = "run"; S.lastTs = performance.now();
      S.gap = START_GAP; S.invulnT = 0.6;
      S.cine.intro = 0; S.cine.title = 1;
      beginTutorial();
      pop("BHAGO! 🏃", "good"); sfx("go");
      if (audio()) audio().startMusic("local");
      showToast("BORIVALI · PLATFORM 4", "CHUK CHUK…", "Borivali → Churchgate · 34.0 km", 1.9);
      S.distPts = S.playerZ * 2.2;
      updateHud(true);
    }
  }
  function updateFinish(dt) {
    S.finishT -= dt;
    S.cine.finish = clamp(1 - S.finishT / 0.95, 0, 1);
    S.cine.title = Math.max(0, S.cine.title - dt * 1.4);
    S.runT += dt * 2.2;
    S.speed *= Math.exp(-1.8 * dt);
    S.playerZ += S.speed * dt;
    S.distPts = Math.min(ROUTE_Z, S.playerZ) * 2.2;
    S.score = S.distPts + S.bonusScore;
    updateWeather(dt, progress(), false);
    updateFx(dt);
    updateHud(false);
    S.shake *= Math.exp(-7 * dt);
    if (S.finishT <= 0) finalizeRun(true);
  }
  function updateCaught(dt) {
    S.caughtT -= dt;
    S.cine.caught = clamp(1 - S.caughtT / 0.95, 0, 1);
    S.cine.title = Math.max(0, S.cine.title - dt * 2.5);
    S.shake *= Math.exp(-5 * dt);
    updateWeather(dt, progress(), false);
    updateFx(dt);
    if (S.caughtT <= 0) { S.result = null; finalizeRun(false); }
  }
  function updateRun(dt) {
    const p = progress();
    S.elapsed += dt;
    if (S.turboT > 0) S.turboT = Math.max(0, S.turboT - dt);
    if (S.umbrellaT > 0) S.umbrellaT = Math.max(0, S.umbrellaT - dt);
    if (S.comboT > 0) {
      S.comboT -= dt;
      if (S.comboT <= 0) { S.combo = 0; setCombo(0); }
    }
    if (S.invulnT > 0) S.invulnT = Math.max(0, S.invulnT - dt);
    if (S.hitFlash > 0) S.hitFlash = Math.max(0, S.hitFlash - dt * 2.2);
    if (S.flash > 0) S.flash = Math.max(0, S.flash - dt * 2.8);
    if (S.stumbleT > 0) S.stumbleT = Math.max(0, S.stumbleT - dt);
    if (S.coinSfxT > 0) S.coinSfxT -= dt;
    if (S.meme.nearCd > 0) S.meme.nearCd = Math.max(0, S.meme.nearCd - dt);
    if (S.meme.slapCd > 0) S.meme.slapCd = Math.max(0, S.meme.slapCd - dt);
    if (S.jumpBuf > 0) S.jumpBuf = Math.max(0, S.jumpBuf - dt);
    if (S.slideBuf > 0) S.slideBuf = Math.max(0, S.slideBuf - dt);
    if (S.coyote > 0) S.coyote = Math.max(0, S.coyote - dt);
    if (S.cine.title > 0) S.cine.title = Math.max(0, S.cine.title - dt * 0.72);
    S.shake *= Math.exp(-7 * dt);
    if (S.shake < 0.04) S.shake = 0;

    // speed
    let target = 11.4 + p * 6.4 + (S.turboT > 0 ? 4.4 : 0);
    if (S.stumbleT > 0) target *= 0.52;
    target *= 1 - S.w.wet * 0.028;
    S.speed += (target - S.speed) * (1 - Math.exp(-(S.stumbleT > 0 ? 8 : 2.6) * dt));
    S.speed = clamp(S.speed, 4, 24);

    // lateral lane spring (wet roof = a touch less grip)
    const tx = LANES[S.laneIdx];
    const gripDamp = 24 - S.w.wet * 4.6;
    S.xV += ((tx - S.x) * 172 - S.xV * gripDamp) * dt;
    S.x += S.xV * dt;
    if (Math.abs(tx - S.x) < 0.004 && Math.abs(S.xV) < 0.03) { S.x = tx; S.xV = 0; }
    S.lean += (clamp(S.xV * 0.045, -0.32, 0.32) - S.lean) * (1 - Math.exp(-11 * dt));

    // vertical (jump/slide) — variable jump, umbrella glide, fast fall, landing buffers
    if (!S.onGround) {
      S.jumpT += dt;
      const gliding = S.umbrellaT > 0 && S.jumpHeld && S.vy < 0;
      S.gliding = gliding;
      const g = gliding ? GRAVITY * 0.12 : GRAVITY * (S.vy < 0 ? 1.14 : 1.0);
      S.vy -= g * dt;
      if (gliding && S.vy < -2.1) S.vy = -2.1;
      if (S.jumpHeld && S.jumpT < 0.2 && S.vy > 0) S.vy += 2.6 * dt;
      S.y += S.vy * dt;
      if (S.y <= 0) {
        const impactV = -S.vy;
        S.y = 0; S.vy = 0; S.onGround = true; S.coyote = 0.1; S.jumpHeld = false; S.jumpT = 0; S.gliding = false;
        S.shake = Math.max(S.shake, 2.2 + Math.min(4.5, impactV * 0.26));
        if (S.slideBuf > 0 || S.slideQueued) {
          S.sliding = true; S.slideT = SLIDE_TIME + S.w.wet * 0.16; S.slideQueued = false; S.slideBuf = 0;
          sfx("slide"); spawnDust(0.5);
        } else {
          S.sliding = false;
          spawnDust(0.3);
        }
        sfx("land");
        if (S.jumpBuf > 0 && !S.sliding) {
          S.jumpBuf = 0;
          startJump();
        }
      }
    } else {
      S.coyote = 0.1;
      S.gliding = false;
      if (S.jumpBuf > 0) { S.jumpBuf = 0; startJump(); }
    }
    if (S.sliding) {
      S.slideT -= dt;
      if (S.slideT <= 0) { S.sliding = false; S.slideT = 0; }
    }

    // advance along the train
    const prev = S.playerZ;
    S.playerZ += S.speed * dt;
    S.prevZ = prev;
    S.distPts = Math.min(ROUTE_Z, S.playerZ) * 2.2;
    S.runT += dt * (0.7 + S.speed / 14) * (S.turboT > 0 ? 1.25 : 1);
    if (S.onGround && !S.sliding) {
      S.stepT -= dt * (0.6 + S.speed / 15);
      if (S.stepT <= 0) { S.stepT = 0.27; spawnDust(0.16); sfx("step", { vol: S.turboT > 0 ? 0.03 : 0 }); }
    }

    // coupling gap check
    const gb = Math.round(S.playerZ / COACH_LEN) * COACH_LEN;
    if (Math.abs(S.playerZ - gb) < GAP_HALF + 0.14 && S.onGround && S.y < 0.14) gapFall();

    // entity crossings
    const ents = S.entities;
    for (let i = 0; i < ents.length; i++) {
      const e = ents[i]; if (e.hit) continue;
      if (prev < e.z && e.z <= S.playerZ + 0.001) collideEntity(e, prev);
    }
    for (let i = ents.length - 1; i >= 0; i--) {
      if (ents[i].z < S.playerZ - 12 || (ents[i].hit && ents[i].z < S.playerZ - 2)) ents.splice(i, 1);
    }

    // station arrivals
    while (S.nextStation < STATIONS.length && S.playerZ >= STATIONS[S.nextStation].z) {
      arriveStation(S.nextStation);
      if (S.phase !== "run") return;
    }

    // ticket-checker pressure
    const decay = (0.021 + 0.03 * p) * (S.turboT > 0 ? 0.32 : 1);
    S.gap = Math.max(0, S.gap - decay * dt);

    // ticket checker proximity voice line
    if (S.gap < 1.55 && S.meme.nearCd <= 0 && S.elapsed > 2) {
      S.meme.nearCd = 12.5;
      if (playClip("pakad", { volume: 0.55 + clamp((1.55 - S.gap) * 0.25, 0, 0.25) })) S.meme.nearActive = true;
    }
    if (S.meme.nearActive && S.gap > 2.8) { stopClip("pakad"); S.meme.nearActive = false; }

    // scoring
    S.score = S.distPts + S.bonusScore;
    if (S.gap <= CATCH_GAP) { caught(); return; }

    // sky, weather, audio beds
    S.tod = interpKeys(TOD_KEYS, p);
    updateWeather(dt, p, true);
    if (!S.w.rainPop && S.rain > 0.28) {
      S.w.rainPop = true;
      showToast("MUMBAI MONSOON", "SHOWER ON THE LINE", "Wet roofs · lightning · hold your line", 1.9);
      pop("BARISH! ☔", "");
    }
    S.rainTick -= dt;
    if (S.rainTick <= 0) {
      S.rainTick = 0.25;
      const loud = S.rain > 0.2;
      if (loud !== S.rainLoud) {
        S.rainLoud = loud;
        if (window.ArcadeAudio) window.ArcadeAudio.setRain(loud);
      }
    }
    if (window.ArcadeAudio) window.ArcadeAudio.setEngine(true, clamp(S.speed / 22, 0, 1), S.turboT > 0);
    if (S.hornT > 0) S.hornT -= dt;
    if (S.hornT <= 0) { S.hornT = 9 + Math.random() * 9; sfx("hornLocal"); }

    S.cam.bob = Math.sin(S.runT * TAU * 1.45) * 0.022 * (S.speed / 14);
    S.slideTilt += ((S.sliding ? -0.16 : 0) - S.slideTilt) * (1 - Math.exp(-14 * dt));

    updateFx(dt);
    updateHud(false);
    generateAhead();
  }
  function updateAmbient(dt) {
    // attract / menu / results: gentle idle animation
    S.runT += dt * 0.55;
    S.cam.bob = Math.sin(S.runT * 1.6) * 0.018;
    S.cine.title = Math.max(0, S.cine.title - dt * 2.5);
    if (S.flash > 0) S.flash = Math.max(0, S.flash - dt * 2.5);
    S.shake *= Math.exp(-6 * dt);
    S.lean += (0 - S.lean) * (1 - Math.exp(-8 * dt));
    updateWeather(dt, progress(), false);
    updateFx(dt);
  }

  /* ============================================================
     RENDERING — camera, sky, skyline, scenery
     ============================================================ */
  const CAM_BACK = 6.9, CAM_HEIGHT = 3.25;
  let ver = 0, hor = 0, camZ = 0, camX = 0, camY = CAM_HEIGHT, pF = 1;
  let camRoll = 0, camZoom = 1;
  let sky = SKY_KEYS[0], todT = 0.35;
  const HOR_BASE = 0.375;

  function setupView() {
    const sp = S.speed || 0;
    const cine = S.cine || {};
    const intro = clamp(cine.intro || 0, 0, 1);
    const caught = clamp(cine.caught || 0, 0, 1);
    const fin = clamp(cine.finish || 0, 0, 1);
    let back = CAM_BACK + Math.max(0, sp - 10) * 0.05 + (S.turboT > 0 ? 0.7 : 0);
    let height = CAM_HEIGHT + (S.onGround ? 0 : Math.min(0.4, S.y * 0.15)) + (S.cam.bob || 0);
    let xOff = S.x * 0.42 + (S.lean || 0) * 0.55;
    let horF = HOR_BASE + (S.sliding ? 0.008 : 0);
    let roll = (S.lean || 0) * 0.024 + (S.slideTilt || 0) * 0.065;
    let zoom = 1 + clamp((sp - 12) / 10, 0, 1) * 0.045 * (1 - intro) + (S.turboT > 0 ? 0.045 : 0);
    if (intro > 0.001) {
      // departure cinematic: camera sweeps in from a high three-quarter angle
      const e = smooth(intro);
      back += e * 7.4;
      height += e * 4.5;
      xOff += e * 4.2;
      horF += e * 0.06;
      roll += e * 0.085;
      zoom -= e * 0.07;
    } else if (caught > 0.001) {
      const e = smooth(caught);
      back = lerp(back, 4.7, e);
      height = lerp(height, 2.05, e);
      horF = lerp(horF, HOR_BASE + 0.06, e);
      zoom += e * 0.36;
      roll += Math.sin(e * Math.PI) * 0.07;
    } else if (fin > 0.001) {
      const e = smooth(fin);
      back += e * 2.3;
      height += e * 2.45;
      horF -= e * 0.025;
      roll += Math.sin(e * Math.PI) * 0.018;
      zoom -= e * 0.03;
    }
    ver = CH;
    hor = CH * horF;
    camRoll = roll;
    camZoom = zoom;
    camZ = S.playerZ - back;
    camX = xOff;
    camY = height;
    pF = CH * 1.02 * zoom;
  }
  function project(x, y, z) {
    const dz = z - camZ;
    if (dz < 0.42) return null;
    const s = pF / dz;
    return { x: CW * 0.5 + (x - camX) * s, y: hor + (camY - y) * s, s: s, dz: dz };
  }
  function quad3(c, pts, fill, stroke, lw) {
    c.beginPath(); c.moveTo(pts[0].x, pts[0].y);
    for (let i = 1; i < pts.length; i++) c.lineTo(pts[i].x, pts[i].y);
    c.closePath();
    if (fill) { c.fillStyle = fill; c.fill(); }
    if (stroke) { c.strokeStyle = stroke; c.lineWidth = lw || 1; c.stroke(); }
  }
  function line3(c, a, b, color, w) {
    c.beginPath(); c.moveTo(a.x, a.y); c.lineTo(b.x, b.y);
    c.strokeStyle = color; c.lineWidth = w; c.stroke();
  }
  function nearestStationIdx(z) {
    let idx = 0;
    for (let i = 1; i < STATIONS.length; i++) { if (z >= STATIONS[i].z) idx = i; else break; }
    return idx;
  }
  const THEMES = {
    suburb:     { hMin: 5.5, hMax: 11,  walls: ["#2b3450", "#333d5c", "#3c3650"], lit: "#ffd36b", tower: 0.12, tree: 0.5 },
    commercial: { hMin: 8,   hMax: 20,  walls: ["#232f52", "#2c3a63", "#343258"], lit: "#ffe09a", tower: 0.5,  tree: 0.22 },
    slum:       { hMin: 2.6, hMax: 5.6, walls: ["#3a2f3c", "#42333b", "#34303f"], lit: "#ffad55", tower: 0.02, tree: 0.25 },
    oldcity:    { hMin: 5,   hMax: 12,  walls: ["#333047", "#3b354e", "#2e334b"], lit: "#ffc86e", tower: 0.18, tree: 0.35 },
    mills:      { hMin: 4,   hMax: 9,   walls: ["#3c3346", "#453748", "#333247"], lit: "#ffb35c", tower: 0.3,  tree: 0.3, chimney: 0.4 },
    creek:      { hMin: 4,   hMax: 9,   walls: ["#2b3654", "#343f60", "#2f3b58"], lit: "#ffd88a", tower: 0.35, tree: 0.4, water: true },
    sea:        { hMin: 3.6, hMax: 8,   walls: ["#2c3757", "#374262", "#2d3752"], lit: "#ffd88a", tower: 0.2,  tree: 0.45, water: true }
  };

  function drawBolt(c, w) {
    if (!w || w.boltT <= 0) return;
    const flick = (Math.sin(w.boltT * 92) > -0.35 ? 1 : 0.22) * clamp(w.boltT / 0.1, 0, 1);
    if (flick <= 0.02) return;
    const seed = w.boltSeed || 1;
    const x0 = CW * (0.14 + hash2(seed, 3) * 0.72);
    const yTop = hor - CH * (0.3 + hash2(seed, 5) * 0.12);
    const yEnd = hor + CH * 0.015;
    const pts = [{ x: x0, y: yTop }];
    const segs = 9;
    for (let i = 1; i <= segs; i++) {
      const u = i / segs;
      const jitter = (hash2(seed + i * 7, 11) - 0.5) * CW * 0.11 * (1 - u * 0.35);
      pts.push({ x: x0 + jitter + (hash2(seed, 13) - 0.5) * CW * 0.12 * u, y: yTop + (yEnd - yTop) * u });
    }
    c.save();
    c.lineJoin = "round"; c.lineCap = "round";
    // wide atmospheric glow
    c.strokeStyle = "rgba(190,210,255," + (0.22 * flick).toFixed(3) + ")";
    c.lineWidth = Math.max(5, CW * 0.012);
    c.beginPath(); c.moveTo(pts[0].x, pts[0].y);
    for (let i = 1; i < pts.length; i++) c.lineTo(pts[i].x, pts[i].y);
    c.stroke();
    // core bolt
    c.strokeStyle = "rgba(240,248,255," + (0.95 * flick).toFixed(3) + ")";
    c.lineWidth = Math.max(1.6, CW * 0.0024);
    c.beginPath(); c.moveTo(pts[0].x, pts[0].y);
    for (let i = 1; i < pts.length; i++) c.lineTo(pts[i].x, pts[i].y);
    c.stroke();
    // branches
    c.strokeStyle = "rgba(214,232,255," + (0.7 * flick).toFixed(3) + ")";
    c.lineWidth = Math.max(1, CW * 0.0013);
    for (let b = 0; b < 2; b++) {
      const bi = 3 + ((seed + b * 5) % 4);
      const bp = pts[bi];
      let bx = bp.x, by = bp.y;
      c.beginPath(); c.moveTo(bx, by);
      const dir = b ? 1 : -1;
      for (let k = 0; k < 4; k++) {
        bx += dir * (CW * 0.018 + hash2(seed + bi * 3 + k, 23 + b) * CW * 0.03);
        by += (hor - yTop) * 0.075 + hash2(seed + k, 29 + b) * CH * 0.015;
        c.lineTo(bx, by);
      }
      c.stroke();
    }
    c.restore();
  }
  function drawSky(c, t) {
    const w = S.w || {};
    const raw = skyAt(S.tod);
    const storm = clamp(w.cloud || 0, 0, 1);
    const rain = clamp(w.rain || 0, 0, 1);
    const stormAmt = clamp(storm * 0.74 + rain * 0.18, 0, 1);
    sky = {
      top: lerp3(raw.top, [26, 34, 58], stormAmt * 0.82),
      mid: lerp3(raw.mid, [60, 68, 92], stormAmt * 0.8),
      low: lerp3(raw.low, [108, 114, 132], stormAmt * 0.7),
      sun: raw.sun,
      haze: lerp3(raw.haze, [118, 128, 150], stormAmt * 0.62),
      star: raw.star * (1 - stormAmt * 0.88),
      dark: clamp(raw.dark + stormAmt * 0.2, 0, 1)
    };
    todT = S.tod;
    const g = c.createLinearGradient(0, 0, 0, hor + 12);
    g.addColorStop(0, rgb(sky.top));
    g.addColorStop(0.52, rgb(lerp3(sky.top, sky.mid, 0.72)));
    g.addColorStop(0.8, rgb(sky.mid));
    g.addColorStop(1, rgb(sky.low));
    c.fillStyle = g; c.fillRect(0, 0, CW, hor + 14);

    // stars
    if (sky.star > 0.02) {
      c.save();
      for (let i = 0; i < 110; i++) {
        const sx = hash2(i, 7) * CW, sy = hash2(i, 19) * hor * 0.86;
        const a = sky.star * (0.35 + 0.65 * hash2(i, 31)) * (0.7 + 0.3 * Math.sin(t * 1.8 + i * 1.7));
        if (a < 0.05) continue;
        c.fillStyle = "rgba(255,246,225," + a.toFixed(3) + ")";
        const r = hash2(i, 43) > 0.86 ? 1.7 : 1;
        c.fillRect(sx, sy, r, r);
      }
      c.restore();
    }
    // sun / moon glow, eaten by storm cloud
    const st = clamp(todT / 4, 0, 1);
    const sunVis = clamp(1 - storm * 0.94 - rain * 0.25, 0, 1);
    const sunX = CW * 0.67, sunY = hor - lerp(CH * 0.2, CH * 0.015, st);
    const sunR = CH * lerp(0.082, 0.052, st);
    if (sunVis > 0.02) {
      const sg = c.createRadialGradient(sunX, sunY, sunR * 0.2, sunX, sunY, sunR * 5.2);
      sg.addColorStop(0, rgba(sky.sun, 0.52 * sunVis));
      sg.addColorStop(0.35, rgba(sky.haze, 0.22 * sunVis));
      sg.addColorStop(1, rgba(sky.haze, 0));
      c.fillStyle = sg; c.beginPath(); c.arc(sunX, sunY, sunR * 5.2, 0, TAU); c.fill();
      c.fillStyle = rgba(sky.sun, lerp(0.96, 0.88, st) * sunVis);
      c.beginPath(); c.arc(sunX, sunY, sunR, 0, TAU); c.fill();
      if (st > 0.82) {
        c.fillStyle = rgba(sky.mid, 0.55 * (st - 0.8) / 0.2 * sunVis);
        c.beginPath(); c.arc(sunX + sunR * 0.42, sunY - sunR * 0.24, sunR * 0.86, 0, TAU); c.fill();
      }
    }
    // lightning glow behind the cloud deck
    if (w.boltT > 0) {
      const seed = w.boltSeed || 1;
      const lx = CW * (0.14 + hash2(seed, 3) * 0.72), ly = hor - CH * 0.26;
      const flick = (Math.sin(w.boltT * 92) > -0.35 ? 1 : 0.25) * clamp(w.boltT / 0.1, 0, 1);
      const lg = c.createRadialGradient(lx, ly, CH * 0.02, lx, ly, CH * 0.55);
      lg.addColorStop(0, "rgba(214,228,255," + (0.5 * flick).toFixed(3) + ")");
      lg.addColorStop(0.5, "rgba(160,184,255," + (0.18 * flick).toFixed(3) + ")");
      lg.addColorStop(1, "rgba(120,140,200,0)");
      c.fillStyle = lg; c.fillRect(0, 0, CW, hor + 20);
    }
    // high warm streaks
    c.save();
    for (let i = 0; i < 9; i++) {
      const cx = ((hash2(i, 101) * 1.4 - 0.2 + t * 0.0016 * (1 + i * 0.2)) % 1.4) * CW;
      const cy = hor - (0.08 + hash2(i, 61) * 0.3) * hor;
      const cw = (0.1 + hash2(i, 71) * 0.18) * CW, chh = (0.012 + hash2(i, 81) * 0.016) * CH;
      const a = (0.14 + hash2(i, 111) * 0.14) * (1 - storm * 0.7) * (1 - sky.dark * 0.4);
      if (a < 0.015) continue;
      c.fillStyle = rgba(lerp3(sky.haze, sky.mid, 0.35 + hash2(i, 91) * 0.4), a);
      c.beginPath(); c.ellipse(cx, cy, cw, chh, 0, 0, TAU); c.fill();
      c.beginPath(); c.ellipse(cx + cw * 0.5, cy - chh * 0.4, cw * 0.55, chh * 0.8, 0, 0, TAU); c.fill();
    }
    c.restore();

    // storm cumulus bank builds with cloud cover
    if (storm > 0.16) {
      const bank = clamp((storm - 0.16) / 0.84, 0, 1);
      const drift = t * 0.0016 + S.playerZ * 0.0008;
      const bright = lerp3(sky.mid, [150, 160, 180], 0.45);
      const dark = lerp3(sky.top, [16, 22, 40], 0.35);
      c.save();
      for (let layer = 0; layer < 2; layer++) {
        const la = layer === 0 ? 0.55 : 0.8;
        const yBand = hor - CH * (layer === 0 ? 0.31 : 0.19);
        const scale = layer === 0 ? 1.25 : 0.9;
        for (let i = 0; i < 11; i++) {
          const seed = i * 13 + layer * 71;
          const speed = 0.0009 + hash2(seed, 5) * 0.0011;
          const span = 1.5;
          const cx = (((hash2(seed, 7) * span + t * speed * (1 + layer * 0.4) + drift * 0.3) % span) - 0.25) * CW;
          const cy = yBand + (hash2(seed, 9) - 0.5) * CH * 0.1 * scale;
          const cw = (0.09 + hash2(seed, 11) * 0.13) * CW * scale * (0.6 + bank * 0.7);
          const ch = (0.022 + hash2(seed, 17) * 0.03) * CH * scale * (0.5 + bank * 0.8);
          const under = clamp((cy - (hor - CH * 0.34)) / (CH * 0.34), 0, 1);
          const col = lerp3(dark, bright, 0.25 + under * 0.55);
          const baseA = (layer === 0 ? 0.38 : 0.52) * bank * la;
          c.fillStyle = rgba(col, baseA);
          for (let p = 0; p < 4; p++) {
            const ox = (p - 1.5) * cw * 0.42;
            const oy = Math.sin(p * 2.1 + seed) * ch * 0.35;
            c.beginPath();
            c.ellipse(cx + ox, cy + oy, cw * (0.65 + (p % 2) * 0.2), ch * (0.8 + (p === 1 || p === 2 ? 0.5 : 0)), 0, 0, TAU);
            c.fill();
          }
          // moonlit / sunset rim on the cloud heads
          c.fillStyle = rgba(lerp3(sky.low, sky.sun, 0.35), 0.1 * bank * (1 - layer * 0.4));
          c.beginPath(); c.ellipse(cx - cw * 0.25, cy - ch * 0.85, cw * 0.8, ch * 0.42, 0, 0, TAU); c.fill();
        }
      }
      c.restore();
    }
    drawBolt(c, w);
  }

  function drawDistantSkyline(c, p) {
    const storm = clamp((S.w && S.w.cloud) || 0, 0, 1);
    // Sahyadri foothills behind Borivali / Kandivali, fading out as the line enters the city
    const hillA = clamp(1 - p / 0.24, 0, 1);
    if (hillA > 0.015) {
      c.save(); c.globalAlpha = hillA * 0.95;
      for (let layer = 0; layer < 2; layer++) {
        const col = lerp3(lerp3(sky.mid, sky.haze, 0.35), [32, 58, 66], 0.45 + layer * 0.2);
        c.fillStyle = rgb(col);
        c.beginPath();
        c.moveTo(0, hor + 6);
        const baseH = (layer === 0 ? 0.105 : 0.075) * CH;
        for (let x = 0; x <= CW + 20; x += 18) {
          const u = x / CW;
          const h = baseH * (0.52 + 0.3 * Math.sin(u * 4.2 + layer * 1.7) + 0.18 * Math.sin(u * 11.3 + layer * 2.3 + 1) + 0.1 * hash2(layer * 31, Math.floor(x / 18)));
          c.lineTo(x, hor - Math.max(0, h));
        }
        c.lineTo(CW, hor + 6);
        c.closePath(); c.fill();
      }
      // a few pale high-rise clusters at the foot of the hills
      for (let i = 0; i < 9; i++) {
        const hx = (0.05 + hash2(i, 71) * 0.9) * CW, hh = (0.018 + hash2(i, 73) * 0.038) * CH * (1 + hash2(i, 81) * 0.4);
        c.fillStyle = rgba(lerp3(sky.haze, [70, 84, 104], 0.55), 0.55);
        c.fillRect(hx, hor - hh, CW * 0.011 + hash2(i, 79) * CW * 0.01, hh + 4);
      }
      c.restore();
    }
    // two parallax layers of flat silhouettes; slow drift as route progresses
    const layers = [
      { par: 260, base: 0.035, hMin: 0.06, hMax: 0.2, col: lerp3(sky.mid, sky.top, 0.55), litA: 0.25, seed: 5, tile: 15 },
      { par: 520, base: 0.0, hMin: 0.035, hMax: 0.13, col: lerp3(sky.top, [6, 8, 20], 0.55), litA: 0.55, seed: 23, tile: 11 }
    ];
    const drift = S.playerZ * 0.42 + (1 - p) * 0; // constant world-progress scroll
    for (let li = 0; li < layers.length; li++) {
      const L = layers[li];
      const sc = CH / 720;
      const spacing = L.tile * 2.6, period = spacing * 60;
      const travelled = drift * (L.par / 260);
      const startX = -(travelled % period) - spacing;
      const baseIdx = Math.floor(travelled / period) * 60;
      c.save();
      for (let i = 0; i < 72; i++) {
        // hashes are keyed to the slot inside the 60-building period so the wrap is seamless
        const gx = (i + Math.floor(travelled / period) * 60) % 60;
        const bw = (0.7 + hash2(gx, L.seed) * 1.3) * L.tile * 2.6;
        const bh = (L.hMin + Math.pow(hash2(gx, L.seed + 3), 1.8) * (L.hMax - L.hMin)) * CH;
        const bx = startX + i * spacing;
        if (bx > CW + 80) break;
        if (bx + bw < -80) continue;
        const by = hor - bh + L.base * CH;
        c.fillStyle = rgb(L.col);
        c.fillRect(bx, by, bw, bh + 12);
        // water tanks / antennas
        if (hash2(gx, L.seed + 9) > 0.62) {
          c.fillRect(bx + bw * 0.25, by - 5 * sc, bw * 0.16, 5 * sc);
          c.beginPath(); c.ellipse(bx + bw * 0.33, by - 6 * sc, bw * 0.14, 4 * sc, 0, 0, TAU); c.fill();
        }
        if (hash2(gx, L.seed + 13) > 0.8) c.fillRect(bx + bw * 0.68, by - 13 * sc, 1.6 * sc, 13 * sc);
        // windows
        if (li === 1 || sky.dark > 0.2) {
          const cols = Math.max(1, Math.floor(bw / (7 * sc))), rows = Math.max(1, Math.floor(bh / (10 * sc)));
          for (let r = 0; r < rows; r++) for (let q = 0; q < cols; q++) {
            if (hash2(gx * 31 + r * 7, q + L.seed) > 0.62) {
              c.fillStyle = rgba(L.litA > 0.4 ? [255, 214, 120] : [255, 190, 110], L.litA * (0.35 + 0.65 * sky.dark));
              c.fillRect(bx + 4 * sc + q * (bw - 8 * sc) / cols, by + 5 * sc + r * (bh - 8 * sc) / rows, 3.2 * sc, 4.2 * sc);
            }
          }
        }
      }
      c.restore();
    }
    // Bandra–Worli style cable-stayed bridge silhouette around the Bandra/Khar stretch
    const bp = STATIONS[10].p, bq = STATIONS[11].p;
    if (p > bp - 0.14 && p < bq + 0.12) {
      const a = clamp((p - (bp - 0.14)) / 0.08, 0, 1) * clamp(((bq + 0.12) - p) / 0.1, 0, 1);
      const baseY = hor + 2, x0 = CW * 0.04, x1 = CW * 0.62, sc = CH / 720;
      c.save(); c.globalAlpha = a * 0.9;
      c.strokeStyle = rgb(lerp3(sky.top, [8, 10, 24], 0.6)); c.fillStyle = rgb(lerp3(sky.top, [8, 10, 24], 0.62));
      c.lineWidth = 4 * sc; c.beginPath(); c.moveTo(x0, baseY - 4 * sc); c.lineTo(x1, baseY - 4 * sc); c.stroke();
      for (let k = 0; k < 2; k++) {
        const tx = x0 + (x1 - x0) * (k ? 0.68 : 0.3), th = (k ? 66 : 84) * sc;
        c.lineWidth = 4.5 * sc; c.beginPath(); c.moveTo(tx, baseY - 4 * sc); c.lineTo(tx, baseY - th); c.stroke();
        for (let s = -3; s <= 3; s++) {
          if (!s) continue;
          c.lineWidth = 1.1 * sc; c.beginPath(); c.moveTo(tx, baseY - th); c.lineTo(tx + s * 13 * sc, baseY - 4 * sc); c.stroke();
        }
      }
      c.restore();
    }
  }

  function drawBackdrop(c, t) {
    setupView();
    drawSky(c, t);
    drawDistantSkyline(c, progress());
    // ground below horizon
    const gg = c.createLinearGradient(0, hor, 0, CH);
    gg.addColorStop(0, rgb(lerp3(sky.haze, [12, 14, 28], 0.72)));
    gg.addColorStop(0.3, "#141828");
    gg.addColorStop(1, "#0b0d18");
    c.fillStyle = gg; c.fillRect(0, hor, CW, CH - hor);
  }

  /* ---------------- Track-side scenery (per strip) ---------------- */
  function themeForZ(z) {
    const st = STATIONS[nearestStationIdx(z)];
    return THEMES[st.theme] || THEMES.suburb;
  }
  function drawWaterStrip(c, k, z0, z1, side, t) {
    const x0 = side * 9.5, x1 = side * 46;
    const a = project(x0, -2.3, z0), b = project(x0, -2.3, z1), d = project(x1, -2.3, z1), e = project(x1, -2.3, z0);
    if (!a || !b || !d || !e) return;
    const cA = lerp3(sky.low, [18, 36, 72], 0.76), cB = lerp3(sky.top, [10, 22, 48], 0.72);
    const g = c.createLinearGradient(0, b.y, 0, a.y);
    g.addColorStop(0, rgb(cA)); g.addColorStop(1, rgb(cB));
    quad3(c, [b, a, e, d], g);
    // shimmering glints
    for (let i = 0; i < 3; i++) {
      const zz = z0 + (z1 - z0) * ((i + 0.5) / 3);
      const gx = side * (12 + ((k * 7 + i * 11) % 28));
      const p1 = project(gx - side * 2.2, -2.28, zz), p2 = project(gx + side * 1.6, -2.28, zz);
      if (p1 && p2) { line3(c, p1, p2, rgba(sky.sun, 0.16 + 0.1 * Math.sin((t || 0) + i)), Math.max(1, p1.s * 0.06)); }
    }
  }
  function drawTracksideBuilding(c, side, gz, idx, theme, t) {
    const h1 = hash2(gz, idx * 13 + (side > 0 ? 101 : 202));
    const h2 = hash2(gz, idx * 17 + (side > 0 ? 303 : 404));
    const h3 = hash2(gz, idx * 19 + 505);
    const sc = CH / 720;
    const isTower = h3 < theme.tower && theme.hMax > 12;
    const dist = (isTower ? 11 : 7.6) + h1 * (isTower ? 2 : 4.2);
    const x = side * dist;
    const w = (isTower ? 5.5 : 4.6) + h2 * 4.2;
    const height = (isTower ? theme.hMax * (0.68 + h2 * 0.4) : theme.hMin + Math.pow(h1, 1.5) * (theme.hMax - theme.hMin)) + 1.0;
    const zA = gz - w * 0.5, zB = gz + w * 0.5;
    const pA0 = project(x, -2.6, zA), pA1 = project(x, height, zA), pB0 = project(x, -2.6, zB), pB1 = project(x, height, zB);
    if (!pA0 || !pA1 || !pB0 || !pB1) return;
    if (Math.min(pA0.x, pB0.x, pA1.x, pB1.x) > CW + 60 || Math.max(pA0.x, pB0.x, pA1.x, pB1.x) < -60) return;
    if (Math.max(pA0.y, pB0.y) < hor - CH * 0.5) return;
    const wall = theme.walls[Math.floor(h2 * theme.walls.length) % theme.walls.length];
    // face toward the track (near-side end slightly offset for depth)
    const depth = 2.6 + h1 * 2.4;
    const pC0 = project(x + side * depth, -2.6, zA), pC1 = project(x + side * depth, height - 1.2, zA);
    // side wall facing camera at zA
    if (pC0 && pC1) {
      quad3(c, [pA0, pA1, pC1, pC0], rgb(lerp3([18, 20, 38], [46, 50, 82], 0.4 + 0.3 * sky.dark)));
    }
    // track-facing facade
    const fg = c.createLinearGradient(0, pA1.y, 0, pA0.y);
    fg.addColorStop(0, rgb(lerp3(sky.top, [60, 70, 110], 0.30)));
    fg.addColorStop(0.45, rgb(lerp3([52, 58, 94], sky.top, 0.25 + sky.dark * 0.2)));
    fg.addColorStop(1, rgb(lerp3([22, 24, 42], sky.top, 0.2)));
    quad3(c, [pA0, pA1, pB1, pB0], fg);
    // rim light from sunset / city glow
    line3(c, pA1, pB1, rgba(sky.haze, 0.35 + 0.25 * (1 - sky.dark)), Math.max(1, sc * 1.6));
    // windows
    const cols = Math.max(2, Math.round(w / 2.1)), rows = Math.max(2, Math.round(height / 2.2));
    const litP = 0.24 + sky.dark * 0.42;
    for (let r = 0; r < rows; r++) for (let q = 0; q < cols; q++) {
      if (hash2(gz * 3 + r, q * 5 + (side > 0 ? 7 : 3)) > 0.42) {
        const u0 = (q + 0.28) / cols, u1 = (q + 0.72) / cols;
        const v0 = 0.10 + (r + 0.22) / rows * 0.84, v1 = 0.10 + (r + 0.7) / rows * 0.84;
        const lit = hash2(gz * 7 + r * 3, q * 11 + 13) < litP;
        const wx0 = lerp(lerp(pA0.x, pB0.x, u0), lerp(pA1.x, pB1.x, u0), v0);
        const wy0 = lerp(lerp(pA0.y, pB0.y, u0), lerp(pA1.y, pB1.y, u0), v0);
        const wx1 = lerp(lerp(pA0.x, pB0.x, u1), lerp(pA1.x, pB1.x, u1), v1);
        const wy1 = lerp(lerp(pA0.y, pB0.y, u1), lerp(pA1.y, pB1.y, u1), v1);
        if (pA0.dz > 42 && Math.abs(wx1 - wx0) < 2) continue;
        c.fillStyle = lit ? rgba([255, 205, 112], 0.62 + 0.3 * hash2(gz + q, r + 3)) : "rgba(12,16,34,.5)";
        c.fillRect(Math.min(wx0, wx1), Math.min(wy0, wy1), Math.abs(wx1 - wx0), Math.abs(wy1 - wy0));
      }
    }
    // roof silhouette details: water tank, antenna, hoarding
    if (isTower) {
      const tp = project(x, height, gz);
      if (tp) {
        c.fillStyle = rgba(sky.low, 0.4); c.fillRect(tp.x - 1.2 * sc, tp.y - 18 * sc, 2.4 * sc, 18 * sc);
        c.fillStyle = "#ff5a4e"; c.beginPath(); c.arc(tp.x, tp.y - 19 * sc, 2.2 * sc, 0, TAU); c.fill();
      }
    } else if (h3 > 0.55) {
      // water tank on stilts
      const tx = (pA0.x + pB0.x) * 0.5, tyA = (pA1.y + pB1.y) * 0.5, tyB = (pA0.y + pB0.y) * 0.5;
      const tw = Math.abs(pB0.x - pA0.x) * 0.2, th = Math.abs(tyB - tyA) * 0.13;
      c.fillStyle = "rgba(8,10,22,.75)"; c.fillRect(tx - tw * 0.5, tyA - th, tw, th);
      c.fillStyle = "rgba(255,255,255,.08)"; c.fillRect(tx - tw * 0.5, tyA - th, tw, th * 0.28);
    }
    if (theme.chimney && h3 > 0.62) {
      const cp = project(x + side * 3.5, 0, gz + 2.2);
      if (cp) {
        const ch = (11 + h1 * 7) * cp.s;
        c.fillStyle = "rgba(22,24,42,.92)"; c.fillRect(cp.x - 1.6 * cp.s, cp.y - ch, 3.2 * cp.s, ch);
        c.fillStyle = "rgba(255,170,90,.22)";
        c.beginPath(); c.ellipse(cp.x, cp.y - ch - 5 * cp.s, 11 * cp.s, 5 * cp.s, 0, 0, TAU); c.fill();
      }
    }
  }
  function drawTree(c, side, z, idx) {
    const h = hash2(idx, side > 0 ? 41 : 43);
    const x = side * (5.2 + h * 1.6), gz = z;
    const base = project(x, -2.4, gz), top = project(x, 3.2 + h * 2.6, gz);
    if (!base || !top) return;
    const k = base.s, midX = base.x, midY = lerp(base.y, top.y, 0.42);
    const isPalm = hash2(idx, side > 0 ? 47 : 53) < 0.38;
    if (isPalm) {
      // monsoon palm: leaning trunk + fan of fronds
      const lean = (hash2(idx, 59) - 0.5) * k * 1.0;
      const trunkTop = { x: base.x + lean, y: base.y - k * (2.7 + h * 0.9) };
      c.strokeStyle = rgb(lerp3([48, 40, 34], sky.top, 0.12));
      c.lineWidth = Math.max(1.4, k * 0.16); c.lineCap = "round";
      c.beginPath(); c.moveTo(base.x, base.y); c.quadraticCurveTo(base.x + lean * 0.3, (base.y + trunkTop.y) * 0.5, trunkTop.x, trunkTop.y); c.stroke();
      c.strokeStyle = "rgba(255,220,160,.1)"; c.lineWidth = Math.max(1, k * 0.05);
      c.beginPath(); c.moveTo(base.x - k * 0.05, base.y); c.quadraticCurveTo(base.x + lean * 0.3 - k * 0.05, (base.y + trunkTop.y) * 0.5, trunkTop.x - k * 0.05, trunkTop.y); c.stroke();
      const frondCol = rgb(lerp3([18, 38, 30], sky.top, 0.2));
      const frondCol2 = rgb(lerp3([28, 52, 34], sky.haze, 0.16));
      for (let f = 0; f < 7; f++) {
        const a = -Math.PI * 0.95 + (f / 6) * Math.PI * 0.9 + (hash2(idx * 5 + f, 67) - 0.5) * 0.25;
        const fl = k * (1.1 + hash2(idx + f, 69) * 0.8);
        const ex = trunkTop.x + Math.cos(a) * fl;
        const ey = trunkTop.y + Math.sin(a) * fl * 0.55 + fl * 0.18;
        c.strokeStyle = f % 2 ? frondCol : frondCol2;
        c.lineWidth = Math.max(1.4, k * 0.13); c.lineCap = "round";
        c.beginPath(); c.moveTo(trunkTop.x, trunkTop.y);
        c.quadraticCurveTo(trunkTop.x + Math.cos(a) * fl * 0.55, trunkTop.y + Math.sin(a) * fl * 0.35 - k * 0.15, ex, ey); c.stroke();
      }
      c.fillStyle = "#3a2a1e"; c.beginPath(); c.arc(trunkTop.x, trunkTop.y + k * 0.08, Math.max(1, k * 0.13), 0, TAU); c.fill();
      return;
    }
    const dark = rgb(lerp3([16, 24, 34], sky.top, 0.22));
    c.strokeStyle = rgb(lerp3([26, 20, 28], sky.top, 0.12)); c.lineWidth = Math.max(1.5, k * 0.22); c.lineCap = "round";
    c.beginPath(); c.moveTo(base.x, base.y); c.lineTo(base.x, midY); c.stroke();
    // layered canopy
    for (let i = 0; i < 6; i++) {
      const a = hash2(idx * 5 + i, side > 0 ? 51 : 57) * TAU;
      const rx = (0.95 + hash2(idx + i, 61) * 1.05) * k, ry = rx * 0.72;
      const cx = base.x + Math.cos(a) * k * 0.85, cy = midY - k * 0.65 + Math.sin(a) * k * 0.7;
      c.fillStyle = i % 2 ? dark : rgb(lerp3([20, 32, 38], sky.top, 0.2));
      c.beginPath(); c.ellipse(cx, cy, rx, ry, 0, 0, TAU); c.fill();
    }
    // warm rim on canopy
    c.fillStyle = rgba(sky.haze, 0.1 + 0.12 * (1 - sky.dark));
    c.beginPath(); c.ellipse(base.x - k * 0.5, midY - k * 0.85, k * 0.95, k * 0.45, -0.4, 0, TAU); c.fill();
    c.fillStyle = rgba([255, 230, 180], 0.06 + S.w.wet * 0.05);
    c.beginPath(); c.ellipse(base.x + k * 0.4, midY - k * 0.6, k * 0.7, k * 0.3, 0.3, 0, TAU); c.fill();
  }
  function drawMast(c, side, gz) {
    const x = side * 4.5;
    const b = project(x, -2.8, gz), t = project(x, 7.2, gz), a = project(x - side * 2.4, 6.1, gz);
    if (!b || !t) return;
    const k = b.s;
    const col = "#171a29";
    c.strokeStyle = col; c.lineCap = "round";
    c.lineWidth = Math.max(2, k * 0.22);
    c.beginPath(); c.moveTo(b.x, b.y); c.lineTo(t.x, t.y); c.stroke();
    if (a) { c.lineWidth = Math.max(1.5, k * 0.13); c.beginPath(); c.moveTo(t.x, t.y); c.lineTo(a.x, a.y); c.stroke(); }
    // insulator
    c.fillStyle = "#8fa0bb";
    c.beginPath(); c.arc(t.x, t.y, Math.max(1.2, k * 0.12), 0, TAU); c.fill();
    // warning sign
    if (k > 14) {
      c.fillStyle = "#f4c321"; c.fillRect(t.x - k * 0.3, t.y + k * 0.5, k * 0.6, k * 0.5);
      c.fillStyle = "#14172a"; c.fillRect(t.x - k * 0.06, t.y + k * 0.58, k * 0.12, k * 0.22);
    }
  }

  /* ---------------- Roof, gap, stations ---------------- */
  const STRIP = 2.2;
  function roofline(a, b) {
    // linear mix helper for projected segments
    return { x: a.x + (b.x - a.x), y: a.y + (b.y - a.y) };
  }
  function drawGapPiece(c, z0, z1, bnd) {
    const xa = -ROOF_HALF, xb = ROOF_HALF;
    const za = Math.max(z0, bnd - GAP_HALF), zb = Math.min(z1, bnd + GAP_HALF);
    if (zb <= za + 0.001) return;
    const a0 = project(xa, -2.1, za), b0 = project(xb, -2.1, za), a1 = project(xa, -2.1, zb), b1 = project(xb, -2.1, zb);
    if (!a0 || !b0 || !a1 || !b1) return;
    // dark well between coaches
    quad3(c, [b0, a0, a1, b1], "#080a13");
    // ballast and sleepers far below
    const sl0 = project(-2.8, -2.3, za), sr0 = project(2.8, -2.3, za);
    if (sl0 && sr0 && Math.abs(sr0.x - sl0.x) > 4) {
      for (let zz = za + 0.18; zz < zb; zz += 0.34) {
        const s0 = project(-2.8, -2.3, zz), s1 = project(2.8, -2.3, zz);
        if (s0 && s1) line3(c, s0, s1, "rgba(120,104,96,.36)", Math.max(1, s0.s * 0.055));
      }
    }
    // rails far below
    for (let i = -1; i <= 1; i++) {
      const r0 = project(i * 0.7, -1.95, za), r1 = project(i * 0.7, -1.95, zb);
      if (r0 && r1) {
        line3(c, r0, r1, "rgba(126,142,176,.55)", Math.max(1.2, r0.s * 0.06));
        line3(c, r0, r1, "rgba(226,236,255,.35)", Math.max(0.8, r0.s * 0.022));
      }
    }
    // far coach's end wall (gangway, window slits, buffers)
    const zf = bnd + GAP_HALF;
    const wl = project(-ROOF_HALF * 0.98, 0.02, zf), wr = project(ROOF_HALF * 0.98, 0.02, zf);
    const wbl = project(-ROOF_HALF * 0.98, -2.05, zf), wbr = project(ROOF_HALF * 0.98, -2.05, zf);
    if (wl && wr && wbl && wbr) {
      const eg = c.createLinearGradient(0, wl.y, 0, wbl.y);
      eg.addColorStop(0, rgb(lerp3([150, 158, 182], sky.low, 0.2)));
      eg.addColorStop(0.5, "#8f97b0");
      eg.addColorStop(1, "#3a4158");
      quad3(c, [wl, wr, wbr, wbl], eg, "#101424", Math.max(1.2, wl.s * 0.05));
      // purple livery band
      const b0 = project(-ROOF_HALF * 0.98, -0.62, zf), b1 = project(ROOF_HALF * 0.98, -0.62, zf);
      const b2 = project(ROOF_HALF * 0.98, -0.9, zf), b3 = project(-ROOF_HALF * 0.98, -0.9, zf);
      if (b0 && b1 && b2 && b3) quad3(c, [b0, b1, b2, b3], "#6d2f89");
      // gangway doorway
      const d0 = project(-0.62, -0.08, zf), d1 = project(0.62, -0.08, zf);
      const d2 = project(0.62, -1.86, zf), d3 = project(-0.62, -1.86, zf);
      if (d0 && d1 && d2 && d3) {
        quad3(c, [d0, d1, d2, d3], "#161c2e", "#0a0d18", Math.max(1, wl.s * 0.04));
        const g0 = project(-0.48, -0.2, zf), g1 = project(0.48, -0.2, zf);
        const g2 = project(0.48, -1.7, zf), g3 = project(-0.48, -1.7, zf);
        if (g0 && g1 && g2 && g3) quad3(c, [g0, g1, g2, g3], "#232a40");
        const mk = project(0, -0.94, zf);
        if (mk) { c.fillStyle = "rgba(244,195,33,.8)"; circ(c, mk.x, mk.y, Math.max(1.2, wl.s * 0.045)); c.fill(); }
      }
      // side cab window slits
      for (let side = -1; side <= 1; side += 2) {
        const wx0 = project(side * 1.55 - 0.28, -0.26, zf), wx1 = project(side * 1.55 + 0.28, -0.26, zf);
        const wy0 = project(side * 1.55 + 0.28, -0.5, zf), wy1 = project(side * 1.55 - 0.28, -0.5, zf);
        if (wx0 && wx1 && wy0 && wy1) quad3(c, [wx0, wx1, wy0, wy1], "rgba(12,18,34,.82)");
      }
      // hazard chevrons along the skirt
      const h0 = project(-ROOF_HALF * 0.7, -1.94, zf), h1 = project(ROOF_HALF * 0.7, -1.94, zf);
      if (h0 && h1) line3(c, h0, h1, "rgba(244,195,33,.6)", Math.max(1, wl.s * 0.05));
    }
    // coupling bar + buffer faces
    const c0 = project(-0.52, -0.34, za), c1 = project(0.52, -0.34, za), c2 = project(0.52, -0.34, zb), c3 = project(-0.52, -0.34, zb);
    if (c0 && c1 && c2 && c3) quad3(c, [c0, c1, c2, c3], "#1a2036", "#0c0f1c", Math.max(1, c0.s * 0.05));
    const bm = bnd;
    for (let side = -1; side <= 1; side += 2) {
      const bp = project(side * 0.82, -0.68, bm);
      if (bp && bp.s > 2) {
        c.fillStyle = "#2b3350"; c.strokeStyle = "#0b0e1a"; c.lineWidth = Math.max(1, bp.s * 0.035);
        c.beginPath(); c.ellipse(bp.x, bp.y, 0.24 * bp.s, 0.26 * bp.s, 0, 0, TAU); c.fill(); c.stroke();
        c.fillStyle = "#7b86a4"; c.beginPath(); c.ellipse(bp.x, bp.y, 0.12 * bp.s, 0.14 * bp.s, 0, 0, TAU); c.fill();
      }
    }
    // warning hazard strip on the near coach roof edge
    const t0 = project(-ROOF_HALF + 0.3, 0.01, bnd - GAP_HALF - 0.12), t1 = project(ROOF_HALF - 0.3, 0.01, bnd - GAP_HALF - 0.12);
    if (t0 && t1) {
      const n = 14;
      for (let i = 0; i < n; i++) {
        const u0 = i / n, u1 = (i + 1) / n;
        line3(c, { x: lerp(t0.x, t1.x, u0), y: lerp(t0.y, t1.y, u0) }, { x: lerp(t0.x, t1.x, u1), y: lerp(t0.y, t1.y, u1) }, i % 2 ? "#f4c321" : "#14172a", Math.max(1.5, t0.s * 0.1));
      }
    }
  }
  function drawRoofPiece(c, z0, z1, k, t) {
    // gaps at coach boundaries first (painter far-to-near)
    const g0 = Math.ceil((z0 - GAP_HALF) / COACH_LEN), g1 = Math.floor((z1 + GAP_HALF) / COACH_LEN);
    for (let g = g0; g <= g1; g++) {
      const bnd = g * COACH_LEN;
      if (bnd <= 1) continue;
      drawGapPiece(c, z0, z1, bnd);
    }
    // roof segments overlapped by this strip
    const c0 = Math.floor(z0 / COACH_LEN), c1 = Math.floor(z1 / COACH_LEN);
    for (let ck = c0; ck <= c1; ck++) {
      const start = ck * COACH_LEN + GAP_HALF, end = (ck + 1) * COACH_LEN - GAP_HALF;
      const za = Math.max(z0, start), zb = Math.min(z1, end);
      if (zb <= za + 0.001) continue;
      drawRoofSeg(c, za, zb, ck, end, z0, z1);
    }
  }
  function drawRoofSeg(c, za, zb, ck, end, sz0, sz1) {
    const L0 = project(-ROOF_HALF, 0, za), R0 = project(ROOF_HALF, 0, za);
    const L1 = project(-ROOF_HALF, 0, zb), R1 = project(ROOF_HALF, 0, zb);
    if (!L0 || !R0 || !L1 || !R1) return;
    const sNear = L0.s, dz = L0.dz;
    const wet = clamp((S.w && S.w.wet) || 0, 0, 1);
    const lw = Math.max(1.2, Math.min(4, sNear * 0.05));
    const liveryOld = ((ck % 5) + 5) % 5 === 3;
    // side walls — Siemens-style white/purple or an old cream/red rake
    const skBot = -1.5;
    for (let side = -1; side <= 1; side += 2) {
      const sx = side * ROOF_HALF * 1.025;
      const topN = side < 0 ? L0 : R0, topF = side < 0 ? L1 : R1;
      const botN = project(sx, skBot, za), botF = project(sx, skBot, zb);
      if (!botN || !botF) continue;
      quad3(c, [botF, topF, topN, botN], liveryOld ? "#b8a894" : "#c7cad7", "#151a2c", lw);
      if (dz < 62) {
        const gutN = project(sx, -0.06, za), gutF = project(sx, -0.06, zb);
        if (gutN && gutF) line3(c, gutN, gutF, "rgba(22,26,44,.55)", Math.max(1, sNear * 0.03));
        const winTopN = project(sx, -0.15, za), winTopF = project(sx, -0.15, zb);
        const winBotN = project(sx, -0.46, za), winBotF = project(sx, -0.46, zb);
        if (winTopN && winTopF && winBotN && winBotF) {
          quad3(c, [winTopF, winTopN, winBotN, winBotF], "rgba(15,21,40,.88)");
          if (dz < 32) {
            const step = 3.2;
            const m0 = Math.ceil(za / step), m1 = Math.floor(zb / step);
            for (let m = m0; m <= m1; m++) {
              const za2 = Math.max(za, m * step + 0.8), zb2 = Math.min(zb, m * step + 2.55);
              if (zb2 <= za2) continue;
              const lit = hash2(m + ck * 17 + (side > 0 ? 9 : 3), 333) < (0.2 + sky.dark * 0.42);
              const a0 = project(sx, -0.19, za2), a1 = project(sx, -0.19, zb2);
              const b1 = project(sx, -0.42, zb2), b0 = project(sx, -0.42, za2);
              if (a0 && a1 && b1 && b0) quad3(c, [a1, a0, b0, b1], lit ? "rgba(255,206,120,.82)" : "rgba(44,62,96,.55)");
            }
          }
        }
        const stTopN = project(sx, -0.53, za), stTopF = project(sx, -0.53, zb);
        const stBotN = project(sx, -0.78, za), stBotF = project(sx, -0.78, zb);
        if (stTopN && stTopF && stBotN && stBotF) {
          quad3(c, [stTopF, stTopN, stBotN, stBotF], liveryOld ? "#963f37" : "#6d2f89");
        }
        const lowN = project(sx, -1.05, za), lowF = project(sx, -1.05, zb);
        if (lowN && lowF) line3(c, lowN, lowF, "rgba(24,28,46,.45)", Math.max(1, sNear * 0.035));
      }
    }
    // roof slab
    const baseCol = ck % 2 ? [116, 128, 156] : [108, 120, 148];
    const g = c.createLinearGradient(0, L1.y, 0, L0.y);
    g.addColorStop(0, rgb(lerp3([124, 136, 164], sky.low, 0.2)));
    g.addColorStop(0.55, rgb(lerp3(baseCol, [56, 66, 92], wet * 0.42)));
    g.addColorStop(1, rgb(lerp3([96, 108, 136], sky.top, 0.16)));
    quad3(c, [L0, R0, R1, L1], g);
    // rain sheen on the wet roof
    if (wet > 0.04 && dz < 80) {
      const sg2 = c.createLinearGradient(0, L1.y, 0, L0.y);
      sg2.addColorStop(0, "rgba(198,224,255,0)");
      sg2.addColorStop(0.45, "rgba(198,224,255," + (0.16 * wet).toFixed(3) + ")");
      sg2.addColorStop(0.72, "rgba(226,238,255," + (0.08 * wet).toFixed(3) + ")");
      sg2.addColorStop(1, "rgba(198,224,255,0)");
      quad3(c, [L0, R0, R1, L1], sg2);
    }
    // outer dark edges + near-end lip
    line3(c, L0, L1, "#1c2238", lw); line3(c, R0, R1, "#1c2238", lw);
    line3(c, L0, R0, "rgba(28,34,56,.5)", Math.max(1, lw * 0.7));
    line3(c, L1, R1, "rgba(28,34,56,.35)", Math.max(1, lw * 0.5));
    // roof detailing only when reasonably close
    if (dz < 78) {
      // yellow safety line along both edges
      for (let side = -1; side <= 1; side += 2) {
        const xi = side * (ROOF_HALF - 0.5), xo = side * (ROOF_HALF - 0.22);
        const q0 = project(xi, 0.012, za), q1 = project(xo, 0.012, za), q2 = project(xo, 0.012, zb), q3 = project(xi, 0.012, zb);
        if (q0 && q1 && q2 && q3) quad3(c, [q0, q1, q2, q3], "rgba(244,195,33,.9)");
      }
      // center rib lines + cable conduit
      for (let side = -1; side <= 1; side += 2) {
        const a = project(side * 1.1, 0.012, za), b = project(side * 1.1, 0.012, zb);
        if (a && b) line3(c, a, b, "rgba(28,34,56,.42)", Math.max(1, sNear * 0.028));
      }
      const ca = project(0.02, 0.015, za), cb = project(0.02, 0.015, zb);
      if (ca && cb && dz < 48) line3(c, ca, cb, "rgba(36,42,64,.5)", Math.max(1, sNear * 0.022));
      // panel seams
      const m0 = Math.ceil(za / 2.5) * 2.5;
      for (let m = m0; m < zb; m += 2.5) {
        const a = project(-ROOF_HALF + 0.18, 0.012, m), b = project(ROOF_HALF - 0.18, 0.012, m);
        if (a && b) line3(c, a, b, "rgba(24,30,50,.4)", Math.max(1, sNear * 0.026));
      }
      // rivet/hatch lines and roof vents on some panels
      if (dz < 46) {
        const pm = Math.floor(za / 2.5);
        for (let m = pm; m <= pm + 1; m++) {
          const vh = hash2(m + ck * 131, 211);
          if (vh < 0.32) continue;
          const vz = m * 2.5 + 1.25; if (vz < za || vz > zb) continue;
          const vx = vh > 0.66 ? 1.95 : -1.95;
          const vp = project(vx, 0.03, vz); if (!vp) continue;
          c.fillStyle = "#5b6684"; c.strokeStyle = "#262e48"; c.lineWidth = Math.max(1, vp.s * 0.03);
          c.beginPath(); c.ellipse(vp.x, vp.y, 0.34 * vp.s, 0.13 * vp.s, 0, 0, TAU); c.fill(); c.stroke();
          c.beginPath(); c.ellipse(vp.x, vp.y, 0.2 * vp.s, 0.075 * vp.s, 0, 0, TAU); c.stroke();
          // small roof blower / junction box near the edge
          if (dz < 34 && vh > 0.72) {
            drawBox3(c, vx > 0 ? 2.25 : -2.25, vz + 0.5, 0.52, 0.15, 0.36, {
              top: "#9aa4bb", front: "#69738a", side: "#4c5670", outline: "#1b2034"
            }, 0.0, Math.max(1, vp.s * 0.022));
          }
        }
        // puddles collect on wet panels
        if (wet > 0.12 && dz < 56) {
          for (let m = pm - 1; m <= pm + 2; m++) {
            const hp = hash2(m + ck * 19, 811);
            if (hp < 0.55) continue;
            const pz = m * 2.5 + 0.9; if (pz < za || pz > zb) continue;
            const px = (hash2(m + ck * 7, 823) - 0.5) * 3.4;
            const pp = project(px, 0.016, pz); if (!pp) continue;
            const rx = (0.42 + hp * 0.36) * pp.s, ry = rx * 0.3;
            c.fillStyle = rgba(lerp3([150, 184, 232], sky.low, 0.45), 0.2 * wet);
            c.beginPath(); c.ellipse(pp.x, pp.y, rx, ry, 0, 0, TAU); c.fill();
            c.fillStyle = "rgba(230,242,255," + (0.16 * wet).toFixed(3) + ")";
            c.beginPath(); c.ellipse(pp.x - rx * 0.22, pp.y - ry * 0.28, rx * 0.42, ry * 0.28, 0, 0, TAU); c.fill();
          }
        }
      }
      // gap-edge hazard line at coach ends
      if (end >= sz0 && end <= sz1 + 0.001) {
        const a = project(-ROOF_HALF + 0.2, 0.02, end - 0.16), b = project(ROOF_HALF - 0.2, 0.02, end - 0.16);
        if (a && b) line3(c, a, b, "rgba(244,195,33,.7)", Math.max(1.4, sNear * 0.05));
      }
    }
  }

  /* ---------------- Station scenery ---------------- */
  function drawPillar(c, side, z) {
    const x = side * 7.2;
    const b = project(x, -0.55, z), tp = project(x, 3.0, z);
    if (!b || !tp) return;
    const w = Math.max(1.5, b.s * 0.18);
    c.strokeStyle = "#161b30"; c.lineWidth = w + Math.max(1, b.s * 0.05); c.lineCap = "butt";
    c.beginPath(); c.moveTo(b.x, b.y); c.lineTo(tp.x, tp.y); c.stroke();
    c.strokeStyle = "#3d4767"; c.lineWidth = w * 0.6;
    c.beginPath(); c.moveTo(b.x - w * 0.2, b.y); c.lineTo(tp.x - w * 0.2, tp.y); c.stroke();
  }
  function drawStationSign(c, x, y, z, st, sub) {
    const p = project(x, y, z); if (!p) return;
    const sc = p.s;
    if (p.dz > 95) return;
    const w = 3.5 * sc, h = 0.88 * sc;
    if (w < 10) return;
    c.save();
    c.fillStyle = "rgba(5,7,16,.45)"; rr(c, p.x - w / 2 + 3 * (sc / 90), p.y - h / 2 + 4 * (sc / 90), w, h, h * 0.16); c.fill();
    c.fillStyle = "#f2e6c9"; rr(c, p.x - w / 2, p.y - h / 2, w, h, h * 0.16); c.fill();
    c.lineWidth = Math.max(1.4, h * 0.075); c.strokeStyle = "#0f1428"; rr(c, p.x - w / 2, p.y - h / 2, w, h, h * 0.16); c.stroke();
    c.fillStyle = "#f4c321"; rr(c, p.x - w / 2 + h * 0.14, p.y - h / 2 + h * 0.11, w - h * 0.28, h * 0.15, h * 0.05); c.fill();
    c.fillStyle = "#0f1428"; c.textAlign = "center"; c.textBaseline = "middle";
    let fs = h * 0.5;
    c.font = fs + "px Bangers, cursive";
    if (c.measureText(st.en.toUpperCase()).width > w * 0.86) { fs *= (w * 0.86) / c.measureText(st.en.toUpperCase()).width; c.font = fs + "px Bangers, cursive"; }
    c.fillText(st.en.toUpperCase(), p.x, p.y + h * 0.17);
    if (sub) {
      c.font = (h * 0.23) + "px Mukta, sans-serif"; c.fillStyle = "rgba(15,20,40,.72)";
      c.fillText(st.mr + " · " + st.hi, p.x, p.y - h * 0.5 - h * 0.18);
    }
    c.restore();
  }
  function drawCrowdPerson(c, x, z, idx, t) {
    const p = project(x, -0.55, z); if (!p) return;
    const sc = p.s, h = 1.58 * sc;
    if (h < 6) return;
    const set = [
      ["#d9d3c3", "#313a5c"], ["#e9a23b", "#20263f"], ["#d65b4a", "#2c3352"], ["#5fae8d", "#252c48"],
      ["#e8e4ef", "#3a3f63"], ["#c56aa0", "#252b45"], ["#7fa6e0", "#2a3050"]
    ];
    const cols = set[idx % set.length];
    const bob = Math.sin((t || 0) * 1.7 + idx * 1.3) * h * 0.012;
    const umbrella = ((S.w && S.w.wet > 0.22) || hash2(idx, 907) < 0.42);
    c.save();
    c.fillStyle = "rgba(4,6,14,.32)";
    c.beginPath(); c.ellipse(p.x, p.y + h * 0.02, h * 0.2, h * 0.055, 0, 0, TAU); c.fill();
    if (umbrella) {
      const ucols = ["#1b2547", "#8f2d37", "#2b2b36", "#c58a1d", "#2c5a58", "#57407a"];
      const uc = ucols[(idx * 7 + 3) % ucols.length];
      const uy = p.y - h * 1.02 + bob;
      c.strokeStyle = "#111421"; c.lineWidth = Math.max(1, h * 0.028);
      c.beginPath(); c.moveTo(p.x, p.y - h * 0.52 + bob); c.lineTo(p.x, uy); c.stroke();
      c.fillStyle = uc; c.strokeStyle = "rgba(8,10,20,.8)"; c.lineWidth = Math.max(1, h * 0.022);
      c.beginPath(); c.arc(p.x, uy + h * 0.02, h * 0.34, Math.PI, TAU); c.closePath(); c.fill(); c.stroke();
      c.fillStyle = "rgba(255,255,255,.16)";
      c.beginPath(); c.arc(p.x - h * 0.12, uy + h * 0.01, h * 0.15, Math.PI * 1.05, Math.PI * 1.5); c.lineTo(p.x - h * 0.02, uy); c.closePath(); c.fill();
    }
    c.fillStyle = cols[1]; rr(c, p.x - h * 0.105, p.y - h * 0.46 + bob, h * 0.095, h * 0.44, h * 0.04); c.fill();
    rr(c, p.x + h * 0.01, p.y - h * 0.46 + bob, h * 0.095, h * 0.44, h * 0.04); c.fill();
    c.fillStyle = cols[0]; rr(c, p.x - h * 0.13, p.y - h * 0.8 + bob, h * 0.26, h * 0.38, h * 0.09); c.fill();
    c.strokeStyle = "rgba(9,11,22,.8)"; c.lineWidth = Math.max(1, h * 0.028); rr(c, p.x - h * 0.13, p.y - h * 0.8 + bob, h * 0.26, h * 0.38, h * 0.09); c.stroke();
    c.fillStyle = "#b9794f"; circ(c, p.x, p.y - h * 0.875 + bob, h * 0.093); c.fill();
    c.fillStyle = "#121321";
    c.beginPath(); c.arc(p.x, p.y - h * 0.9 + bob, h * 0.098, Math.PI, TAU); c.fill();
    c.restore();
  }
  /* ---------------- Extra trackside set dressing ---------------- */
  function drawAdjacentRails(c, z0, z1) {
    for (let side = -1; side <= 1; side += 2) {
      for (let r = 0; r < 2; r++) {
        const a = project(side * (6.35 + r * 1.05), -2.44, z0);
        const b = project(side * (6.35 + r * 1.05), -2.44, z1);
        if (!a || !b || b.dz > 76) continue;
        line3(c, a, b, "rgba(18,21,34,.88)", Math.max(1.2, a.s * 0.07));
        line3(c, a, b, "rgba(170,184,212,.35)", Math.max(0.8, a.s * 0.026));
      }
    }
  }
  function drawSideTrainStrip(c, z0, z1, mid, k, t) {
    const cell = Math.round((mid - 24) / 78);
    const center = cell * 78 + 24;
    if (Math.abs(mid - center) > 23.4) return;
    if (hash2(cell, 911) > 0.64) return;
    const th = themeForZ(mid);
    const side = hash2(cell, 929) < 0.36 ? -1 : 1;
    if (side > 0 && th.water) return;
    for (let i = 0; i < STATIONS.length; i++) {
      if (Math.abs(mid - STATIONS[i].z) < 46) return;
    }
    const za = Math.max(z0, center - 23), zb = Math.min(z1, center + 23);
    if (zb <= za + 0.02) return;
    const xi = side * 4.95, xo = side * 8.05, yTop = -0.44, yBot = -2.25;
    const sN0 = project(xi, yBot, za), sN1 = project(xi, yTop, za), sF1 = project(xi, yTop, zb), sF0 = project(xi, yBot, zb);
    if (!sN0 || !sN1 || !sF1 || !sF0) return;
    const dz = sN1.dz;
    if (dz > 100) return;
    if (sN1.y > CH + 60 || Math.max(sN1.x, sF1.x) < -90 || Math.min(sN1.x, sF1.x) > CW + 90) return;
    const iN = project(xi, yTop, za), iF = project(xi, yTop, zb), oN = project(xo, yTop, za), oF = project(xo, yTop, zb);
    if (!iN || !iF || !oN || !oF) return;
    const old = ((cell % 4) + 4) % 4 === 1;
    // side wall + roof
    quad3(c, [sF0, sN0, sN1, sF1], old ? "#b3a693" : "#c6c9d6", "#121626", Math.max(1, sN1.s * 0.035));
    quad3(c, [iN, oN, oF, iF], old ? "#8d8172" : "#7b849c", "#141a2d", Math.max(1, iN.s * 0.045));
    if (dz < 58) {
      line3(c, iN, iF, "rgba(244,195,33,.62)", Math.max(1, iN.s * 0.05));
      // dark window band
      const wN1 = project(xi, -0.64, za), wF1 = project(xi, -0.64, zb);
      const wN0 = project(xi, -0.96, za), wF0 = project(xi, -0.96, zb);
      if (wN1 && wF1 && wN0 && wF0) {
        quad3(c, [wF0, wN0, wN1, wF1], "rgba(14,21,38,.9)");
        if (dz < 38) {
          const m0 = Math.ceil((za - 0.35) / 3.1), m1 = Math.floor(zb / 3.1);
          for (let m = m0; m <= m1; m++) {
            const zA = Math.max(za, m * 3.1 + 0.35), zB = Math.min(zb, m * 3.1 + 2.35);
            if (zB <= zA) continue;
            const lit = hash2(m + cell * 13, 1041) < (0.22 + sky.dark * 0.38);
            const a1 = project(xi, -0.68, zA), b1 = project(xi, -0.68, zB);
            const b0 = project(xi, -0.92, zB), a0 = project(xi, -0.92, zA);
            if (a1 && b1 && b0 && a0) quad3(c, [b1, a1, a0, b0], lit ? "rgba(255,206,122,.82)" : "rgba(40,58,92,.5)");
          }
        }
      }
      // livery stripe
      const lN1 = project(xi, -1.02, za), lF1 = project(xi, -1.02, zb);
      const lN0 = project(xi, -1.32, za), lF0 = project(xi, -1.32, zb);
      if (lN1 && lF1 && lN0 && lF0) quad3(c, [lF0, lN0, lN1, lF1], old ? "#8e3d35" : "#6a2d86");
      // panel seams / doors
      const sm0 = Math.ceil(za / 3.6), sm1 = Math.floor(zb / 3.6);
      for (let m = sm0; m <= sm1; m++) {
        const s0 = project(xi, yTop, m * 3.6), s1 = project(xi, yBot, m * 3.6);
        if (s0 && s1) line3(c, s0, s1, "rgba(20,24,40,.42)", Math.max(1, s0.s * 0.028));
      }
      // roof seams + a low vent
      const rm0 = Math.ceil(za / 5.5), rm1 = Math.floor(zb / 5.5);
      for (let m = rm0; m <= rm1; m++) {
        const r0 = project(xi, yTop, m * 5.5), r1 = project(xo, yTop, m * 5.5);
        if (r0 && r1) line3(c, r0, r1, "rgba(20,26,44,.35)", Math.max(1, r0.s * 0.03));
      }
    }
    // near end face when the train starts inside this strip
    if (Math.abs(za - (center - 23)) < 0.03) {
      const eN = project(xi, yTop, za), eO = project(xo, yTop, za), eB0 = project(xo, yBot, za), eB1 = project(xi, yBot, za);
      if (eN && eO && eB0 && eB1) {
        quad3(c, [eN, eO, eB0, eB1], old ? "#a49784" : "#b7bac8", "#101424", Math.max(1, eN.s * 0.045));
        const gx = (xi + xo) * 0.5;
        const g0 = project(gx - 0.55, -0.75, za), g1 = project(gx + 0.55, -0.75, za);
        const g2 = project(gx + 0.55, -2.05, za), g3 = project(gx - 0.55, -2.05, za);
        if (g0 && g1 && g2 && g3) quad3(c, [g0, g1, g2, g3], "#1a2034", "#0b0e18", Math.max(1, eN.s * 0.035));
        line3(c, project(xi, -1.0, za), project(xo, -1.0, za), old ? "#8e3d35" : "#6a2d86", Math.max(1.5, eN.s * 0.075));
      }
    }
  }
  function drawPortal(c, z, t) {
    const xw = 5.65, yBot = 6.12, yTop = 6.86, yLeg = 7.2;
    const bL = project(-xw, -2.7, z), tL = project(-xw, yLeg, z);
    const bR = project(xw, -2.7, z), tR = project(xw, yLeg, z);
    if (!bL || !tL || !bR || !tR) return;
    if (bL.dz > 112) return;
    const k = bL.s;
    c.save();
    c.lineCap = "butt"; c.lineJoin = "round";
    // lattice legs
    for (let sd = -1; sd <= 1; sd += 2) {
      const b = sd < 0 ? bL : bR, tp = sd < 0 ? tL : tR;
      const lw = Math.max(1.8, k * 0.15);
      c.strokeStyle = "#10141f"; c.lineWidth = lw + Math.max(1.4, k * 0.05);
      c.beginPath(); c.moveTo(b.x, b.y); c.lineTo(tp.x, tp.y); c.stroke();
      c.strokeStyle = "#4d5774"; c.lineWidth = Math.max(1, lw * 0.42);
      const off = k * 0.08;
      c.beginPath(); c.moveTo(b.x - off, b.y); c.lineTo(tp.x - off, tp.y); c.stroke();
      if (b.dz < 70) {
        const segs = 9;
        c.strokeStyle = "rgba(70,80,108,.75)"; c.lineWidth = Math.max(0.8, k * 0.026);
        for (let i = 0; i < segs; i++) {
          const ya = lerp(b.y, tp.y, i / segs), yb = lerp(b.y, tp.y, (i + 1) / segs);
          c.beginPath(); c.moveTo(b.x - off, ya); c.lineTo(b.x + off, yb); c.stroke();
        }
      }
    }
    // cross beam chords + lattice
    const tl0 = project(-xw, yTop, z), tl1 = project(-xw, yBot, z);
    const tr0 = project(xw, yTop, z), tr1 = project(xw, yBot, z);
    if (tl0 && tl1 && tr0 && tr1) {
      c.strokeStyle = "#0f131f"; c.lineWidth = Math.max(2, k * 0.11);
      c.beginPath(); c.moveTo(tl0.x, tl0.y); c.lineTo(tr0.x, tr0.y); c.stroke();
      c.beginPath(); c.moveTo(tl1.x, tl1.y); c.lineTo(tr1.x, tr1.y); c.stroke();
      c.strokeStyle = "#59637f"; c.lineWidth = Math.max(1, k * 0.035);
      c.beginPath(); c.moveTo(tl0.x, tl0.y); c.lineTo(tr0.x, tr0.y); c.stroke();
      const bays = 9;
      for (let i = 0; i < bays; i++) {
        const ua = i / bays, ub = (i + 1) / bays;
        const xa0 = lerp(tl0.x, tr0.x, ua), xa1 = lerp(tl0.x, tr0.x, ub);
        const ya0 = lerp(tl0.y, tr0.y, ua), ya1 = lerp(tl0.y, tr0.y, ub);
        const yb0 = lerp(tl1.y, tr1.y, ua), yb1 = lerp(tl1.y, tr1.y, ub);
        c.strokeStyle = "rgba(96,108,140,.82)"; c.lineWidth = Math.max(0.8, k * 0.024);
        c.beginPath(); c.moveTo(xa0, ya0); c.lineTo(xa1, yb1); c.stroke();
        c.beginPath(); c.moveTo(xa0, yb0); c.lineTo(xa1, ya1); c.stroke();
      }
      // insulators dropping to the contact wires
      const wireY = [5.4, 5.95, 5.4], wireX = [-0.48, 0, 0.48];
      for (let wi = 0; wi < 3; wi++) {
        const wTop = project(wireX[wi], yBot, z), wBot = project(wireX[wi], wireY[wi], z);
        if (!wTop || !wBot) continue;
        c.strokeStyle = "rgba(30,36,54,.9)"; c.lineWidth = Math.max(1, k * 0.03);
        c.beginPath(); c.moveTo(wTop.x, wTop.y); c.lineTo(wBot.x, wBot.y); c.stroke();
        if (k > 10) {
          c.fillStyle = "#aab6ce";
          c.beginPath(); c.ellipse(wBot.x, wBot.y, Math.max(1, k * 0.055), Math.max(1.5, k * 0.1), 0, 0, TAU); c.fill();
        }
      }
    }
    c.restore();
  }
  function drawSignal(c, z, side, aspect) {
    const x = side * 4.95;
    const base = project(x, -2.6, z), top = project(x, 3.6, z);
    if (!base || !top || base.dz > 85) return;
    const k = base.s;
    c.save();
    c.lineCap = "round";
    line3(c, base, top, "#111522", Math.max(2, k * 0.11));
    line3(c, base, top, "rgba(96,108,140,.5)", Math.max(1, k * 0.035));
    const hp = project(x, 3.0, z);
    if (hp && k > 4) {
      const hw = Math.max(3, k * 0.44), hh = Math.max(6, k * 1.15);
      c.fillStyle = "#0d111d"; c.strokeStyle = "#05070d"; c.lineWidth = Math.max(1, k * 0.04);
      rr(c, hp.x - hw * 0.5, hp.y - hh * 0.5, hw, hh, hw * 0.22); c.fill(); c.stroke();
      for (let i = 0; i < 3; i++) {
        const cy = hp.y - hh * 0.31 + i * hh * 0.31;
        const on = i === 0 ? aspect === "red" : (i === 2 ? aspect === "green" : false);
        const col = i === 0 ? "#ff4b3e" : (i === 1 ? "#ffc83d" : "#4be08b");
        c.fillStyle = on ? col : "rgba(38,44,62,.85)";
        c.beginPath(); c.arc(hp.x, cy, hw * 0.24, 0, TAU); c.fill();
        if (on) {
          c.fillStyle = rgba(i === 0 ? [255, 75, 62] : [75, 224, 139], 0.2);
          c.beginPath(); c.arc(hp.x, cy, hw * 0.64, 0, TAU); c.fill();
        }
      }
    }
    c.restore();
  }
  function drawFOB(c, st, z, t) {
    const zNear = z - 0.75, zFar = z + 0.75;
    if (zNear - camZ < 1.0) return;
    const halfW = 13.4;
    const yUnder = 3.55, yDeck = 4.12, yRail = 4.66, yRoof = 4.92;
    const ln = project(-halfW, yUnder, zNear), rn = project(halfW, yUnder, zNear);
    if (!ln || !rn) return;
    if (ln.dz > 110) return;
    const k = ln.s;
    c.save();
    // support columns
    for (let ci = -2; ci <= 2; ci++) {
      if (ci === 0) continue;
      const px = ci * 4.1;
      const cb = project(px, -2.5, zNear), ct = project(px, yUnder, zNear);
      if (!cb || !ct) continue;
      const cw = Math.max(1.6, k * 0.15);
      c.strokeStyle = "#111827"; c.lineWidth = cw + Math.max(1.4, k * 0.05); c.lineCap = "butt";
      c.beginPath(); c.moveTo(cb.x, cb.y); c.lineTo(ct.x, ct.y); c.stroke();
      c.strokeStyle = "#3b4767"; c.lineWidth = Math.max(1, cw * 0.42);
      c.beginPath(); c.moveTo(cb.x - cw * 0.18, cb.y); c.lineTo(ct.x - cw * 0.18, ct.y); c.stroke();
      // sway bracing
      if (k > 6) {
        c.strokeStyle = "rgba(70,82,112,.72)"; c.lineWidth = Math.max(0.8, k * 0.025);
        const midY = (cb.y + ct.y) * 0.5;
        c.beginPath(); c.moveTo(cb.x - cw * 0.6, midY + cw * 0.8); c.lineTo(ct.x + cw * 0.6, midY - cw * 0.8); c.stroke();
      }
    }
    // deck slab face (near) + warm windows
    const lt = project(-halfW, yDeck, zNear), rt = project(halfW, yDeck, zNear);
    if (!lt || !rt) { c.restore(); return; }
    quad3(c, [lt, rt, rn, ln], "#222a42", "#0b0f1c", Math.max(1.2, k * 0.045));
    quad3(c, [lt, rt, project(halfW, yDeck, zFar) || rt, project(-halfW, yDeck, zFar) || lt], "#2f3a57");
    // glazing strip
    if (k > 4) {
      const gyT = yDeck - 0.13, gyB = yDeck - 0.37;
      for (let i = 0; i < 11; i++) {
        if (i === 5) continue;
        const xa = -halfW + 1.0 + i * 2.28, xb = xa + 1.72;
        const a0 = project(xa, gyT, zNear), a1 = project(xb, gyT, zNear);
        const b1 = project(xb, gyB, zNear), b0 = project(xa, gyB, zNear);
        if (!a0 || !a1 || !b1 || !b0) continue;
        const lit = hash2(i + Math.round(z), 1123) < 0.55;
        quad3(c, [a1, a0, b0, b1], lit ? "rgba(255,207,124,.72)" : "rgba(12,18,34,.75)");
      }
    }
    // railing
    const lr = project(-halfW, yRail, zNear), rr2 = project(halfW, yRail, zNear);
    if (lr && rr2) {
      line3(c, lt, lr, "rgba(20,26,44,.85)", Math.max(1.2, k * 0.04));
      line3(c, rt, rr2, "rgba(20,26,44,.85)", Math.max(1.2, k * 0.04));
      line3(c, lr, rr2, "#f4c321", Math.max(1.5, k * 0.065));
      if (k > 5) {
        const n = 18;
        c.strokeStyle = "rgba(244,195,33,.65)"; c.lineWidth = Math.max(0.8, k * 0.025);
        for (let i = 1; i < n; i++) {
          const u = i / n;
          const x = lerp(lr.x, rr2.x, u);
          const yTopR = lerp(lr.y, rr2.y, u), yBotR = lerp(lt.y, rt.y, u);
          c.beginPath(); c.moveTo(x, yTopR); c.lineTo(x, yBotR); c.stroke();
        }
      }
    }
    // roof canopy
    const rf0 = project(-halfW - 0.6, yRoof, zNear), rf1 = project(halfW + 0.6, yRoof, zNear);
    const rf2 = project(halfW + 0.6, yRoof, zFar), rf3 = project(-halfW - 0.6, yRoof, zFar);
    if (rf0 && rf1 && rf2 && rf3) {
      quad3(c, [rf0, rf1, rf2, rf3], "#35405e", "#0e1220", Math.max(1.2, k * 0.045));
      line3(c, rf0, rf1, rgba(sky.haze, 0.45), Math.max(1.4, k * 0.055));
      // roof posts
      c.strokeStyle = "rgba(16,22,38,.85)"; c.lineWidth = Math.max(1, k * 0.035);
      for (let i = 1; i < 8; i++) {
        const u = i / 8;
        const x = lerp(rf0.x, rf1.x, u);
        const y0 = lerp(rf0.y, rf1.y, u), y1 = lerp(lr ? lr.y : rf0.y + 20, rr2 ? rr2.y : rf1.y + 20, u);
        c.beginPath(); c.moveTo(x, y0); c.lineTo(x, y1); c.stroke();
      }
    }
    // station name board hanging over the deck
    const sp = project(0, yDeck - 0.05, zNear - 0.04);
    if (sp && k > 3) {
      const bw = Math.min(CW * 0.42, 4.6 * k), bh = Math.max(12, 0.78 * k);
      c.fillStyle = "#f4c321"; c.strokeStyle = "#101426"; c.lineWidth = Math.max(1.5, bh * 0.09);
      rr(c, sp.x - bw * 0.5, sp.y - bh * 0.62, bw, bh, bh * 0.18); c.fill(); c.stroke();
      c.fillStyle = "#101426"; c.textAlign = "center"; c.textBaseline = "middle";
      let fs = bh * 0.62;
      c.font = fs + "px Bangers, cursive";
      const label = st.en.toUpperCase();
      if (c.measureText(label).width > bw * 0.88) { fs *= (bw * 0.88) / c.measureText(label).width; c.font = fs + "px Bangers, cursive"; }
      c.fillText(label, sp.x, sp.y - bh * 0.62 + bh * 0.56);
    }
    // stair flights at both platform ends
    for (let sd = -1; sd <= 1; sd += 2) {
      const sx = sd * halfW;
      const st0 = project(sx, yUnder, zNear), st1 = project(sx, -0.4, zNear - 7);
      if (st0 && st1) {
        c.strokeStyle = "#111827"; c.lineWidth = Math.max(2, k * 0.11); c.lineCap = "round";
        c.beginPath(); c.moveTo(st0.x, st0.y); c.lineTo(st1.x, st1.y); c.stroke();
        c.strokeStyle = "#59637f"; c.lineWidth = Math.max(1, k * 0.04);
        c.beginPath(); c.moveTo(st0.x, st0.y - k * 0.18); c.lineTo(st1.x, st1.y - k * 0.18); c.stroke();
      }
    }
    c.restore();
  }
  function drawBucketScenery(c, k, z0, z1, t) {
    const mid = (z0 + z1) * 0.5;
    const th = themeForZ(mid);
    drawAdjacentRails(c, z0, z1);
    // OHE portal + signal
    const pm = Math.round(mid / 48);
    const pz = pm * 48;
    if (pz >= z0 && pz < z1 && pz > 4) drawPortal(c, pz, t);
    const sm = Math.round(mid / 96);
    const sz = sm * 96;
    if (sz >= z0 && sz < z1 && sz > 20) {
      const side = hash2(sm, 997) < 0.5 ? -1 : 1;
      drawSignal(c, sz, side, hash2(sm, 991) < 0.62 ? "green" : "red");
    }
    // catenary masts every 24 units
    const m0 = Math.ceil(z0 / 24);
    for (let m = m0; m * 24 < z1; m++) {
      if (m <= 0) continue;
      drawMast(c, -1, m * 24); drawMast(c, 1, m * 24);
    }
    // trackside trees every 9 units, alternating sides
    const t0 = Math.max(1, Math.floor((z0 - 2.2) / 9));
    for (let m = t0; m * 9 + 2.2 < z1; m++) {
      const tz = m * 9 + 2.2;
      if (tz < z0) continue;
      const side = (m % 2) ? 1 : -1;
      if (hash2(m, side > 0 ? 611 : 613) < th.tree) drawTree(c, side, tz, m);
    }
    // water band on creek / sea stretches
    if (th.water) drawWaterStrip(c, k, z0, z1, 1, t);
    // buildings grid every 14 units, each side independent (slot 0..2 within each 14-unit cell)
    for (let cell = Math.floor((z0 - 1.6) / 14); cell <= Math.floor((z1 - 0.2) / 14); cell++) {
      for (let s = -1; s <= 1; s += 2) {
        if (s > 0 && th.water) continue; // sea on the right, city on the left
        const slot = s < 0 ? 0.4 : 1.8;
        const zc = cell * 14 + slot;
        if (cell <= 0 || zc < z0 || zc >= z1) continue;
        const hh = hash2(cell * 2 + (s > 0 ? 1 : 0), s > 0 ? 701 : 709);
        if (hh > 0.84) continue;
        drawTracksideBuilding(c, s, zc, cell * 2 + (s > 0 ? 1 : 0), th, t);
      }
    }
    // parked local rakes on the adjacent lines
    drawSideTrainStrip(c, z0, z1, mid, k, t);
    // stations: platforms, canopies, pillars, signs, crowd
    for (let i = 0; i < STATIONS.length; i++) {
      const st = STATIONS[i];
      if (mid < st.z - 36 || mid > st.z + 28) continue;
      // platform slabs
      if (mid > st.z - 34 && mid < st.z + 24) {
        for (let s = -1; s <= 1; s += 2) {
          const xi = s * 4.28, xo = s * 11.2;
          const a = project(xi, -0.55, z0), b = project(xo, -0.55, z0), d = project(xo, -0.55, z1), e = project(xi, -0.55, z1);
          if (!a || !b || !d || !e) continue;
          const pg = c.createLinearGradient(0, e.y, 0, a.y);
          pg.addColorStop(0, rgb(lerp3([82, 88, 116], sky.top, 0.22)));
          pg.addColorStop(1, rgb(lerp3([54, 58, 86], sky.top, 0.18)));
          quad3(c, [e, a, b, d], pg);
          // edge line
          const ea = project(s * 4.55, -0.54, z0), eb = project(s * 4.55, -0.54, z1);
          const ec = project(s * 4.9, -0.54, z0), ed = project(s * 4.9, -0.54, z1);
          if (ea && eb && ec && ed) quad3(c, [eb, ea, ec, ed], "rgba(232,224,204,.8)");
          if (mid > st.z - 34 && mid < st.z + 22) {
            const ya = project(s * 5.02, -0.54, z0), yb = project(s * 5.02, -0.54, z1);
            if (ya && yb) line3(c, ya, yb, "rgba(244,195,33,.85)", Math.max(1, ya.s * 0.06));
          }
        }
      }
      // canopy slab & pillars
      if (mid > st.z - 27 && mid < st.z + 13) {
        for (let s = -1; s <= 1; s += 2) {
          const xi = s * 4.95, xo = s * 10.9, yTop = 3.12, yBot = 2.94;
          const A = project(xi, yTop, z0), B = project(xo, yTop, z0), D = project(xo, yTop, z1), E = project(xi, yTop, z1);
          const A2 = project(xi, yBot, z0), B2 = project(xo, yBot, z0), D2 = project(xo, yBot, z1), E2 = project(xi, yBot, z1);
          if (A && B && D && E) {
            // underside first (visible from below)
            if (A2 && B2 && D2 && E2) quad3(c, [A2, B2, D2, E2], "#1a2138");
            quad3(c, [E, A, B, D], "#27314f");
            // near edge lip
            if (A2 && B2) quad3(c, [A, B, B2, A2], "#161c31");
            line3(c, E, A, rgba(sky.haze, 0.4), Math.max(1.2, A.s * 0.055));
            line3(c, A, B, rgba(sky.low, 0.35), Math.max(1.2, A.s * 0.05));
          }
        }
      }
      // pillars at fixed z offsets
      for (let n = 0; n < 6; n++) {
        const pz = st.z - 23 + n * 6.5;
        if (pz >= z0 && pz < z1) { drawPillar(c, -1, pz); drawPillar(c, 1, pz); }
        const lamp = project(-1 * 6.2, 2.88, pz), lamp2 = project(6.2, 2.88, pz);
        if (lamp && lamp2 && Math.abs(mid - pz) < 1.4) {
          c.fillStyle = "rgba(255,211,120,.85)";
          c.beginPath(); c.ellipse(lamp.x, lamp.y, 0.32 * lamp.s, 0.12 * lamp.s, 0, 0, TAU); c.fill();
          c.beginPath(); c.ellipse(lamp2.x, lamp2.y, 0.32 * lamp2.s, 0.12 * lamp2.s, 0, 0, TAU); c.fill();
        }
      }
      // station boards
      for (let n = 0; n < 3; n++) {
        const sz = st.z - 18 + n * 15;
        if (sz >= z0 && sz < z1) {
          drawStationSign(c, -6.6, 4.05, sz, st, n === 1);
          if (n === 1) drawStationSign(c, 6.6, 4.05, sz, st, false);
        }
      }
      // crowd on the platform
      for (let side = -1; side <= 1; side += 2) {
        for (let ci = 0; ci < 8; ci++) {
          const hz = hash2(i * 31 + ci, side > 0 ? 811 : 823);
          const cz = st.z - 22 + hz * 38;
          if (cz < z0 || cz >= z1) continue;
          const hx = hash2(i * 17 + ci, side > 0 ? 829 : 839);
          if (hz > 0.82) continue;
          drawCrowdPerson(c, side * (5.4 + hx * 4.4), cz, i * 7 + ci, t);
        }
      }
      // pedestrian foot-over-bridge at major stations
      const fobZ = st.z + 5;
      if (st.major && fobZ >= z0 && fobZ < z1) drawFOB(c, st, fobZ, t);
    }
    // overhead wires
    for (let wi = -1; wi <= 1; wi++) {
      const wx = wi * 0.48, wy = wi === 0 ? 5.95 : 5.4;
      const a = project(wx, wy, Math.max(z0, camZ + 0.6)), b = project(wx, wy, z1);
      if (a && b && b.dz < 130) line3(c, a, b, "rgba(10,12,22,.72)", Math.max(1, a.s * 0.045));
    }
  }

  /* ---------------- 3D box helper ---------------- */
  function drawBox3(c, cx, cz, w, h, d, cols, y0, lw) {
    y0 = y0 || 0;
    const x0 = cx - w / 2, x1 = cx + w / 2, z0 = cz - d / 2, z1 = cz + d / 2, ya = y0, yb = y0 + h;
    const A = project(x0, yb, z0), B = project(x1, yb, z0), C = project(x1, ya, z0), D = project(x0, ya, z0);
    const E = project(x0, yb, z1), F = project(x1, yb, z1), G = project(x1, ya, z1), H = project(x0, ya, z1);
    if (!A || !B || !C || !D || !E || !F || !G || !H) return null;
    const ol = cols.outline || "#0c0f1c", lww = lw != null ? lw : clamp(1 + A.s * 0.045, 1.2, 3.6);
    if (x0 > camX) quad3(c, [D, A, E, H], cols.side, ol, lww);
    else if (x1 < camX) quad3(c, [C, B, F, G], cols.side, ol, lww);
    // contact shadow on the roof
    quad3(c, [D, C, project(x1 + 0.35, ya, z0 + 0.25) || C, project(x0 + 0.35, ya, z0 + 0.25) || D], "rgba(7,9,18,.28)");
    quad3(c, [D, A, B, C], cols.front, ol, lww);
    quad3(c, [A, E, F, B], cols.top, ol, lww);
    return { A: A, B: B, C: C, D: D, E: E, F: F, G: G, H: H, s: A.s };
  }
  function facePt(f, u, v) {
    // f = [TL, TR, BL, BR]; v=0 top, 1 bottom
    const tx = lerp(f[0].x, f[1].x, u), ty = lerp(f[0].y, f[1].y, u);
    const bx = lerp(f[2].x, f[3].x, u), by = lerp(f[2].y, f[3].y, u);
    return { x: lerp(tx, bx, v), y: lerp(ty, by, v) };
  }

  /* ---------------- Entity drawing ---------------- */
  function drawCoin(c, e, t) {
    const bob = Math.sin((t || 0) * 4 + e.spin) * 0.06;
    const p = project(e.x, e.y + bob, e.z); if (!p) return;
    const s = p.s;
    // roof glow ring
    const gp = project(e.x, 0.02, e.z);
    if (gp) {
      c.fillStyle = "rgba(244,195,33," + (0.16 + 0.07 * Math.sin((t || 0) * 6 + e.spin)) + ")";
      c.beginPath(); c.ellipse(gp.x, gp.y, 0.42 * gp.s, 0.16 * gp.s, 0, 0, TAU); c.fill();
    }
    const rx = Math.max(0.12, Math.abs(Math.cos((t || 0) * 4.5 + e.spin))) * 0.36 * s + 0.06 * s;
    const ry = 0.4 * s;
    c.save();
    c.translate(p.x, p.y);
    c.fillStyle = "#f4c321"; c.strokeStyle = "#101426"; c.lineWidth = Math.max(1.2, s * 0.055);
    // rounded ticket stub
    rr(c, -rx, -ry, rx * 2, ry * 2, ry * 0.32); c.fill(); c.stroke();
    c.fillStyle = "rgba(255,248,220,.85)";
    rr(c, -rx * 0.68, -ry * 0.66, rx * 1.36, ry * 0.26, ry * 0.12); c.fill();
    c.fillStyle = "#101426";
    c.beginPath(); c.arc(0, ry * 0.12, ry * 0.2 * Math.min(1, rx * 2 / (ry * 0.9)), 0, TAU); c.fill();
    c.restore();
  }
  function drawChai(c, e, t) {
    const bob = Math.sin((t || 0) * 2.6 + e.z * 0.4) * 0.05;
    const p = project(e.x, e.y + bob, e.z); if (!p) return;
    const s = p.s;
    const gp = project(e.x, 0.02, e.z);
    if (gp) {
      c.fillStyle = "rgba(255,211,107,.2)";
      c.beginPath(); c.ellipse(gp.x, gp.y, 0.55 * gp.s, 0.2 * gp.s, 0, 0, TAU); c.fill();
      c.strokeStyle = "rgba(255,211,107,.75)"; c.lineWidth = Math.max(1, gp.s * 0.04);
      c.beginPath(); c.ellipse(gp.x, gp.y, 0.42 * gp.s, 0.15 * gp.s, 0, 0, TAU); c.stroke();
    }
    c.save(); c.translate(p.x, p.y);
    const w = 0.5 * s, h = 0.62 * s;
    c.strokeStyle = "#0f1326"; c.lineWidth = Math.max(1.3, s * 0.05); c.lineJoin = "round";
    // saucer
    c.fillStyle = "#e9e2d0"; c.beginPath(); c.ellipse(0, h * 0.56, w * 0.72, h * 0.12, 0, 0, TAU); c.fill(); c.stroke();
    // glass
    c.fillStyle = "rgba(240,246,255,.92)";
    c.beginPath(); c.moveTo(-w * 0.42, -h * 0.42); c.lineTo(w * 0.42, -h * 0.42); c.lineTo(w * 0.29, h * 0.5); c.lineTo(-w * 0.29, h * 0.5); c.closePath(); c.fill(); c.stroke();
    // tea
    c.fillStyle = "#c07a3c";
    c.beginPath(); c.moveTo(-w * 0.34, -h * 0.1); c.lineTo(w * 0.34, -h * 0.1); c.lineTo(w * 0.27, h * 0.46); c.lineTo(-w * 0.27, h * 0.46); c.closePath(); c.fill();
    c.fillStyle = "rgba(255,255,255,.35)"; c.fillRect(-w * 0.26, -h * 0.36, w * 0.12, h * 0.7);
    // steam
    c.strokeStyle = "rgba(255,255,255,.7)"; c.lineWidth = Math.max(1, s * 0.035);
    for (let i = -1; i <= 1; i += 2) {
      c.beginPath(); c.moveTo(i * w * 0.16, -h * 0.5);
      c.bezierCurveTo(i * w * 0.04, -h * 0.66, i * w * 0.28, -h * 0.76, i * w * 0.1, -h * 0.95); c.stroke();
    }
    // label
    const lw2 = 1.05 * s, lh2 = 0.3 * s;
    c.fillStyle = "#f4c321"; rr(c, -lw2 / 2, -h - lh2 - 0.2 * s, lw2, lh2, lh2 * 0.28); c.fill(); c.strokeStyle = "#101426"; c.lineWidth = Math.max(1.2, s * 0.05); rr(c, -lw2 / 2, -h - lh2 - 0.2 * s, lw2, lh2, lh2 * 0.28); c.stroke();
    c.fillStyle = "#101426"; c.font = Math.max(8, lh2 * 0.74) + "px Bangers, cursive"; c.textAlign = "center"; c.textBaseline = "middle";
    c.fillText("CHAI", 0, -h - lh2 * 0.68);
    c.restore();
  }
  function drawVada(c, e, t) {
    const bob = Math.sin((t || 0) * 2.6 + e.z * 0.4) * 0.05;
    const p = project(e.x, e.y + bob, e.z); if (!p) return;
    const s = p.s;
    const gp = project(e.x, 0.02, e.z);
    if (gp) {
      c.fillStyle = "rgba(244,195,33,.2)";
      c.beginPath(); c.ellipse(gp.x, gp.y, 0.55 * gp.s, 0.2 * gp.s, 0, 0, TAU); c.fill();
      c.strokeStyle = "rgba(244,195,33,.7)"; c.lineWidth = Math.max(1, gp.s * 0.04);
      c.beginPath(); c.ellipse(gp.x, gp.y, 0.42 * gp.s, 0.15 * gp.s, 0, 0, TAU); c.stroke();
    }
    c.save(); c.translate(p.x, p.y);
    const w = 0.68 * s, th = 0.27 * s;
    c.strokeStyle = "#101426"; c.lineWidth = Math.max(1.4, s * 0.055); c.lineJoin = "round";
    // carry handle
    c.strokeStyle = "#101426"; c.lineWidth = Math.max(2, s * 0.07);
    c.beginPath(); c.arc(0, -th * 2.1, w * 0.24, Math.PI * 1.05, Math.PI * 1.95); c.stroke();
    c.strokeStyle = "#d7dde9"; c.lineWidth = Math.max(1, s * 0.03);
    c.beginPath(); c.arc(0, -th * 2.1, w * 0.24, Math.PI * 1.05, Math.PI * 1.95); c.stroke();
    // three steel tiffin tiers
    for (let i = 0; i < 3; i++) {
      const topY = -th * (0.62 + i * 0.92);
      c.fillStyle = i === 1 ? "#c5ccda" : "#e9edf5";
      c.strokeStyle = "#101426"; c.lineWidth = Math.max(1.4, s * 0.055);
      rr(c, -w / 2 + i * 0.025 * s, topY, w - i * 0.05 * s, th, th * 0.3);
      c.fill(); c.stroke();
      c.fillStyle = "rgba(255,255,255,.5)";
      rr(c, -w * 0.36 + i * 0.02 * s, topY + th * 0.18, w * 0.11, th * 0.62, th * 0.08); c.fill();
      c.fillStyle = "rgba(30,38,62,.18)";
      rr(c, w * 0.16, topY + th * 0.2, w * 0.18, th * 0.6, th * 0.08); c.fill();
    }
    // side clasps
    c.fillStyle = "#f4c321"; c.strokeStyle = "#101426"; c.lineWidth = Math.max(1.1, s * 0.04);
    for (let side = -1; side <= 1; side += 2) {
      rr(c, side * (w * 0.47) - (side > 0 ? 0 : 0.08 * s), -th * 1.02, 0.08 * s, th * 0.64, 0.025 * s);
      c.fill(); c.stroke();
    }
    // label
    const lw2 = 1.05 * s, lh2 = 0.3 * s;
    c.fillStyle = "#f4c321"; rr(c, -lw2 / 2, -th * 3.0 - lh2 - 0.08 * s, lw2, lh2, lh2 * 0.28); c.fill();
    c.strokeStyle = "#101426"; c.lineWidth = Math.max(1.2, s * 0.05); rr(c, -lw2 / 2, -th * 3.0 - lh2 - 0.08 * s, lw2, lh2, lh2 * 0.28); c.stroke();
    c.fillStyle = "#101426"; c.font = Math.max(8, lh2 * 0.72) + "px Bangers, cursive"; c.textAlign = "center"; c.textBaseline = "middle";
    c.fillText("TIFFIN", 0, -th * 3.0 - lh2 * 0.68 - 0.08 * s);
    c.restore();
  }
  function drawUmbrellaPickup(c, e, t) {
    const bob = Math.sin((t || 0) * 2.6 + e.z * 0.4) * 0.05;
    const p = project(e.x, e.y + bob, e.z); if (!p) return;
    const s = p.s;
    const gp = project(e.x, 0.02, e.z);
    if (gp) {
      c.fillStyle = "rgba(158,215,255,.2)";
      c.beginPath(); c.ellipse(gp.x, gp.y, 0.55 * gp.s, 0.2 * gp.s, 0, 0, TAU); c.fill();
      c.strokeStyle = "rgba(158,215,255,.75)"; c.lineWidth = Math.max(1, gp.s * 0.04);
      c.beginPath(); c.ellipse(gp.x, gp.y, 0.42 * gp.s, 0.15 * gp.s, 0, 0, TAU); c.stroke();
    }
    c.save(); c.translate(p.x, p.y);
    const r = 0.48 * s;
    c.strokeStyle = "#101426"; c.lineWidth = Math.max(1.4, s * 0.055); c.lineJoin = "round"; c.lineCap = "round";
    // shaft + hooked handle
    c.beginPath(); c.moveTo(0, -r * 0.1); c.lineTo(0, r * 0.95); c.stroke();
    c.strokeStyle = "#d7e3f7"; c.lineWidth = Math.max(1, s * 0.028);
    c.beginPath(); c.moveTo(0, -r * 0.08); c.lineTo(0, r * 0.82); c.stroke();
    c.strokeStyle = "#101426"; c.lineWidth = Math.max(2, s * 0.06);
    c.beginPath(); c.arc(-r * 0.17, r * 0.95, r * 0.17, 0, Math.PI); c.stroke();
    // canopy
    function canopy() {
      c.beginPath();
      c.moveTo(-r, -r * 0.12);
      c.bezierCurveTo(-r * 0.96, -r * 1.08, r * 0.96, -r * 1.08, r, -r * 0.12);
      for (let i = 0; i < 5; i++) {
        const x1 = r - (i + 1) * (2 * r / 5), xm = x1 + r / 5;
        c.quadraticCurveTo(xm, -r * 0.12 + r * 0.22, x1, -r * 0.12);
      }
      c.closePath();
    }
    canopy(); c.fillStyle = "#2f7be2"; c.lineWidth = Math.max(1.4, s * 0.05); c.fill(); c.stroke();
    c.save(); canopy(); c.clip();
    const pc = ["#e94b3c", "#f4c321", "#2f7be2", "#f4c321", "#e94b3c"];
    for (let i = 0; i < 5; i++) {
      const xa = -r + i * (2 * r / 5), xb = xa + 2 * r / 5;
      c.fillStyle = pc[i];
      c.beginPath(); c.moveTo(0, -r * 1.15); c.lineTo(xa, -r * 0.1); c.lineTo(xb, -r * 0.1); c.closePath(); c.fill();
    }
    c.fillStyle = "rgba(255,255,255,.18)";
    c.beginPath(); c.ellipse(-r * 0.34, -r * 0.56, r * 0.28, r * 0.14, -0.5, 0, TAU); c.fill();
    c.restore();
    canopy(); c.strokeStyle = "#101426"; c.lineWidth = Math.max(1.4, s * 0.05); c.stroke();
    // label
    const lw2 = 1.55 * s, lh2 = 0.3 * s;
    c.fillStyle = "#9ed7ff"; rr(c, -lw2 / 2, -r * 1.68 - lh2, lw2, lh2, lh2 * 0.28); c.fill();
    c.strokeStyle = "#101426"; c.lineWidth = Math.max(1.2, s * 0.05); rr(c, -lw2 / 2, -r * 1.68 - lh2, lw2, lh2, lh2 * 0.28); c.stroke();
    c.fillStyle = "#101426"; c.font = Math.max(8, lh2 * 0.7) + "px Bangers, cursive"; c.textAlign = "center"; c.textBaseline = "middle";
    c.fillText("UMBRELLA", 0, -r * 1.68 - lh2 * 0.68);
    c.restore();
  }
  function drawAC(c, e, t) {
    const box = drawBox3(c, e.x, e.z, 1.22, 0.94, 0.86, {
      top: "#d5dbe6", front: "#9aa4b8", side: "#69738a", outline: "#0c0f1c"
    });
    if (!box) return;
    const s = box.s;
    // top fan
    const fan = project(e.x, 0.945, e.z);
    if (fan) {
      c.fillStyle = "#7e879b"; c.strokeStyle = "#131828"; c.lineWidth = Math.max(1, s * 0.04);
      c.beginPath(); c.ellipse(fan.x, fan.y, 0.34 * s, 0.13 * s, 0, 0, TAU); c.fill(); c.stroke();
      c.strokeStyle = "rgba(18,22,38,.75)"; c.lineWidth = Math.max(1, s * 0.035);
      const ang = (t || 0) * 5;
      for (let i = 0; i < 3; i++) {
        const a = ang + i * TAU / 3;
        c.beginPath(); c.moveTo(fan.x, fan.y); c.lineTo(fan.x + Math.cos(a) * 0.28 * s, fan.y + Math.sin(a) * 0.1 * s); c.stroke();
      }
    }
    // grille slats on the front face
    c.strokeStyle = "rgba(14,18,32,.55)"; c.lineWidth = Math.max(1, s * 0.035);
    for (let i = 1; i <= 3; i++) {
      const a = facePt([box.A, box.B, box.D, box.C], 0.14, i / 4), b = facePt([box.A, box.B, box.D, box.C], 0.86, i / 4);
      c.beginPath(); c.moveTo(a.x, a.y); c.lineTo(b.x, b.y); c.stroke();
    }
    // red/white warning badge
    const wb = facePt([box.A, box.B, box.D, box.C], 0.5, 0.2);
    c.fillStyle = "#f64222"; c.beginPath(); c.arc(wb.x, wb.y, Math.max(1.5, 0.08 * s), 0, TAU); c.fill();
    // corner pilot glow
    c.fillStyle = "rgba(255,74,62,.8)"; c.beginPath(); c.arc(box.A.x + (box.B.x - box.A.x) * 0.9, box.A.y - 0.03 * s, Math.max(1.2, 0.04 * s), 0, TAU); c.fill();
  }
  function drawCrate(c, e, t) {
    const box = drawBox3(c, e.x, e.z, 1.12, 0.92, 0.82, {
      top: "#d59a58", front: "#ad6a36", side: "#7b4825", outline: "#150d08"
    });
    if (!box) return;
    const s = box.s;
    c.strokeStyle = "rgba(32,18,8,.7)"; c.lineWidth = Math.max(1.2, s * 0.045);
    const tl = facePt([box.A, box.B, box.D, box.C], 0.08, 0.1), br = facePt([box.A, box.B, box.D, box.C], 0.92, 0.9);
    const tr = facePt([box.A, box.B, box.D, box.C], 0.92, 0.1), bl = facePt([box.A, box.B, box.D, box.C], 0.08, 0.9);
    c.beginPath(); c.moveTo(tl.x, tl.y); c.lineTo(br.x, br.y); c.moveTo(tr.x, tr.y); c.lineTo(bl.x, bl.y); c.stroke();
    // top plank lines
    for (let i = 1; i <= 2; i++) {
      const a = facePt([box.A, box.E, box.B, box.F], i / 3, 0.08), b = facePt([box.A, box.E, box.B, box.F], i / 3, 0.92);
      c.beginPath(); c.moveTo(a.x, a.y); c.lineTo(b.x, b.y); c.stroke();
    }
    // hazard tape
    const ta = facePt([box.A, box.B, box.D, box.C], 0.1, 0.44), tb = facePt([box.A, box.B, box.D, box.C], 0.9, 0.44);
    c.strokeStyle = "rgba(244,195,33,.85)"; c.lineWidth = Math.max(1.5, s * 0.08);
    c.beginPath(); c.moveTo(ta.x, ta.y); c.lineTo(tb.x, tb.y); c.stroke();
  }
  function drawGantry(c, e, t) {
    const z = e.z;
    const beamBot = 1.16, beamTop = 1.66, halfW = ROOF_HALF + 1.55;
    // contact shadow on the roof
    const sh0 = project(-ROOF_HALF, 0.015, z), sh1 = project(ROOF_HALF, 0.015, z);
    if (sh0 && sh1) line3(c, sh0, sh1, "rgba(6,8,16,.32)", Math.max(3, sh0.s * 0.28));
    // posts
    for (let side = -1; side <= 1; side += 2) {
      const b = project(side * halfW, -2.7, z), tp = project(side * halfW, beamTop + 0.5, z);
      if (b && tp) {
        const w = Math.max(2, b.s * 0.24);
        c.strokeStyle = "#0d1122"; c.lineCap = "round"; c.lineWidth = w + Math.max(1.5, b.s * 0.07);
        c.beginPath(); c.moveTo(b.x, b.y); c.lineTo(tp.x, tp.y); c.stroke();
        c.strokeStyle = "#3b4768"; c.lineWidth = w * 0.55;
        c.beginPath(); c.moveTo(b.x - w * 0.16, b.y); c.lineTo(tp.x - w * 0.16, tp.y); c.stroke();
      }
    }
    // beam underside
    const u0 = project(-halfW, beamBot - 0.16, z), u1 = project(halfW, beamBot - 0.16, z);
    const f0 = project(-halfW, beamTop, z), f1 = project(halfW, beamTop, z), f2 = project(halfW, beamBot, z), f3 = project(-halfW, beamBot, z);
    if (!u0 || !u1 || !f0 || !f1 || !f2 || !f3) return;
    quad3(c, [u0, u1, f2, f3], "#0c1020");
    // beam face
    const x0 = f3.x, x1 = f2.x, yT = f0.y, yB = f3.y;
    const bw = x1 - x0, bh = yB - yT;
    if (bw < 2 || bh < 1) return;
    c.save();
    c.beginPath(); c.rect(x0, yT, bw, bh); c.clip();
    c.fillStyle = "#f4c321"; c.fillRect(x0, yT, bw, bh);
    c.fillStyle = "#14172a";
    const sw = Math.max(6, bh * 0.9);
    for (let sx = x0 - bh; sx < x1 + bw; sx += sw * 2) {
      c.beginPath(); c.moveTo(sx, yB); c.lineTo(sx + sw, yB); c.lineTo(sx + sw + bh, yT); c.lineTo(sx + bh, yT); c.closePath(); c.fill();
    }
    c.restore();
    c.strokeStyle = "#0b0e1c"; c.lineWidth = Math.max(1.5, f3.s * 0.06);
    c.strokeRect(x0, yT, bw, bh);
    // hazard lights
    c.fillStyle = "#ff4b3e";
    c.beginPath(); c.arc(x0 + bw * 0.04, yT - bh * 0.06, Math.max(1.4, bh * 0.13), 0, TAU); c.fill();
    c.beginPath(); c.arc(x1 - bw * 0.04, yT - bh * 0.06, Math.max(1.4, bh * 0.13), 0, TAU); c.fill();
    // sign
    const sp = project(0, beamTop + 0.68, z);
    if (sp && sp.s > 4) {
      const s = sp.s, sw2 = 2.35 * s, sh2 = 0.56 * s;
      c.fillStyle = "#f64222"; rr(c, sp.x - sw2 / 2, sp.y - sh2 / 2, sw2, sh2, sh2 * 0.24); c.fill();
      c.strokeStyle = "#101426"; c.lineWidth = Math.max(1.5, s * 0.055); rr(c, sp.x - sw2 / 2, sp.y - sh2 / 2, sw2, sh2, sh2 * 0.24); c.stroke();
      c.fillStyle = "#fff9e7"; c.textAlign = "center"; c.textBaseline = "middle";
      c.font = Math.max(9, sh2 * 0.68) + "px Bangers, cursive";
      c.fillText("SLIDE! ▼", sp.x, sp.y + sh2 * 0.03);
    }
  }
  function drawEntity(c, e, t) {
    if (e.type === "coin") drawCoin(c, e, t);
    else if (e.type === "chai") drawChai(c, e, t);
    else if (e.type === "vada") drawVada(c, e, t);
    else if (e.type === "umbrella") drawUmbrellaPickup(c, e, t);
    else if (e.type === "ac") drawAC(c, e, t);
    else if (e.type === "crate") drawCrate(c, e, t);
    else if (e.type === "gantry") drawGantry(c, e, t);
  }

  /* ---------------- Characters ---------------- */
  function limb(c, fx, fy, k, pts, colOuter, colInner, wOuter, wInner) {
    c.lineJoin = "round"; c.lineCap = "round";
    c.beginPath(); c.moveTo(fx + pts[0][0] * k, fy - pts[0][1] * k);
    for (let i = 1; i < pts.length; i++) c.lineTo(fx + pts[i][0] * k, fy - pts[i][1] * k);
    c.strokeStyle = colOuter; c.lineWidth = wOuter * k; c.stroke();
    c.strokeStyle = colInner; c.lineWidth = wInner * k; c.stroke();
  }
  function drawShadow(c, x, z, height, size) {
    const p = project(x, 0.016, z); if (!p) return;
    const fade = clamp(1 - height / 2.4, 0.22, 1);
    c.save(); c.fillStyle = "rgba(5,7,16," + (0.36 * fade).toFixed(3) + ")";
    c.beginPath(); c.ellipse(p.x, p.y, size * p.s * fade, size * 0.34 * p.s * fade, 0, 0, TAU); c.fill();
    c.restore();
  }
  function drawRunner(c, p, t) {
    if (!p) return;
    const skin = SKINS[S.skinIdx] || SKINS[0], k = p.s, fx = p.x, fy = p.y;
    if (k <= 0) return;
    const ph = S.runT * TAU * 0.82;
    const air = !S.onGround, slide = S.sliding && S.onGround;
    const stride = Math.sin(ph), strideB = Math.sin(ph + Math.PI);
    const bob = (S.onGround && !slide) ? Math.abs(Math.sin(ph)) * 0.045 : 0;
    let hipY = 0.72 + bob, shoY = 1.29 + bob, headCY = 1.5 + bob;
    if (air) { hipY = 0.78; shoY = 1.33; headCY = 1.53; }
    if (slide) { hipY = 0.25; shoY = 0.57; headCY = 0.76; }
    const tone = ["#b97a4e", "#a66a43", "#8f5a36"][S.skinIdx % 3];
    const ol = "#0a0c18", lwO = 0.055;
    const X = function (u) { return fx + u * k; };
    const Y = function (u) { return fy - u * k; };
    c.save();
    if (S.invulnT > 0 && !S.shield) c.globalAlpha = 0.55 + 0.45 * Math.abs(Math.sin(t * 22));
    if (S.stumbleT > 0) { c.translate(fx, fy); c.rotate(Math.sin(t * 34) * 0.085); c.translate(-fx, -fy); }

    // turbo flames trailing behind (toward camera)
    if (S.turboT > 0) {
      for (let i = 0; i < 4; i++) {
        const side = i < 2 ? -1 : 1;
        const off = (i % 2) * 0.16;
        const fl = (0.55 + 0.32 * Math.sin(t * 30 + i * 1.9)) * (1 + off);
        const bx = X(side * (0.15 + off * 0.6)), by = Y(0.34);
        c.fillStyle = i % 2 ? "#f4c321" : "#ff7a2f";
        c.beginPath(); c.moveTo(bx - 0.1 * k, by - 0.18 * k); c.lineTo(bx + 0.1 * k, by - 0.18 * k); c.lineTo(bx + (side * 0.04 + Math.sin(t * 22 + i) * 0.06) * k, by + fl * k); c.closePath(); c.fill();
        c.fillStyle = "#fff3c4";
        c.beginPath(); c.moveTo(bx - 0.045 * k, by - 0.12 * k); c.lineTo(bx + 0.045 * k, by - 0.12 * k); c.lineTo(bx + Math.sin(t * 25 + i) * 0.04 * k, by + fl * 0.52 * k); c.closePath(); c.fill();
      }
    }

    // legs
    let legL, legR;
    if (slide) {
      legL = [[-0.11, hipY], [-0.31, 0.17], [-0.37, 0.065]];
      legR = [[0.11, hipY], [0.31, 0.17], [0.37, 0.065]];
    } else if (air) {
      const tuck = clamp(1 - Math.abs(S.vy) / 9, 0, 1);
      legL = [[-0.12, hipY], [-0.21, 0.5 + tuck * 0.1], [-0.27, 0.26 + tuck * 0.22]];
      legR = [[0.12, hipY], [0.21, 0.56], [0.28, 0.36]];
    } else {
      const liftL = Math.max(0, stride) * 0.26, liftR = Math.max(0, strideB) * 0.26;
      legL = [[-0.12, hipY], [-0.15 - stride * 0.03, 0.37 + liftL * 0.5], [-0.16 - stride * 0.05, 0.075 + liftL]];
      legR = [[0.12, hipY], [0.15 - strideB * 0.03, 0.37 + liftR * 0.5], [0.16 - strideB * 0.05, 0.075 + liftR]];
    }
    for (let i = 0; i < 2; i++) {
      const leg = i ? legR : legL, side = i ? 1 : -1, ft = leg[leg.length - 1];
      limb(c, fx, fy, k, leg, ol, skin.pants, 0.24, 0.17);
      // shoe
      c.save();
      c.translate(X(ft[0] + side * 0.015), Y(ft[1] + 0.035));
      c.rotate(-side * 0.12);
      c.fillStyle = "#151624"; c.strokeStyle = ol; c.lineWidth = lwO * k;
      c.beginPath(); c.ellipse(0, 0, 0.125 * k, 0.075 * k, 0, 0, TAU); c.fill(); c.stroke();
      c.fillStyle = skin.accent; c.beginPath(); c.ellipse(0, 0.045 * k, 0.11 * k, 0.03 * k, 0, 0, TAU); c.fill();
      c.restore();
    }

    // torso
    const wT = slide ? 0.66 : 0.54;
    const topY = shoY + (slide ? 0.02 : 0.035), botY = hipY - 0.07;
    c.fillStyle = skin.shirt; c.strokeStyle = ol; c.lineWidth = lwO * k;
    rr(c, X(-wT / 2), Y(topY), wT * k, (topY - botY) * k, 0.17 * k); c.fill(); c.stroke();
    c.fillStyle = "rgba(255,255,255,.14)";
    rr(c, X(-wT / 2 + 0.07), Y(topY - 0.07), wT * k * 0.26, (topY - botY - 0.14) * k, 0.07 * k); c.fill();
    if (skin.id === "student") {
      c.fillStyle = skin.sleeve; c.strokeStyle = ol; c.lineWidth = lwO * k * 0.85;
      c.beginPath(); c.ellipse(X(0), Y(topY - 0.03), 0.21 * k, 0.11 * k, 0, 0, TAU); c.fill(); c.stroke();
      c.strokeStyle = "#fff9e7"; c.lineWidth = 0.035 * k; c.lineCap = "round";
      c.beginPath(); c.moveTo(X(-0.06), Y(topY - 0.1)); c.lineTo(X(-0.08), Y(topY - 0.24)); c.moveTo(X(0.06), Y(topY - 0.1)); c.lineTo(X(0.08), Y(topY - 0.24)); c.stroke();
      // red commuter backpack — the signature rooftop-runner look
      const bpW = 0.34, bpH = 0.44, bpX = -bpW / 2, bpTop = topY - 0.09;
      c.fillStyle = "#d4372c"; c.strokeStyle = ol; c.lineWidth = lwO * k;
      rr(c, X(bpX), Y(bpTop), bpW * k, bpH * k, 0.1 * k); c.fill(); c.stroke();
      c.fillStyle = "rgba(255,255,255,.16)";
      rr(c, X(bpX + 0.045), Y(bpTop - 0.045), bpW * k * 0.34, (bpH - 0.09) * k, 0.05 * k); c.fill();
      c.fillStyle = "#a8241d";
      rr(c, X(bpX + 0.055), Y(bpTop - 0.24), (bpW - 0.11) * k, 0.15 * k, 0.045 * k); c.fill();
      c.strokeStyle = "rgba(10,12,24,.75)"; c.lineWidth = Math.max(1, 0.028 * k);
      rr(c, X(bpX + 0.055), Y(bpTop - 0.24), (bpW - 0.11) * k, 0.15 * k, 0.045 * k); c.stroke();
      c.fillStyle = "#f4c321";
      rr(c, X(-0.035), Y(bpTop - 0.3), 0.07 * k, 0.07 * k, 0.015 * k); c.fill();
    } else if (skin.id === "dabbawala") {
      // white kurta with a green diagonal and a stacked tiffin dabba on the back
      c.fillStyle = skin.accent;
      rr(c, X(-wT / 2), Y(botY + 0.17), wT * k, 0.09 * k, 0.03 * k); c.fill();
      c.strokeStyle = skin.accent; c.lineWidth = 0.085 * k; c.lineCap = "butt";
      c.beginPath(); c.moveTo(X(-0.2), Y(topY - 0.05)); c.lineTo(X(0.19), Y(botY + 0.2)); c.stroke();
      c.strokeStyle = "rgba(255,255,255,.4)"; c.lineWidth = 0.02 * k;
      c.beginPath(); c.moveTo(X(-0.2), Y(topY - 0.05)); c.lineTo(X(0.19), Y(botY + 0.2)); c.stroke();
      const tw = 0.36, th = 0.17;
      for (let i = 0; i < 4; i++) {
        c.fillStyle = i % 2 ? "#c9ced9" : "#e6eaf2"; c.strokeStyle = ol; c.lineWidth = lwO * k * 0.75;
        rr(c, X(-tw / 2), Y(topY - 0.08 - i * th), tw * k, th * k * 0.94, 0.035 * k); c.fill(); c.stroke();
        c.fillStyle = "rgba(18,22,40,.32)";
        c.fillRect(X(-tw / 2 + 0.05), Y(topY - 0.08 - i * th - th * 0.42), (tw - 0.1) * k, Math.max(1, 0.018 * k));
      }
      c.strokeStyle = "#7b8496"; c.lineWidth = 0.035 * k;
      c.beginPath(); c.moveTo(X(0), Y(topY - 0.05)); c.lineTo(X(0), Y(topY - 0.03 - 4 * th)); c.stroke();
    } else {
      // office worker: formal shirt, red tie, laptop bag and ID badge
      c.fillStyle = "#c0392b"; c.strokeStyle = ol; c.lineWidth = lwO * k * 0.7;
      c.beginPath(); c.moveTo(X(-0.065), Y(topY - 0.04)); c.lineTo(X(0.065), Y(topY - 0.04));
      c.lineTo(X(0.095), Y(topY - 0.3)); c.lineTo(X(0), Y(botY + 0.2)); c.lineTo(X(-0.095), Y(topY - 0.3)); c.closePath(); c.fill(); c.stroke();
      c.strokeStyle = "#3a2a1c"; c.lineWidth = 0.085 * k; c.lineCap = "round";
      c.beginPath(); c.moveTo(X(-0.25), Y(topY - 0.04)); c.lineTo(X(0.22), Y(botY + 0.14)); c.stroke();
      c.fillStyle = "#6b4a2f"; c.strokeStyle = ol; c.lineWidth = lwO * k * 0.8;
      rr(c, X(-0.45), Y(hipY + 0.03), 0.25 * k, 0.32 * k, 0.06 * k); c.fill(); c.stroke();
      c.fillStyle = "#f4f6fb"; c.strokeStyle = ol; c.lineWidth = lwO * k * 0.55;
      rr(c, X(0.12), Y(topY - 0.15), 0.14 * k, 0.18 * k, 0.025 * k); c.fill(); c.stroke();
      c.fillStyle = skin.accent; rr(c, X(0.133), Y(topY - 0.175), 0.114 * k, 0.05 * k, 0.012 * k); c.fill();
    }

    // arms
    let armL, armR;
    if (slide) {
      armL = [[-0.24, shoY - 0.06], [-0.4, 0.4], [-0.46, 0.3]];
      armR = [[0.24, shoY - 0.06], [0.4, 0.4], [0.46, 0.3]];
    } else if (air) {
      armL = [[-0.24, shoY - 0.06], [-0.38, shoY - 0.2], [-0.43, shoY + 0.05]];
      armR = [[0.24, shoY - 0.06], [0.38, shoY - 0.2], [0.43, shoY + 0.05]];
    } else {
      const swL = strideB, swR = stride;
      armL = [[-0.24, shoY - 0.06], [-0.33, shoY - 0.23 + swL * 0.03], [-0.33 - swL * 0.03, shoY - 0.4 + swL * 0.14]];
      armR = [[0.24, shoY - 0.06], [0.33, shoY - 0.23 + swR * 0.03], [0.33 - swR * 0.03, shoY - 0.4 + swR * 0.14]];
    }
    const arms = [armL, armR];
    for (let i = 0; i < 2; i++) {
      const arm = arms[i], hnd = arm[arm.length - 1];
      limb(c, fx, fy, k, arm, ol, skin.sleeve, 0.21, 0.145);
      c.fillStyle = tone; c.strokeStyle = ol; c.lineWidth = lwO * k * 0.85;
      c.beginPath(); c.arc(X(hnd[0]), Y(hnd[1]), 0.075 * k, 0, TAU); c.fill(); c.stroke();
    }
    // shoulders hide the arm roots
    c.fillStyle = skin.shirt; c.strokeStyle = ol; c.lineWidth = lwO * k * 0.9;
    c.beginPath(); c.arc(X(-wT / 2 + 0.02), Y(shoY - 0.02), 0.1 * k, 0, TAU); c.fill(); c.stroke();
    c.beginPath(); c.arc(X(wT / 2 - 0.02), Y(shoY - 0.02), 0.1 * k, 0, TAU); c.fill(); c.stroke();

    // head
    const hc = headCY, r = 0.17;
    c.fillStyle = tone; c.strokeStyle = ol; c.lineWidth = lwO * k;
    rr(c, X(-0.065), Y(hc - 0.07), 0.13 * k, 0.17 * k, 0.035 * k); c.fill(); c.stroke();
    // ears
    c.beginPath(); c.arc(X(-r * 0.98), Y(hc + 0.015), 0.045 * k, 0, TAU); c.fill(); c.stroke();
    c.beginPath(); c.arc(X(r * 0.98), Y(hc + 0.015), 0.045 * k, 0, TAU); c.fill(); c.stroke();
    // head sphere
    c.beginPath(); c.arc(X(0), Y(hc), r * k, 0, TAU); c.fill(); c.stroke();
    // hair (lower back of head)
    c.fillStyle = skin.hair;
    c.beginPath(); c.arc(X(0), Y(hc), r * k * 0.97, 0.10 * Math.PI, 0.90 * Math.PI); c.closePath(); c.fill();
    // cap dome
    c.fillStyle = skin.cap;
    c.beginPath(); c.arc(X(0), Y(hc + 0.012), r * 1.05 * k, Math.PI, TAU); c.closePath(); c.fill();
    c.strokeStyle = ol; c.lineWidth = lwO * k * 0.9; c.beginPath(); c.arc(X(0), Y(hc + 0.012), r * 1.05 * k, Math.PI, TAU); c.closePath(); c.stroke();
    // cap adjuster + accent stripe
    c.strokeStyle = skin.accent; c.lineWidth = 0.045 * k; c.lineCap = "round";
    c.beginPath(); c.moveTo(X(-0.09), Y(hc + 0.015)); c.lineTo(X(0.09), Y(hc + 0.015)); c.stroke();
    c.fillStyle = skin.accent; c.beginPath(); c.arc(X(0), Y(hc + r * 0.62), 0.035 * k, 0, TAU); c.fill();

    // shield bubble
    if (S.shield) {
      c.save();
      c.strokeStyle = "rgba(244,195,33," + (0.78 + 0.18 * Math.sin(t * 7)).toFixed(3) + ")";
      c.fillStyle = "rgba(244,195,33,.09)";
      c.lineWidth = 0.07 * k;
      c.beginPath(); c.ellipse(X(0), Y(0.86), 0.62 * k, 0.98 * k, 0, 0, TAU); c.fill(); c.stroke();
      c.strokeStyle = "rgba(255,255,255,.6)"; c.lineWidth = 0.03 * k;
      c.beginPath(); c.ellipse(X(-0.16), Y(1.15), 0.16 * k, 0.34 * k, 0.35, Math.PI * 0.9, Math.PI * 1.55); c.stroke();
      c.restore();
    }
    // slide dust puffs
    if (slide) {
      for (let i = 0; i < 3; i++) {
        const tx = X((i - 1) * 0.34 + Math.sin(t * 22 + i) * 0.05), ty = Y(0.06);
        c.fillStyle = "rgba(224,232,248," + (0.24 - i * 0.05) + ")";
        c.beginPath(); c.arc(tx, ty + 0.02 * k + i * 0.02 * k, (0.09 + i * 0.03) * k, 0, TAU); c.fill();
      }
    }
    c.restore();
  }

  function drawHeldUmbrella(c, p, t) {
    if (!p) return;
    const k = p.s; if (k <= 0) return;
    const sway = S.gliding ? Math.sin(t * 5.5) * 0.055 : 0;
    const tilt = -0.13 + sway + clamp(S.xV * 0.03, -0.16, 0.16);
    const cx = p.x + 0.23 * k + (S.gliding ? Math.sin(t * 4.2) * 0.045 * k : 0);
    const cy = p.y - 1.76 * k;
    c.save();
    c.translate(cx, cy); c.rotate(tilt); c.scale(k, k);
    c.strokeStyle = "#0c1020"; c.lineWidth = 0.085; c.lineCap = "round";
    c.beginPath(); c.moveTo(0, 0.05); c.lineTo(0, 0.98); c.stroke();
    c.strokeStyle = "#d7e3f7"; c.lineWidth = 0.036;
    c.beginPath(); c.moveTo(0, 0.08); c.lineTo(0, 0.94); c.stroke();
    c.strokeStyle = "#0c1020"; c.lineWidth = 0.075;
    c.beginPath(); c.arc(-0.11, 0.98, 0.11, 0, Math.PI); c.stroke();
    const R = 1.32;
    function canopy() {
      c.beginPath();
      c.moveTo(-R, 0.02);
      c.bezierCurveTo(-R * 0.96, -R * 0.9, R * 0.96, -R * 0.9, R, 0.02);
      for (let i = 0; i < 5; i++) {
        const x1 = R - (i + 1) * (2 * R / 5), xm = x1 + R / 5;
        c.quadraticCurveTo(xm, 0.26, x1, 0.02);
      }
      c.closePath();
    }
    canopy(); c.fillStyle = "#2f7be2"; c.strokeStyle = "#0a0c18"; c.lineWidth = 0.065; c.lineJoin = "round"; c.fill(); c.stroke();
    c.save(); canopy(); c.clip();
    const pc = ["#e94b3c", "#f4c321", "#2f7be2", "#f4c321", "#e94b3c"];
    for (let i = 0; i < 5; i++) {
      const xa = -R + i * (2 * R / 5), xb = xa + 2 * R / 5;
      c.fillStyle = pc[i];
      c.beginPath(); c.moveTo(0, -R); c.lineTo(xa, 0.32); c.lineTo(xb, 0.32); c.closePath(); c.fill();
    }
    c.fillStyle = "rgba(255,255,255,.16)";
    c.beginPath(); c.ellipse(-R * 0.36, -R * 0.34, R * 0.28, R * 0.16, -0.5, 0, TAU); c.fill();
    c.restore();
    canopy(); c.strokeStyle = "#0a0c18"; c.lineWidth = 0.065; c.stroke();
    c.fillStyle = "#f4c321"; c.beginPath(); c.arc(0, -R * 0.78, 0.065, 0, TAU); c.fill();
    c.strokeStyle = "#0a0c18"; c.lineWidth = 0.04; c.stroke();
    c.restore();
  }

  function drawTicketChecker(c, p, t, aggressive, caughtNow) {
    if (!p) return;
    const k = p.s, fx = p.x, fy = p.y;
    if (k < 2.5) return;
    const X = function (u) { return fx + u * k; };
    const Y = function (u) { return fy - u * k; };
    const ph = S.runT * TAU * 0.92 + 1.1;
    const sw = Math.sin(ph), swB = Math.sin(ph + Math.PI);
    const bob = Math.abs(Math.sin(ph)) * 0.04;
    const ol = "#0a0c18", lwO = 0.05;
    const skinTone = "#b47a50", jacket = "#1d2844", jacketD = "#121a30", shirtC = "#dfe3ee", navy = "#151e38";
    c.save();
    // legs
    const legA = [[-0.11, 0.68 + bob], [-0.15, 0.37], [-0.15 - sw * 0.04, 0.08 + Math.max(0, sw) * 0.18]];
    const legB = [[0.11, 0.68 + bob], [0.15, 0.37], [0.15 - swB * 0.04, 0.08 + Math.max(0, swB) * 0.18]];
    for (let i = 0; i < 2; i++) {
      const leg = i ? legB : legA, side = i ? 1 : -1, ft = leg[leg.length - 1];
      limb(c, fx, fy, k, leg, ol, navy, 0.24, 0.17);
      c.fillStyle = "#10101a"; c.strokeStyle = ol; c.lineWidth = lwO * k;
      c.beginPath(); c.ellipse(X(ft[0] + side * 0.02), Y(ft[1] + 0.04), 0.13 * k, 0.075 * k, 0, 0, TAU); c.fill(); c.stroke();
    }
    // torso (dark railway TC blazer over a white shirt)
    const topY = 1.3 + bob, botY = 0.66 + bob;
    c.fillStyle = jacket; c.strokeStyle = ol; c.lineWidth = lwO * k;
    rr(c, X(-0.28), Y(topY), 0.56 * k, (topY - botY) * k, 0.14 * k); c.fill(); c.stroke();
    // shirt V under the blazer
    c.fillStyle = shirtC; c.strokeStyle = "rgba(10,12,24,.8)"; c.lineWidth = 0.025 * k;
    c.beginPath(); c.moveTo(X(-0.11), Y(topY - 0.02)); c.lineTo(X(0.11), Y(topY - 0.02)); c.lineTo(X(0), Y(topY - 0.4)); c.closePath(); c.fill(); c.stroke();
    // lapels
    c.strokeStyle = "rgba(95,112,154,.85)"; c.lineWidth = 0.035 * k; c.lineCap = "round";
    c.beginPath(); c.moveTo(X(-0.11), Y(topY - 0.02)); c.lineTo(X(-0.02), Y(topY - 0.35)); c.lineTo(X(0), Y(topY - 0.4)); c.moveTo(X(0.11), Y(topY - 0.02)); c.lineTo(X(0.02), Y(topY - 0.35)); c.lineTo(X(0), Y(topY - 0.4)); c.stroke();
    // side shading + tie
    c.fillStyle = "rgba(4,8,18,.26)"; rr(c, X(0.08), Y(topY - 0.04), 0.18 * k, (topY - botY - 0.1) * k, 0.08 * k); c.fill();
    c.fillStyle = "#c7362f"; c.beginPath(); c.moveTo(X(-0.022), Y(topY - 0.18)); c.lineTo(X(0.022), Y(topY - 0.18)); c.lineTo(X(0.03), Y(topY - 0.4)); c.lineTo(X(0), Y(topY - 0.45)); c.lineTo(X(-0.03), Y(topY - 0.4)); c.closePath(); c.fill();
    // belt
    c.fillStyle = "#0d1326"; c.fillRect(X(-0.28), Y(botY + 0.11), 0.56 * k, 0.11 * k);
    c.fillStyle = "#f4c321"; c.beginPath(); c.arc(X(0), Y(botY + 0.055), 0.055 * k, 0, TAU); c.fill();
    // chest badge, pocket & brass buttons
    c.fillStyle = "#f4c321"; rr(c, X(-0.24), Y(topY - 0.22), 0.15 * k, 0.12 * k, 0.025 * k); c.fill();
    c.strokeStyle = ol; c.lineWidth = 0.02 * k; rr(c, X(-0.24), Y(topY - 0.22), 0.15 * k, 0.12 * k, 0.025 * k); c.stroke();
    c.fillStyle = "#101426"; c.font = "700 " + (0.085 * k) + "px 'Chakra Petch', monospace"; c.textAlign = "center"; c.textBaseline = "middle";
    c.fillText("TC", X(-0.165), Y(topY - 0.158));
    c.fillStyle = "#f4c321";
    for (let bi = 0; bi < 2; bi++) { c.beginPath(); c.arc(X(0.015), Y(topY - 0.2 - bi * 0.18), 0.03 * k, 0, TAU); c.fill(); }
    c.strokeStyle = "rgba(95,112,154,.65)"; c.lineWidth = 0.025 * k;
    c.strokeRect(X(0.09), Y(topY - 0.25), 0.13 * k, 0.09 * k);
    // arms: raised hand with ticket machine (viewer's left), other arm pumping
    const raise = caughtNow ? -0.12 : 0;
    const armA = [[-0.26, topY - 0.1], [-0.46, topY - 0.06], [-0.5 + raise, topY + 0.26]];
    const armB = [[0.26, topY - 0.1], [0.43, topY - 0.28], [0.35 + sw * 0.12, topY - 0.46]];
    const arms = [armA, armB];
    for (let i = 0; i < 2; i++) {
      limb(c, fx, fy, k, arms[i], ol, jacket, 0.21, 0.145);
      const hnd = arms[i][arms[i].length - 1];
      c.fillStyle = skinTone; c.strokeStyle = ol; c.lineWidth = lwO * k * 0.85;
      c.beginPath(); c.arc(X(hnd[0]), Y(hnd[1]), 0.075 * k, 0, TAU); c.fill(); c.stroke();
    }
    // ticket punch machine in raised hand
    const hx = armA[2][0], hy = armA[2][1];
    c.save();
    c.translate(X(hx - 0.03), Y(hy + 0.22));
    c.rotate(-0.18);
    c.fillStyle = "#f4c321"; c.strokeStyle = ol; c.lineWidth = lwO * k * 0.8;
    rr(c, -0.07 * k, -0.2 * k, 0.14 * k, 0.2 * k, 0.02 * k); c.fill(); c.stroke();
    c.fillStyle = "#3a4460"; rr(c, -0.12 * k, -0.03 * k, 0.24 * k, 0.2 * k, 0.05 * k); c.fill(); c.stroke();
    c.fillStyle = "#ff6a5e"; rr(c, -0.03 * k, 0.03 * k, 0.06 * k, 0.06 * k, 0.015 * k); c.fill();
    c.restore();
    // head (big chibi)
    const hc = 1.62 + bob, r = 0.23;
    c.fillStyle = skinTone; c.strokeStyle = ol; c.lineWidth = lwO * k;
    c.beginPath(); c.arc(X(0), Y(hc), r * k, 0, TAU); c.fill(); c.stroke();
    // ears
    c.beginPath(); c.arc(X(-r * 0.98), Y(hc - 0.02), 0.055 * k, 0, TAU); c.fill(); c.stroke();
    c.beginPath(); c.arc(X(r * 0.98), Y(hc - 0.02), 0.055 * k, 0, TAU); c.fill(); c.stroke();
    // hair at temples
    c.fillStyle = "#17131a";
    c.beginPath(); c.arc(X(-r * 0.84), Y(hc + 0.04), 0.075 * k, 0, TAU); c.fill();
    c.beginPath(); c.arc(X(r * 0.84), Y(hc + 0.04), 0.075 * k, 0, TAU); c.fill();
    // cap dome
    const capY = hc + 0.075;
    c.fillStyle = "#18213c";
    c.beginPath(); c.arc(X(0), Y(capY), r * 1.07 * k, Math.PI, TAU); c.closePath(); c.fill();
    c.strokeStyle = ol; c.lineWidth = lwO * k; c.beginPath(); c.arc(X(0), Y(capY), r * 1.07 * k, Math.PI, TAU); c.closePath(); c.stroke();
    // cap brim (seen from the front as a wide dark ribbon over the forehead)
    c.fillStyle = "#0e1630";
    rr(c, X(-r * 1.12), Y(capY - 0.0), r * 2.24 * k, 0.11 * k, 0.055 * k); c.fill(); c.stroke();
    // cap badge
    c.fillStyle = "#f4c321"; c.beginPath(); c.arc(X(0), Y(capY + 0.1), 0.055 * k, 0, TAU); c.fill();
    c.strokeStyle = ol; c.lineWidth = 0.025 * k; c.stroke();
    // eyes
    const eyeY = hc + 0.0;
    for (let i = -1; i <= 1; i += 2) {
      c.fillStyle = "#fff9ef"; c.strokeStyle = ol; c.lineWidth = 0.03 * k;
      c.beginPath(); c.ellipse(X(i * 0.095), Y(eyeY), 0.06 * k, 0.048 * k, 0, 0, TAU); c.fill(); c.stroke();
      c.fillStyle = "#14131c"; c.beginPath(); c.arc(X(i * 0.085), Y(eyeY - 0.005), 0.029 * k, 0, TAU); c.fill();
      // angry eyebrows
      c.strokeStyle = "#17131a"; c.lineWidth = 0.045 * k; c.lineCap = "round";
      c.beginPath(); c.moveTo(X(i * 0.17), Y(eyeY + 0.13)); c.lineTo(X(i * 0.03), Y(eyeY + 0.06)); c.stroke();
    }
    // moustache
    c.fillStyle = "#17131a";
    c.beginPath(); c.ellipse(X(-0.085), Y(hc - 0.105), 0.095 * k, 0.038 * k, 0.28, 0, TAU); c.fill();
    c.beginPath(); c.ellipse(X(0.085), Y(hc - 0.105), 0.095 * k, 0.038 * k, -0.28, 0, TAU); c.fill();
    c.beginPath(); c.ellipse(X(0), Y(hc - 0.095), 0.06 * k, 0.032 * k, 0, 0, TAU); c.fill();
    // mouth (shouting)
    const mo = caughtNow ? 1 : (0.75 + 0.25 * Math.sin(t * 10));
    c.fillStyle = "#3d1420"; c.strokeStyle = ol; c.lineWidth = 0.03 * k;
    c.beginPath(); c.ellipse(X(0), Y(hc - 0.195), 0.075 * k, 0.055 * k * mo, 0, 0, TAU); c.fill(); c.stroke();
    c.fillStyle = "#fff9ef"; c.fillRect(X(-0.05), Y(hc - 0.16), 0.1 * k, 0.025 * k);
    // speech bubble
    if (aggressive) {
      const msg = caughtNow ? "GOTCHA!" : (S.gap < 1.35 ? "PAKDA JAYEGA!" : "TICKET DIKHAO!");
      const fs = clamp(k * 0.19, 11, 30);
      c.font = fs + "px Bangers, cursive";
      const tw = c.measureText(msg).width + fs * 0.9, th = fs * 1.65;
      let bx = X(0), by = Y(hc + 0.95 + Math.sin(t * 3) * 0.03);
      bx = clamp(bx, tw / 2 + 8, CW - tw / 2 - 8); by = clamp(by, th / 2 + 70, CH - 40);
      c.fillStyle = "#fff9e7"; c.strokeStyle = ol; c.lineWidth = Math.max(2, fs * 0.14); c.lineJoin = "round";
      rr(c, bx - tw / 2, by - th / 2, tw, th, th * 0.34); c.fill(); c.stroke();
      // tail
      c.beginPath(); c.moveTo(bx - fs * 0.3, by + th * 0.42); c.lineTo(bx + fs * 0.1, by + th * 0.42); c.lineTo(bx - fs * 0.15, by + th * 0.86); c.closePath(); c.fill(); c.stroke();
      c.fillStyle = "#14131c"; c.textAlign = "center"; c.textBaseline = "middle";
      c.fillText(msg, bx, by + fs * 0.06);
    }
    c.restore();
  }

  /* ---------------- Particles & floating text ---------------- */
  function drawParticles(c, t) {
    for (let i = 0; i < S.parts.length; i++) {
      const pt = S.parts[i], p = project(pt.x, pt.y, pt.z);
      if (!p) continue;
      const a = clamp(pt.life / pt.max, 0, 1);
      const sz = pt.size * p.s;
      c.save(); c.globalAlpha = a;
      if (pt.kind === "confetti") {
        c.translate(p.x, p.y); c.rotate(pt.spin + t * 5 + i);
        c.fillStyle = pt.color; c.fillRect(-sz, -sz * 0.5, sz * 2, sz);
      } else if (pt.kind === "dust") {
        c.fillStyle = pt.color; c.beginPath(); c.arc(p.x, p.y, sz * (1.3 - a * 0.5), 0, TAU); c.fill();
      } else {
        c.fillStyle = pt.color; c.beginPath(); c.arc(p.x, p.y, sz * (0.5 + a * 0.7), 0, TAU); c.fill();
      }
      c.restore();
    }
  }
  function drawFloats(c, t) {
    for (let i = 0; i < S.floats.length; i++) {
      const f = S.floats[i], p = project(f.x, f.y, f.z);
      if (!p) continue;
      const a = clamp(f.life / (f.max * 0.45), 0, 1);
      const fs = clamp(f.size * p.s * 0.3, 12, 40);
      c.save(); c.globalAlpha = a;
      c.font = fs + "px Bangers, cursive"; c.textAlign = "center"; c.textBaseline = "middle"; c.lineJoin = "round";
      c.lineWidth = Math.max(3, fs * 0.2); c.strokeStyle = "#0a0c18"; c.strokeText(f.text, p.x, p.y);
      c.fillStyle = f.color || "#f4c321"; c.fillText(f.text, p.x, p.y);
      c.restore();
    }
  }

  /* ---------------- Main scene assembly ---------------- */
  function drawTCAt(c, t, tcZ) {
    const tcX = clamp(S.x * 0.82 + Math.sin(S.runT * 6.3) * 0.055, -1.7, 1.7);
    const p = project(tcX, 0, tcZ);
    if (!p) return;
    drawShadow(c, tcX, tcZ, 0, 0.42);
    const aggressive = S.phase === "caught" || S.gap < 2.85;
    drawTicketChecker(c, p, t, aggressive, S.phase === "caught");
  }
  function renderScene(c, t) {
    const sh = S.shake;
    c.save();
    if (sh > 0.05) c.translate((Math.random() - 0.5) * sh * 1.3, (Math.random() - 0.5) * sh * 1.3);
    if (Math.abs(camRoll) > 0.0005) {
      c.translate(CW * 0.5, CH * 0.56);
      c.rotate(camRoll);
      c.translate(-CW * 0.5, -CH * 0.56);
    }
    drawBackdrop(c, t);
    setupView();

    const bucket = {};
    for (let i = 0; i < S.entities.length; i++) {
      const e = S.entities[i];
      if (e.type !== "gantry" && (e.z > S.playerZ + 140 || e.z < camZ - 2)) continue;
      const bi = Math.floor(e.z / STRIP);
      (bucket[bi] || (bucket[bi] = [])).push(e);
    }
    const showTC = S.phase === "run" || S.phase === "paused" || S.phase === "caught";
    const tcZ = S.phase === "caught" ? S.playerZ - 0.24 : S.playerZ - Math.max(0, S.gap) * TC_PER_M;
    const pz = S.playerZ;
    const kFar = Math.floor((S.playerZ + 136) / STRIP);
    const kNear = Math.ceil((camZ + 0.7) / STRIP);
    for (let k = kFar; k >= kNear; k--) {
      const z0 = k * STRIP, z1 = z0 + STRIP;
      drawBucketScenery(c, k, z0, z1, t);
      drawRoofPiece(c, z0, z1, k, t);
      const list = bucket[k];
      if (list && list.length > 1) list.sort(function (a, b) { return b.z - a.z; });
      const hasPlayer = pz >= z0 && pz < z1;
      const hasTC = showTC && tcZ >= z0 && tcZ < z1;
      if (hasPlayer) {
        if (list) for (let i = 0; i < list.length; i++) if (list[i].z >= pz) drawEntity(c, list[i], t);
        if (hasTC && tcZ >= pz) drawTCAt(c, t, tcZ);
        drawShadow(c, S.x, pz, S.y, 0.42);
        const runP = project(S.x, S.y, pz);
        drawRunner(c, runP, t);
        if (S.umbrellaT > 0) drawHeldUmbrella(c, runP, t);
        if (list) for (let i = 0; i < list.length; i++) if (list[i].z < pz) drawEntity(c, list[i], t);
        if (hasTC && tcZ < pz) drawTCAt(c, t, tcZ);
      } else {
        if (list) for (let i = 0; i < list.length; i++) drawEntity(c, list[i], t);
        if (hasTC) drawTCAt(c, t, tcZ);
      }
    }
    drawParticles(c, t);
    drawFloats(c, t);
    c.restore();
  }

  function drawOverlays(c, t) {
    const w = S.w || {};
    const wet = clamp(w.wet || 0, 0, 1);
    const rainAmt = clamp(S.rain || 0, 0, 1);
    const cine = S.cine || {};
    // horizon haze
    const hz = c.createLinearGradient(0, hor - 10, 0, hor + CH * 0.17);
    hz.addColorStop(0, rgba(sky.haze, 0));
    hz.addColorStop(0.28, rgba(sky.haze, 0.26 * (1 - sky.dark * 0.55)));
    hz.addColorStop(1, rgba(sky.haze, 0));
    c.fillStyle = hz; c.fillRect(0, hor - 10, CW, CH * 0.18);

    // low monsoon mist rolling over the tracks
    if (wet > 0.04 || rainAmt > 0.04) {
      const mAmt = Math.max(wet * 0.6, rainAmt * 0.52);
      c.save();
      const mistN = S.lowGfx ? 2 : 4;
      for (let i = 0; i < mistN; i++) {
        const seed = i * 17 + 5;
        const cy = hor + (0.025 + i * 0.058) * CH + Math.sin(t * 0.35 + i * 1.7) * CH * 0.012;
        const cx = (((hash2(seed, 3) * 1.3 + t * (0.008 + i * 0.004)) % 1.3) - 0.15) * CW;
        const cw = CW * (0.42 + hash2(seed, 7) * 0.34);
        const ch = CH * (0.042 + hash2(seed, 11) * 0.034);
        const mg = c.createRadialGradient(cx, cy, 0, cx, cy, cw);
        mg.addColorStop(0, "rgba(176,192,220," + (0.11 * mAmt).toFixed(3) + ")");
        mg.addColorStop(0.55, "rgba(160,178,210," + (0.055 * mAmt).toFixed(3) + ")");
        mg.addColorStop(1, "rgba(150,170,200,0)");
        c.fillStyle = mg;
        c.beginPath(); c.ellipse(cx, cy, cw, ch, 0, 0, TAU); c.fill();
      }
      c.restore();
    }

    // rain: cold wash + two parallax layers of wind-slanted streaks + roof splashes
    if (rainAmt > 0.02 && S.phase !== "menu") {
      c.save();
      c.fillStyle = "rgba(6,10,26," + (0.2 * rainAmt).toFixed(3) + ")"; c.fillRect(0, 0, CW, CH);
      const wind = w.wind == null ? 0.25 : w.wind;
      const slant = clamp(0.18 + wind * 0.26, 0.12, 0.7);
      c.lineCap = "round";
      // fine distant rain
      const nFar = Math.floor((S.lowGfx ? 32 : 95) * rainAmt);
      for (let i = 0; i < nFar; i++) {
        const h1 = hash2(i, 241), h2 = hash2(i, 251), h3 = hash2(i, 257);
        const sp = 520 + h3 * 420;
        const y = ((h1 * (CH + 120) + t * sp) % (CH + 120)) - 60;
        const x = ((h2 * (CW + 160) - y * slant * 0.6 - t * 110) % (CW + 160) + (CW + 160)) % (CW + 160) - 80;
        const len = 9 + h3 * 17;
        c.strokeStyle = "rgba(184,206,246," + ((0.09 + 0.12 * h2) * rainAmt).toFixed(3) + ")";
        c.lineWidth = 0.75 + h3 * 0.7;
        c.beginPath(); c.moveTo(x, y); c.lineTo(x - len * slant, y + len); c.stroke();
      }
      // heavy near streaks
      const n = Math.floor((S.lowGfx ? 30 : 92) * rainAmt);
      for (let i = 0; i < n; i++) {
        const h1 = hash2(i, 301), h2 = hash2(i, 307), h3 = hash2(i, 311);
        const sp = 980 + h3 * 820;
        const y = ((h1 * (CH + 160) + t * sp) % (CH + 160)) - 80;
        const x = ((h2 * (CW + 220) - y * slant - t * 190) % (CW + 220) + (CW + 220)) % (CW + 220) - 110;
        const len = 20 + h3 * 42;
        c.strokeStyle = "rgba(202,222,255," + ((0.15 + 0.2 * h2) * rainAmt).toFixed(3) + ")";
        c.lineWidth = 1.15 + h3 * 1.35;
        c.beginPath(); c.moveTo(x, y); c.lineTo(x - len * slant, y + len); c.stroke();
      }
      // low puddle splashes on the roof
      const spN = S.lowGfx ? 0 : Math.floor(9 * rainAmt);
      for (let i = 0; i < spN; i++) {
        const ph = t * (2 + hash2(i, 401)) + i * 2.1;
        const sx = (hash2(i, 409) - 0.5) * 0.8, sz = S.playerZ + 1 + hash2(i, 419) * 8;
        const sp = project(S.x + sx, 0.02, sz);
        if (!sp) continue;
        const rr2 = (0.06 + 0.2 * (ph % 1)) * sp.s;
        c.strokeStyle = "rgba(200,222,255," + (0.35 * rainAmt * (1 - (ph % 1))).toFixed(3) + ")";
        c.lineWidth = Math.max(1, sp.s * 0.025);
        c.beginPath(); c.ellipse(sp.x, sp.y, rr2, rr2 * 0.34, 0, 0, TAU); c.stroke();
      }
      c.restore();
    }

    // rain droplets beading and sliding down the camera lens
    if (!S.lowGfx && rainAmt > 0.26 && (S.phase === "run" || S.phase === "caught" || S.phase === "finish")) {
      const drops = Math.floor(9 * clamp((rainAmt - 0.22) / 0.78, 0, 1));
      c.save();
      for (let i = 0; i < drops; i++) {
        const h1 = hash2(i, 1301), h2 = hash2(i, 1303), h3 = hash2(i, 1307), h4 = hash2(i, 1309);
        const cycle = 6 + h3 * 5;
        const ph = (t * (0.22 + h4 * 0.28) + h1 * cycle) % cycle;
        const slide = ph > cycle * 0.52 ? (ph - cycle * 0.52) * 26 : 0;
        const x = h2 * CW + Math.sin(t * 0.7 + i * 2.1) * 4;
        const y = (h1 * CH * 0.8 + slide * 2.2) % CH;
        const r = 2.2 + h3 * 4.4;
        if (slide > 0.5) {
          const trail = Math.min(64, slide * 1.6);
          const tg = c.createLinearGradient(x, y - trail, x, y);
          tg.addColorStop(0, "rgba(206,224,255,0)");
          tg.addColorStop(1, "rgba(206,224,255," + (0.16 * rainAmt).toFixed(3) + ")");
          c.strokeStyle = tg; c.lineWidth = Math.max(1, r * 0.5); c.lineCap = "round";
          c.beginPath(); c.moveTo(x, y - trail); c.lineTo(x, y); c.stroke();
        }
        const dg = c.createRadialGradient(x - r * 0.3, y - r * 0.35, r * 0.1, x, y, r * 1.2);
        dg.addColorStop(0, "rgba(235,244,255," + (0.42 * rainAmt).toFixed(3) + ")");
        dg.addColorStop(0.45, "rgba(160,190,232," + (0.17 * rainAmt).toFixed(3) + ")");
        dg.addColorStop(1, "rgba(110,140,190," + (0.05 * rainAmt).toFixed(3) + ")");
        c.fillStyle = dg; c.strokeStyle = "rgba(222,236,255," + (0.3 * rainAmt).toFixed(3) + ")"; c.lineWidth = 1;
        c.beginPath(); c.ellipse(x, y, r, r * 1.25, 0, 0, TAU); c.fill(); c.stroke();
        c.fillStyle = "rgba(255,255,255," + (0.55 * rainAmt).toFixed(3) + ")";
        c.beginPath(); c.ellipse(x - r * 0.32, y - r * 0.38, r * 0.24, r * 0.34, -0.4, 0, TAU); c.fill();
      }
      c.restore();
    }

    // turbo speed lines + warm wash
    if (S.turboT > 0 && (S.phase === "run" || S.phase === "finish")) {
      c.save();
      const cx = CW * 0.5, cy = hor + CH * 0.24;
      const R = Math.hypot(CW, CH) * 0.62;
      c.lineCap = "round";
      const turboN = S.lowGfx ? 14 : 30;
      for (let i = 0; i < turboN; i++) {
        const a = (i / turboN) * TAU + hash2(i, 501) * 0.25 + t * 0.6;
        const r0 = R * (0.42 + hash2(i, 509) * 0.22 + 0.06 * Math.sin(t * 30 + i));
        const r1 = R * (0.78 + hash2(i, 521) * 0.3);
        c.strokeStyle = "rgba(255,246,222," + (0.14 + 0.2 * hash2(i, 523)).toFixed(3) + ")";
        c.lineWidth = 1.6 + hash2(i, 541) * 2.6;
        c.beginPath(); c.moveTo(cx + Math.cos(a) * r0, cy + Math.sin(a) * r0 * 0.9); c.lineTo(cx + Math.cos(a) * r1, cy + Math.sin(a) * r1 * 0.9); c.stroke();
      }
      const tg = c.createRadialGradient(cx, cy, R * 0.28, cx, cy, R);
      tg.addColorStop(0, "rgba(255,150,70,0)");
      tg.addColorStop(1, "rgba(255,140,60,.2)");
      c.fillStyle = tg; c.fillRect(0, 0, CW, CH);
      c.restore();
    }

    // danger vignette (ticket checker breathing down your neck)
    if (S.phase === "run" && S.gap < 1.7) {
      const pulse = clamp((1.7 - S.gap) / 1.05, 0, 1);
      const ag = 0.16 + 0.14 * pulse + 0.05 * Math.sin(t * 9);
      const rg = c.createRadialGradient(CW / 2, CH / 2, Math.min(CW, CH) * 0.34, CW / 2, CH / 2, Math.max(CW, CH) * 0.72);
      rg.addColorStop(0, "rgba(255,50,50,0)");
      rg.addColorStop(1, "rgba(255,42,42," + ag.toFixed(3) + ")");
      c.fillStyle = rg; c.fillRect(0, 0, CW, CH);
    }
    if (S.hitFlash > 0) {
      const rg = c.createRadialGradient(CW / 2, CH / 2, Math.min(CW, CH) * 0.26, CW / 2, CH / 2, Math.max(CW, CH) * 0.72);
      rg.addColorStop(0, "rgba(255,60,50,0)");
      rg.addColorStop(1, "rgba(255,48,40," + (S.hitFlash * 0.55).toFixed(3) + ")");
      c.fillStyle = rg; c.fillRect(0, 0, CW, CH);
    }
    if (S.flash > 0) {
      c.fillStyle = "rgba(" + S.flashColor + "," + (S.flash * 0.32).toFixed(3) + ")";
      c.fillRect(0, 0, CW, CH);
    }
    // lightning flash
    if ((w.boltT || 0) > 0 && (w.flash || 0) > 0.01) {
      c.fillStyle = "rgba(202,222,255," + (0.2 * clamp(w.flash, 0, 1)).toFixed(3) + ")";
      c.fillRect(0, 0, CW, CH);
    }
    // standard cinematic vignette
    const vg = c.createRadialGradient(CW / 2, CH * 0.5, Math.min(CW, CH) * 0.36, CW / 2, CH * 0.5, Math.max(CW, CH) * 0.76);
    vg.addColorStop(0, "rgba(4,6,14,0)");
    vg.addColorStop(1, "rgba(4,6,14,.5)");
    c.fillStyle = vg; c.fillRect(0, 0, CW, CH);

    // ---------------- cinematic letterbox & title cards ----------------
    const phase = S.phase;
    const introK = clamp(cine.intro || 0, 0, 1);
    const caughtK = clamp(cine.caught || 0, 0, 1);
    const finishK = clamp(cine.finish || 0, 0, 1);
    let barK = 0;
    if (phase === "count") barK = smooth(clamp(introK * 4, 0, 1));
    else if (phase === "caught") barK = smooth(clamp(caughtK * 1.7, 0, 1));
    else if (phase === "finish") barK = smooth(clamp(finishK * 1.7, 0, 1));
    const bh = Math.max(26, CH * 0.088) * barK;
    if (barK > 0.002) {
      c.save();
      c.fillStyle = "#05060d";
      c.fillRect(0, 0, CW, bh);
      c.fillRect(0, CH - bh, CW, bh);
      c.fillStyle = "rgba(244,195,33," + (0.55 * barK).toFixed(3) + ")";
      const rim = Math.max(1, CH * 0.0022);
      c.fillRect(0, bh - rim, CW, rim);
      c.fillRect(0, CH - bh, CW, rim);
      c.restore();
    }

    if (phase === "count" && (S.countT || 0) > 0) {
      const appear = smooth(clamp((2.1 - S.countT) / 0.3, 0, 1));
      const vanish = smooth(clamp(S.countT / 0.35, 0, 1));
      const a = appear * vanish;
      if (a > 0.01) {
        c.save();
        c.globalAlpha = a;
        const cardY = CH * 0.38 + (1 - appear) * CH * 0.035;
        c.textAlign = "center"; c.textBaseline = "middle";
        // kicker
        const kickFs = clamp(CH * 0.024, 12, 20);
        c.font = "700 " + kickFs + "px 'Chakra Petch', monospace";
        c.fillStyle = "rgba(244,195,33,.95)";
        c.fillText("W E S T E R N   L I N E   ·   M U M B A I", CW * 0.5, cardY - clamp(CH * 0.115, 54, 118));
        // title
        const bigFs = clamp(CH * 0.135, 46, 126);
        c.font = bigFs + "px Bangers, cursive";
        c.lineJoin = "round";
        c.lineWidth = Math.max(5, bigFs * 0.09);
        c.strokeStyle = "#05060d";
        c.strokeText("MUMBAI LOCAL", CW * 0.5, cardY);
        const tg2 = c.createLinearGradient(0, cardY - bigFs * 0.6, 0, cardY + bigFs * 0.45);
        tg2.addColorStop(0, "#fff6dc");
        tg2.addColorStop(0.5, "#f4c321");
        tg2.addColorStop(1, "#ff8a3d");
        c.fillStyle = tg2;
        c.fillText("MUMBAI LOCAL", CW * 0.5, cardY);
        // route line
        const subFs = clamp(CH * 0.034, 15, 28);
        c.font = "700 " + subFs + "px 'Chakra Petch', monospace";
        c.lineWidth = Math.max(3, subFs * 0.2); c.strokeStyle = "rgba(5,6,13,.9)";
        const routeTxt = "BORIVALI  →  CHURCHGATE";
        c.strokeText(routeTxt, CW * 0.5, cardY + clamp(CH * 0.105, 48, 104));
        c.fillStyle = "#fff4d8";
        c.fillText(routeTxt, CW * 0.5, cardY + clamp(CH * 0.105, 48, 104));
        // gold rules
        const ruleW = Math.min(CW * 0.28, bigFs * 5.2);
        c.fillStyle = "rgba(244,195,33,.85)";
        const ry = cardY + clamp(CH * 0.058, 26, 58);
        c.fillRect(CW * 0.5 - ruleW * 0.5, ry, ruleW, Math.max(1.5, CH * 0.003));
        const smallFs = clamp(CH * 0.022, 11, 17);
        c.font = "600 " + smallFs + "px 'Chakra Petch', monospace";
        c.fillStyle = "rgba(220,228,245,.85)";
        c.fillText("22 STATIONS  ·  33.98 KM  ·  PLATFORM 4", CW * 0.5, cardY + clamp(CH * 0.148, 68, 144));
        c.restore();
      }
    }
    if (phase === "run" && (cine.title || 0) > 0.01) {
      const a = smooth(clamp(cine.title, 0, 1));
      if (a > 0.01) {
        c.save();
        c.globalAlpha = a;
        const y = CH * 0.215 - (1 - a) * CH * 0.018;
        c.textAlign = "center"; c.textBaseline = "middle";
        const bigFs = clamp(CH * 0.045, 20, 38);
        c.font = bigFs + "px Bangers, cursive";
        c.lineJoin = "round"; c.lineWidth = Math.max(4, bigFs * 0.16); c.strokeStyle = "rgba(5,6,13,.85)";
        const txt = "BORIVALI  →  CHURCHGATE";
        c.strokeText(txt, CW * 0.5, y); c.fillStyle = "#f4c321"; c.fillText(txt, CW * 0.5, y);
        const subFs = clamp(CH * 0.02, 10, 15);
        c.font = "700 " + subFs + "px 'Chakra Petch', monospace";
        c.lineWidth = 3; c.strokeStyle = "rgba(5,6,13,.8)";
        const subTxt = "MUMBAI LOCAL  ·  WESTERN LINE  ·  34 KM";
        c.strokeText(subTxt, CW * 0.5, y + bigFs * 0.78);
        c.fillStyle = "rgba(255,245,220,.9)"; c.fillText(subTxt, CW * 0.5, y + bigFs * 0.78);
        c.restore();
      }
    }
    if (phase === "caught" && barK > 0.02) {
      const a = clamp(caughtK * 2.2, 0, 1);
      c.save();
      c.globalAlpha = a;
      const y = CH - bh * 0.5;
      c.textAlign = "center"; c.textBaseline = "middle";
      const fs = clamp(bh * 0.46, 14, 34);
      c.font = fs + "px Bangers, cursive";
      c.lineJoin = "round"; c.lineWidth = Math.max(3, fs * 0.12); c.strokeStyle = "#05060d";
      c.strokeText("PAKDI GAYE!  ·  CASE CLOSED", CW * 0.5, y);
      c.fillStyle = "#ff6a5e";
      c.fillText("PAKDI GAYE!  ·  CASE CLOSED", CW * 0.5, y);
      // top bar caption
      const tfs = clamp(bh * 0.3, 11, 20);
      c.font = "700 " + tfs + "px 'Chakra Petch', monospace";
      c.fillStyle = "rgba(225,232,248,.85)";
      c.fillText("TICKET CHECK  ·  BINA TICKET, NO MERCY", CW * 0.5, bh * 0.5);
      c.restore();
    }
    if (phase === "finish" && barK > 0.02) {
      const a = clamp(finishK * 2.2, 0, 1);
      c.save();
      c.globalAlpha = a;
      const y = CH - bh * 0.5;
      c.textAlign = "center"; c.textBaseline = "middle";
      const fs = clamp(bh * 0.46, 14, 34);
      c.font = fs + "px Bangers, cursive";
      c.lineJoin = "round"; c.lineWidth = Math.max(3, fs * 0.12); c.strokeStyle = "#05060d";
      c.strokeText("CHURCHGATE  ·  FULL MARKS", CW * 0.5, y);
      c.fillStyle = "#f4c321";
      c.fillText("CHURCHGATE  ·  FULL MARKS", CW * 0.5, y);
      const tfs = clamp(bh * 0.3, 11, 20);
      c.font = "700 " + tfs + "px 'Chakra Petch', monospace";
      c.fillStyle = "rgba(225,232,248,.85)";
      c.fillText("MUMBAI LOCAL  ·  33.98 KM  ·  RUN COMPLETE", CW * 0.5, bh * 0.5);
      c.restore();
    }
  }
  function render(now) {
    if (!ctx) return;
    ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
    ctx.clearRect(0, 0, CW, CH);
    const t = now / 1000;
    setupView();
    renderScene(ctx, t);
    drawOverlays(ctx, t);
  }

  /* ============================================================
     FLOW, LOOP, INIT
     ============================================================ */
  function clearKeyState() { S.swipe = null; }
  function startRun() {
    if (!S.open) return;
    if (audio()) audio().unlock();
    clearTransient();
    resetRun();
    S.phase = "count"; S.countT = 2.1; S.countShown = 4;
    el.loading.classList.add("done");
    hideOverlay(); el.pause.hidden = true;
    el.combo.hidden = true;
    S.lastTs = performance.now();
    clearKeyState();
    sfx("click");
    if (audio()) {
      audio().stopMusic();
      audio().startMusic("local");
      audio().setEngine(true, 0.05, false);
    }
    showToast("BORIVALI · PLATFORM 4", "CHUK CHUK…", "Borivali → Churchgate · 34.0 km", 1.75);
    updateHud(true);
  }
  function pauseGame(reason) {
    if (S.phase !== "run" && S.phase !== "count") return;
    S.pausedFrom = S.phase; S.phase = "paused"; S.pauseReason = reason || "user";
    el.pause.hidden = false;
    clearKeyState();
    if (S.meme) { if (S.meme.nearActive) { stopClip("pakad"); S.meme.nearActive = false; } S.meme.nearCd = Math.min(S.meme.nearCd || 0, 0.25); }
    if (audio()) {
      audio().setEngine(false);
      if (S.rainLoud) { audio().setRain(false); S.rainLoud = false; }
      audio().stopMusic();
    }
  }
  function resumeGame() {
    if (S.phase !== "paused") return;
    S.phase = S.pausedFrom || "run"; S.pausedFrom = null;
    el.pause.hidden = true; S.lastTs = performance.now();
    if (audio()) {
      audio().unlock();
      audio().startMusic("local");
      audio().setEngine(true, clamp(S.speed / 22, 0, 1), S.turboT > 0);
    }
  }
  function autoPause() {
    if (S.open && S.phase === "run") pauseGame("auto");
  }
  function quitToHome() {
    if (window.ArcadeNav) window.ArcadeNav.show("home");
    else closeGame();
  }
  function setupMenuScene() {
    S.phase = "menu"; S.finished = false; S.result = null; S.pausedFrom = null;
    S.playerZ = 14; S.prevZ = 14; S.laneIdx = 1; S.x = 0; S.y = 0; S.vy = 0; S.onGround = true;
    S.sliding = false; S.slideT = 0; S.slideQueued = false; S.speed = 0;
    S.gap = START_GAP; S.turboT = 0; S.shield = false; S.combo = 0; S.comboT = 0;
    S.umbrellaT = 0; S.gliding = false; S.chaiDrinks = 0; S.hornT = 5.5;
    S.tutorial = { active: false, step: 0, doneMask: 0, pending: false, auto: false };
    hideTutorialUi();
    S.tod = 0.36; S.rain = 0; S.rainLoud = false; S.rainTick = 0; S.shake = 0; S.flash = 0; S.hitFlash = 0;
    S.invulnT = 0; S.stumbleT = 0; S.coins = 0; S.score = 0; S.bonusScore = 0; S.distPts = 0;
    S.xV = 0; S.lean = 0; S.slideTilt = 0; S.jumpT = 0; S.jumpHeld = false; S.jumpBuf = 0; S.slideBuf = 0; S.coyote = 0;
    S.w = { rain: 0, wet: 0, cloud: 0.24, wind: 0.2, boltT: 0, boltSeed: 1, nextBolt: 2.6, thunderT: 0, flash: 0, rainPop: false };
    S.cine = { intro: 0, title: 0, caught: 0, finish: 0 };
    S.meme = { nearCd: 0, slapCd: 0, caughtPlayed: false };
    if (audio() && audio().stopClip) audio().stopClip();
    S.nextStation = 1; S.elapsed = 0; S.entities = []; S.parts = []; S.floats = [];
    S.cam = { x: 0, bob: 0, tilt: 0, roll: 0 };
    spawnCoinLine(30, 1, 4, 2.35);
    addEnt({ type: "chai", x: LANES[0], y: 0.92, z: 47, hit: false, spin: 0 });
    resetHudCache(); updateHud(true);
    if (el.combo) el.combo.hidden = true;
  }
  function openGame() {
    S.open = true;
    stats = loadStats();
    S.skinIdx = safeSkinIdx();
    S.lowGfx = resolveLowGfx();
    applyLowGfxClass();
    A.muteIcons();
    resize();
    setupMenuScene();
    renderMenu();
    showOverlay();
    el.pause.hidden = true;
    clearTransient();
    if (!S.loaded) startLoading();
    S.lastTs = performance.now();
    if (!S.raf) S.raf = requestAnimationFrame(loop);
  }
  function closeGame() {
    if (!S.open) return;
    S.open = false;
    if (S.raf) { cancelAnimationFrame(S.raf); S.raf = 0; }
    if (S.loadTimer) { clearInterval(S.loadTimer); S.loadTimer = 0; }
    el.pause.hidden = true;
    clearTransient();
    clearKeyState();
    if (audio()) audio().stopAll();
    S.phase = "menu"; S.result = null; S.pausedFrom = null;
    S.turboT = 0; S.shield = false; S.rainLoud = false;
    S.umbrellaT = 0; S.gliding = false; S.tutorial = { active: false, step: 0, doneMask: 0, pending: false, auto: false };
    hideTutorialUi();
    const scr = $("local"); if (scr) scr.classList.remove("turbo");
  }
  function step(dt, now) {
    switch (S.phase) {
      case "count": updateCountdown(dt); updateFx(dt); S.shake *= Math.exp(-7 * dt); break;
      case "run": updateRun(dt); break;
      case "caught": updateCaught(dt); break;
      case "finish": updateFinish(dt); break;
      case "menu": case "results": updateAmbient(dt); break;
      case "paused": break;
      default: break;
    }
    if (S.phase === "run" && S.turboT <= 0) {
      const scr = $("local");
      if (scr && scr.classList.contains("turbo")) scr.classList.remove("turbo");
    }
  }
  function loop(now) {
    if (!S.open) { S.raf = 0; return; }
    const dt = Math.min(0.04, Math.max(0.001, (now - S.lastTs) / 1000));
    S.lastTs = now;
    step(dt, now);
    render(now);
    S.raf = requestAnimationFrame(loop);
  }
  function resize() {
    const scr = $("local");
    const rect = scr ? scr.getBoundingClientRect() : null;
    let w = rect && rect.width ? rect.width : window.innerWidth;
    let h = rect && rect.height ? rect.height : window.innerHeight;
    if (w < 100) w = window.innerWidth;
    if (h < 100) h = window.innerHeight;
    DPR = Math.min(S.lowGfx ? 1 : 2, window.devicePixelRatio || 1);
    CW = Math.max(320, Math.round(w)); CH = Math.max(320, Math.round(h));
    if (canvas) {
      canvas.width = Math.round(CW * DPR); canvas.height = Math.round(CH * DPR);
      ctx = canvas.getContext("2d");
    }
  }
  function toggleFullscreen() {
    const target = $("local") || document.documentElement;
    try {
      if (document.fullscreenElement) document.exitFullscreen();
      else if (target.requestFullscreen) target.requestFullscreen();
    } catch (e) { /* ignore */ }
  }
  function init() {
    stats = loadStats();
    S.skinIdx = safeSkinIdx();
    S.lowGfx = resolveLowGfx();
    applyLowGfxClass();
    buildStops();
    setupInput();
    resize();
    setupMenuScene();
    if (el.back) el.back.addEventListener("click", function () { sfx("back"); quitToHome(); });
    if (el.mute) el.mute.addEventListener("click", function () { sfx("click"); toggleMute(); });
    if (el.fullscreen) el.fullscreen.addEventListener("click", function () { sfx("click"); toggleFullscreen(); });
    if (el.pauseBtn) el.pauseBtn.addEventListener("click", function () { sfx("click"); pauseGame("user"); });
    if (el.resume) el.resume.addEventListener("click", function () { sfx("click"); resumeGame(); });
    if (el.restart) el.restart.addEventListener("click", function () {
      sfx("click"); el.pause.hidden = true; S.phase = "menu"; S.pausedFrom = null; startRun();
    });
    if (el.quit) el.quit.addEventListener("click", function () { sfx("back"); el.pause.hidden = true; quitToHome(); });
    document.addEventListener("fullscreenchange", resize);
    window.addEventListener("resize", resize);
    window.addEventListener("orientationchange", function () { setTimeout(resize, 120); });
    // Pause automatically when the window loses focus mid-run on desktop
    window.addEventListener("blur", function () { if (S.open && S.phase === "run") pauseGame("auto"); });
  }

  window.LocalGame = {
    open: openGame,
    close: closeGame,
    start: startRun,
    pause: function () { pauseGame("user"); },
    resume: resumeGame,
    autoPause: autoPause,
    isRunning: function () { return S.phase === "run" || S.phase === "count"; },
    getStats: function () { stats = loadStats(); return stats; },
    _debug: function () {
      return {
        phase: S.phase, open: S.open, z: S.playerZ, km: kmDone(), gap: S.gap, score: S.score,
        coins: S.coins, combo: S.combo, shield: S.shield, turbo: S.turboT, speed: S.speed,
        umbrella: S.umbrellaT, gliding: S.gliding, chaiDrinks: S.chaiDrinks, lowGfx: S.lowGfx,
        tutorialActive: !!(S.tutorial && S.tutorial.active), tutorialStep: S.tutorial ? S.tutorial.step : -1,
        laneIdx: S.laneIdx, x: S.x, y: S.y, onGround: S.onGround, sliding: S.sliding,
        station: S.nextStation, entities: S.entities.length, tod: S.tod, rain: S.rain,
        result: S.result, loaded: S.loaded
      };
    },
    _debugEnts: function () { return S.entities; },
    _debugJump: function (z, gap) {
      if (typeof z === "number" && isFinite(z)) { S.playerZ = clamp(z, 0, ROUTE_Z); S.prevZ = S.playerZ; S.entities = []; S.nextRowZ = S.playerZ + 40; S.nextSpecialZ = S.playerZ + 50; S.genZ = S.playerZ; }
      if (typeof gap === "number" && isFinite(gap)) S.gap = clamp(gap, 0, MAX_GAP);
      generateAhead();
    }
  };

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init);
  else init();
})();
