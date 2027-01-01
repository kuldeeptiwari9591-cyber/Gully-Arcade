/* Gully Arcade — Mumbai Local 3D: rooftop runner on the Western Line.
   Three parallel tracks, three routes, five runners, moving local trains and
   one very determined ticket checker. Built with Three.js (IIFE global). */
(function () {
  "use strict";
  const A = window.Arcade, C = window.LocalCore;
  if (!A || !C) return;
  const $ = A.$;
  const TAU = Math.PI * 2;
  const LANES = C.LANES;
  const MAX_GAP = C.MAX_GAP, START_GAP = C.START_GAP, CATCH_GAP = C.CATCH_GAP;
  const GRAVITY = C.GRAVITY, JUMP_V = C.JUMP_V, SLIDE_TIME = C.SLIDE_TIME;
  const GAP_HALF = C.GAP_HALF;
  const UMBRELLA_TIME = C.UMBRELLA_TIME, CHAI_TIME = C.CHAI_TIME, MAGNET_TIME = C.MAGNET_TIME;
  const STATS_KEY = C.KEYS.stats, TUT_KEY = C.KEYS.tutorial, DAILY_KEY = C.KEYS.daily;
  const QUALITY_KEY = C.KEYS.quality, SKIN_KEY = C.KEYS.skin, MODE_KEY = C.KEYS.mode;
  const TC_PER_M_VIS = 0.95;
  const PICKUPS = { coin: 1, chai: 1, vada: 1, umbrella: 1, magnet: 1 };

  function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }
  function lerp(a, b, t) { return a + (b - a) * t; }
  function smooth(t) { t = clamp(t, 0, 1); return t * t * (3 - 2 * t); }
  function pad(n, w) { return A.pad ? A.pad(n, w) : String(Math.floor(n)).padStart(w, "0"); }
  function storeGet(k, d) { try { return A.storeGet ? A.storeGet(k, d) : d; } catch (e) { return d; } }
  function storeSet(k, v) { try { if (A.storeSet) A.storeSet(k, v); } catch (e) { /* ignore */ } }

  /* ---------------- DOM ---------------- */
  const canvas = $("ml-canvas");
  const el = {
    screen: $("local"),
    loading: $("ml-loading"), loadBar: $("ml-load-bar"), loadText: $("ml-load-text"),
    hud: $("ml-hud"), overlay: $("ml-overlay"), menu: $("ml-menu"), body: $("ml-menu-body"),
    pause: $("ml-pause"), toast: $("ml-toast"), toastKick: $("ml-toast-kicker"),
    toastMain: $("ml-toast-main"), toastLocal: $("ml-toast-local"),
    pop: $("ml-pop"), combo: $("ml-combo"), comboNum: $("ml-combo-num"),
    nextStation: $("ml-next-station"), nextLocal: $("ml-next-local"), score: $("ml-score"),
    from: $("ml-from-station"), distLabel: $("ml-dist-label"), to: $("ml-to-station"),
    lineFill: $("ml-line-fill"), lineTrain: $("ml-line-train"), stops: $("ml-line-stops"),
    tcMeter: $("ml-tc-meter"), tcText: $("ml-tc-text"), tcFill: $("ml-tc-bar-fill"), tcWarn: $("ml-tc-warn"),
    powerShield: $("ml-power-shield"), powerUmbrella: $("ml-power-umbrella"), powerChai: $("ml-power-chai"), powerMagnet: $("ml-power-magnet"),
    powerChaiFill: $("ml-power-chai-fill"), powerUmbrellaFill: $("ml-power-umbrella-fill"), powerMagnetFill: $("ml-power-magnet-fill"),
    back: $("ml-back"), mute: $("ml-mute"), fullscreen: $("ml-fullscreen"), pauseBtn: $("ml-pause-btn"),
    resume: $("ml-resume"), restart: $("ml-restart"), quit: $("ml-quit"),
    tLeft: $("ml-t-left"), tRight: $("ml-t-right"), tUp: $("ml-t-up"), tDown: $("ml-t-down"),
    tutorial: $("ml-tutorial"), tutStep: $("ml-tut-step"), tutTitle: $("ml-tut-title"), tutText: $("ml-tut-text"),
    tutDots: $("ml-tut-dots"), tutSkip: $("ml-tut-skip")
  };

  /* ---------------- State ---------------- */
  const S = {
    open: false, ready: false, phase: "menu", loaded: false, loadP: 0, loadTimer: 0, raf: 0, lastTs: 0,
    runId: 0, modeId: "slow", modeObj: null, built: null, stats: C.defaultStats(), skinIdx: 0,
    lowGfx: false, menuNotice: "", initError: "", fontsRefreshed: false,
    playerZ: 9, prevZ: 9, laneIdx: 1, x: 0, xV: 0, y: 0, vy: 0, onGround: true,
    sliding: false, slideT: 0, slideQueued: false, jumpT: 0, jumpHeld: false, jumpBuf: 0, slideBuf: 0, coyote: 0,
    lean: 0, slideTilt: 0, runT: 0, stepT: 0, speed: 0, elapsed: 0,
    gap: START_GAP, turboT: 0, umbrellaT: 0, magnetT: 0, shield: false, gliding: false, chaiDrinks: 0, magnetUses: 0,
    combo: 0, comboT: 0, maxCombo: 0, coins: 0, score: 0, distPts: 0, bonusScore: 0,
    nextStation: 1, nextRowZ: 46, nextSpecialZ: 34,
    shake: 0, leanShake: 0, flash: 0, flashColor: "255,255,255", hitFlash: 0, invulnT: 0, stumbleT: 0,
    caughtT: 0, finishT: 0, countT: 0, countShown: 4, win: false, finished: false, pausedFrom: null, pauseReason: "",
    entities: [], result: null, coinSfxT: 0, hornT: 5.5, toastTimer: 0, popTimer: 0, rainLoud: false, passPopT: 0,
    tod: 1.25, rain: 0, w: { rain: 0, wet: 0, cloud: 0.24, wind: 0.2, boltT: 0, boltSeed: 1, nextBolt: 2.6, thunderT: 0, flash: 0, rainPop: false },
    cine: { intro: 0, caught: 0, finish: 0 },
    meme: { nearCd: 0, slapCd: 0, nearActive: false, caughtPlayed: false },
    tutorial: { active: false, step: 0, doneMask: 0, pending: false },
    cam: { bob: 0, roll: 0, x: 0, y: 4.35, z: -9.25, fov: 62 },
    hud: {}, stopDots: [], checker: { x: -1.2, z: -4, reach: 0, phase: 1.7 },
    menuT: 0, resultsT: 0, menuIdleT: 0, idleMemePlayed: false
  };

  let THREE = null, renderer = null, scene = null, camera = null, art = null;
  let playerRig = null, checkerRig = null, initialized = false;
  let CW = 1280, CH = 720, DPR = 1;

  /* ---------------- Audio ---------------- */
  function audio() { return window.ArcadeAudio || null; }
  function sfx(name, opts) { if (window.ArcadeAudio) window.ArcadeAudio.sfx(name, opts); }
  function meme() { return window.MemeAudioManager || null; }
  function memePlay(action, opts) { const m = meme(); return m && m.play ? m.play(action, opts) : false; }
  function memeStop() { const m = meme(); if (m && m.stop) m.stop(); }
  function sfxCheck() {
    const names = { coin: 1, hover: 1, jump: 1, land: 1, slide: 1, crash: 1, caught: 1, shield: 1, umbrella: 1, go: 1, count: 1, click: 1, back: 1, power: 1, boost: 1, station: 1, announce: 1, whistle: 1, step: 1, win: 1, lose: 1, thunder: 1, hornLocal: 1, hornLong: 1 };
    return names;
  }
  const SFX_NAMES = sfxCheck();

  /* ---------------- Storage helpers ---------------- */
  function loadStats() { S.stats = C.mergeStats(storeGet(STATS_KEY, null)); return S.stats; }
  function saveStats() { storeSet(STATS_KEY, S.stats); }
  function loadDaily() { return C.normalizeDaily(storeGet(DAILY_KEY, null), new Date()); }
  function saveDaily(d) { storeSet(DAILY_KEY, d); }
  function resolveLowGfx() {
    const q = storeGet(QUALITY_KEY, "");
    if (q === "low") return true;
    if (q === "high") return false;
    try {
      const mem = navigator.deviceMemory || 4, cores = navigator.hardwareConcurrency || 4;
      return mem <= 2 || cores <= 2;
    } catch (e) { return false; }
  }
  function applyLowGfxClass() {
    if (el.screen) el.screen.classList.toggle("low-fx", !!S.lowGfx);
  }
  function safeSkinIdx() {
    const i = clamp(storeGet(SKIN_KEY, 0) | 0, 0, C.CHARACTERS.length - 1);
    return C.isUnlocked(i, S.stats) ? i : 0;
  }
  function waShareUrl(text) {
    let href = "";
    try { if (window.location && window.location.href) href = String(window.location.href).split("#")[0]; } catch (e) { /* ignore */ }
    return "https://wa.me/?text=" + encodeURIComponent(text + (href ? " " + href : ""));
  }

  /* ============================================================
     THREE.JS BOOT + CHARACTER RIGS
     ============================================================ */
  function rebuildRunnerRig() {
    if (!art || !scene) return;
    if (playerRig && playerRig.group) scene.remove(playerRig.group);
    playerRig = art.buildCharacter(C.CHARACTERS[S.skinIdx]);
    scene.add(playerRig.group);
    if (playerRig.group) playerRig.group.visible = true;
  }
  function initThree() {
    if (initialized) return true;
    if (!window.THREE || !window.LocalArt) { S.initError = "3D files could not be loaded. Check vendor/three.iife.min.js and js/local3d-art.js."; return false; }
    THREE = window.THREE;
    const attempts = [];
    if (!S.lowGfx) attempts.push({ antialias: true, powerPreference: "high-performance", alpha: false });
    attempts.push({ antialias: false, powerPreference: "high-performance", alpha: false });
    attempts.push({ antialias: false, alpha: false });
    attempts.push({});
    let lastErr = null;
    for (let i = 0; i < attempts.length && !renderer; i++) {
      try {
        renderer = new THREE.WebGLRenderer(Object.assign({ canvas: canvas }, attempts[i]));
      } catch (err) { lastErr = err; renderer = null; }
    }
    if (!renderer) {
      S.initError = "WebGL 3D is not available in this browser. Try enabling hardware acceleration or another browser.";
      return false;
    }
    try {
      renderer.setPixelRatio(Math.min(S.lowGfx ? 1 : 2, window.devicePixelRatio || 1));
      renderer.outputColorSpace = THREE.SRGBColorSpace;
      renderer.toneMapping = THREE.ACESFilmicToneMapping;
      renderer.toneMappingExposure = 1.05;
      renderer.shadowMap.enabled = !S.lowGfx;
      renderer.shadowMap.type = THREE.PCFShadowMap;
      scene = new THREE.Scene();
      camera = new THREE.PerspectiveCamera(62, 16 / 9, 0.1, 760);
      scene.add(camera);
      art = window.LocalArt.create({ THREE: THREE, Core: C, scene: scene, renderer: renderer, lowGfx: S.lowGfx, maxAniso: renderer.capabilities.getMaxAnisotropy() });
      rebuildRunnerRig();
      checkerRig = art.buildChecker({ scale: 1.08 });
      scene.add(checkerRig.group);
      S.ready = true;
      initialized = true;
      resize();
      if (S.built) { art.setMode(S.built); }
      return true;
    } catch (err) {
      S.initError = "The 3D scene failed to start: " + (err && err.message ? err.message : "unknown error");
      initialized = false; S.ready = false;
      return false;
    }
  }

  function resize() {
    if (!initialized || !renderer) return;
    const rect = el.screen ? el.screen.getBoundingClientRect() : null;
    let w = rect && rect.width ? rect.width : window.innerWidth;
    let h = rect && rect.height ? rect.height : window.innerHeight;
    if (w < 100) w = window.innerWidth;
    if (h < 100) h = window.innerHeight;
    DPR = Math.min(S.lowGfx ? 1 : 2, window.devicePixelRatio || 1);
    CW = Math.max(280, Math.round(w)); CH = Math.max(280, Math.round(h));
    renderer.setPixelRatio(DPR);
    renderer.setSize(CW, CH, false);
    camera.aspect = CW / CH;
    camera.updateProjectionMatrix();
    if (art && art.setViewport) art.setViewport(CW, CH, DPR);
  }

  /* ============================================================
     HUD HELPERS
     ============================================================ */
  function progress() { return S.built ? clamp(S.playerZ / S.built.routeZ, 0, 1) : 0; }
  function kmDone() { return S.built ? clamp(S.playerZ / S.built.unitsPerKm, 0, S.built.totalKm) : 0; }
  function resetHudCache() {
    S.hud = { score: -1, station: -1, km: -1, tcTxt: "", tcCls: "", tcW: -1, shield: null, turbo: null, umbrella: null, chaiTxt: "", magnet: null, magnetTxt: "", umbrellaTxt: "", combo: -1, prog: -1, fx: "", stopsKey: "" };
    if (el.combo) el.combo.hidden = true;
    if (el.powerShield) el.powerShield.hidden = true;
    if (el.powerUmbrella) el.powerUmbrella.hidden = true;
    if (el.powerChai) el.powerChai.hidden = true;
    if (el.powerMagnet) el.powerMagnet.hidden = true;
  }
  function buildStops() {
    if (!el.stops || !S.built) return;
    let html = "";
    const stops = S.built.stops;
    for (let i = 0; i < stops.length; i++) {
      const p = S.built.routeZ > 0 ? stops[i].z / S.built.routeZ : 0;
      html += '<i class="ml-stop-dot" data-stop="' + i + '" style="left:' + (p * 100).toFixed(2) + '%"></i>';
    }
    el.stops.innerHTML = html;
    S.stopDots = Array.prototype.slice.call(el.stops.querySelectorAll(".ml-stop-dot"));
    if (S.hud) S.hud.stopsKey = S.modeId + ":" + stops.length;
  }
  function updateHud(force) {
    if (!S.built) return;
    const H = S.hud || (S.hud = {});
    const built = S.built, mode = built.mode;
    const p = progress(), km = kmDone();
    const stops = built.stops;
    const si = clamp(S.nextStation, 0, stops.length - 1);
    const st = stops[si] || stops[0];
    if (force) {
      if (el.from) el.from.textContent = built.from ? built.from.en : mode.from;
      if (el.to) el.to.textContent = built.to ? built.to.en : mode.to;
      if (el.stops) buildStops();
    }
    if (st && (force || H.station !== si)) {
      H.station = si;
      if (el.nextStation) el.nextStation.textContent = st.en;
      if (el.nextLocal) el.nextLocal.textContent = st.mr + " · " + st.hi;
    }
    const sc = Math.floor(S.score);
    if (el.score && (force || H.score !== sc)) { H.score = sc; el.score.textContent = pad(sc, 6); }
    if (force || Math.abs(H.km - km) > 0.02) {
      H.km = km;
      if (el.distLabel) el.distLabel.textContent = km.toFixed(1) + " / " + built.totalKm.toFixed(1) + " km";
      const pw = (p * 100).toFixed(2) + "%";
      if (el.lineFill) el.lineFill.style.width = pw;
      if (el.lineTrain) el.lineTrain.style.left = pw;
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
    const showDanger = S.phase !== "menu" && S.phase !== "results";
    const cls = showDanger && S.gap < 1.55 ? "danger" : (S.gap > 3.15 ? "safe" : "");
    let txt;
    if (S.gap < 1.55) txt = S.gap.toFixed(1) + " m — RIGHT THERE!";
    else if (S.gap < 2.6) txt = S.gap.toFixed(1) + " m — closing in";
    else txt = S.gap.toFixed(1) + " m behind";
    if (force || H.tcTxt !== txt) { H.tcTxt = txt; if (el.tcText) el.tcText.textContent = txt; }
    if (force || H.tcCls !== cls) {
      H.tcCls = cls;
      if (el.tcMeter) { el.tcMeter.classList.toggle("danger", cls === "danger"); el.tcMeter.classList.toggle("safe", cls === "safe"); }
    }
    if (el.tcFill && (force || Math.abs(H.tcW - gw) > 0.6)) { H.tcW = gw; el.tcFill.style.width = gw.toFixed(1) + "%"; }
    // power chips + own timer bars
    if (el.powerShield && (force || H.shield !== S.shield)) { H.shield = S.shield; el.powerShield.hidden = !S.shield; }
    const umbOn = S.umbrellaT > 0;
    if (el.powerUmbrella && (force || H.umbrella !== umbOn)) { H.umbrella = umbOn; el.powerUmbrella.hidden = !umbOn; }
    if (umbOn) {
      const txt2 = (S.gliding ? "Gliding! " : "Umbrella glide ") + Math.ceil(S.umbrellaT) + "s";
      if (H.umbrellaTxt !== txt2) { H.umbrellaTxt = txt2; const b = el.powerUmbrella.querySelector("b"); if (b) b.textContent = txt2; }
      if (el.powerUmbrellaFill) el.powerUmbrellaFill.style.width = clamp(S.umbrellaT / UMBRELLA_TIME * 100, 0, 100).toFixed(1) + "%";
    }
    const chaiOn = S.turboT > 0;
    if (el.powerChai && (force || H.turbo !== chaiOn)) { H.turbo = chaiOn; el.powerChai.hidden = !chaiOn; }
    if (chaiOn) {
      const txt3 = "Chai turbo " + S.turboT.toFixed(1) + "s";
      if (H.chaiTxt !== txt3) { H.chaiTxt = txt3; const b = el.powerChai.querySelector("b"); if (b) b.textContent = txt3; }
      if (el.powerChaiFill) el.powerChaiFill.style.width = clamp(S.turboT / CHAI_TIME * 100, 0, 100).toFixed(1) + "%";
    }
    const magOn = S.magnetT > 0;
    if (el.powerMagnet && (force || H.magnet !== magOn)) { H.magnet = magOn; el.powerMagnet.hidden = !magOn; }
    if (magOn) {
      const txt4 = "Ticket magnet " + S.magnetT.toFixed(1) + "s";
      if (H.magnetTxt !== txt4) { H.magnetTxt = txt4; const b = el.powerMagnet.querySelector("b"); if (b) b.textContent = txt4; }
      if (el.powerMagnetFill) el.powerMagnetFill.style.width = clamp(S.magnetT / MAGNET_TIME * 100, 0, 100).toFixed(1) + "%";
    }
    // screen-wide overlays (turbo speed lines, umbrella rain canopy tint, shield rim, magnet pull tint)
    const fxKey = (chaiOn ? "t" : "") + (umbOn ? "u" : "") + (S.shield ? "s" : "") + (magOn ? "m" : "");
    if (el.screen && (force || H.fx !== fxKey)) {
      H.fx = fxKey;
      el.screen.classList.toggle("turbo", chaiOn);
      el.screen.classList.toggle("fx-turbo", chaiOn);
      el.screen.classList.toggle("fx-umbrella", umbOn);
      el.screen.classList.toggle("fx-shield", !!S.shield);
      el.screen.classList.toggle("fx-magnet", magOn);
    }
    setCombo(S.combo);
  }
  function showToast(kicker, main, local, hold) {
    if (!el.toast) return;
    if (el.toastKick) el.toastKick.textContent = kicker || "";
    if (el.toastMain) el.toastMain.textContent = main || "";
    if (el.toastLocal) el.toastLocal.textContent = local || "";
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
    S.popTimer = setTimeout(function () { if (el.pop) el.pop.classList.remove("show"); }, 950);
  }
  function setCombo(n) {
    if (!el.combo || !el.comboNum) return;
    if (n >= 2) {
      if (el.combo.hidden) el.combo.hidden = false;
      if (S.hud.combo !== n) { S.hud.combo = n; el.comboNum.textContent = "x" + n; }
    } else if (!el.combo.hidden) {
      el.combo.hidden = true; S.hud.combo = -1;
    }
  }
  function showOverlay() { if (el.overlay) el.overlay.hidden = false; }
  function hideOverlay() { if (el.overlay) el.overlay.hidden = true; }
  function hideTutorialUi() {
    if (!el.tutorial) return;
    el.tutorial.classList.remove("show");
    el.tutorial.hidden = true;
  }

  /* ============================================================
     ENTITY POOL + PROCEDURAL GENERATION
     ============================================================ */
  function removeEntGroup(e) { if (e.group && scene) scene.remove(e.group); e.group = null; }
  function clearEntities() {
    for (let i = 0; i < S.entities.length; i++) removeEntGroup(S.entities[i]);
    S.entities = [];
  }
  function addEnt(e) {
    e.hit = false; e.dead = false; e.clear = false;
    if (e.y === undefined) e.y = 0.92;
    if (e.spin === undefined) e.spin = 0;
    if (art && scene) {
      e.group = art.buildEntity(e);
      if (e.group) { e.group.position.set(e.x || 0, 0, e.z || 0); scene.add(e.group); }
    }
    S.entities.push(e);
    return e;
  }
  function nearAnyGap(z, margin) { return C.nearAnyGap(z, margin); }
  function laneNearGap(lane, z, margin) { return C.nearestGap(lane, z).dist < margin; }
  function stationNear(z, margin) {
    if (!S.built) return false;
    const arr = S.built.stations;
    for (let i = 0; i < arr.length; i++) if (Math.abs(arr[i].z - z) < margin) return true;
    return false;
  }
  function spawnCoinLine(z0, lane, count, step) {
    step = step || 2.35;
    for (let i = 0; i < count; i++) addEnt({ type: "coin", x: LANES[lane], z: z0 + i * step, spin: i * 0.7 });
  }
  function emulateLanePick(h) { return h < 0.36 ? 0 : h < 0.68 ? 1 : 2; }
  function placeSpecial(kind, z) {
    let tries = 0, lane = 1;
    while (tries < 18) {
      const h = C.hash2(Math.floor(z * 7) + 3, 91);
      lane = emulateLanePick(h);
      const clash = laneNearGap(lane, z, 3.6) || stationNear(z, 5) ||
        S.entities.some(function (e) { return e.type !== "coin" && e.type !== "ac" && e.type !== "crate" && Math.abs(e.z - z) < 4.6; });
      if (!clash) break;
      z += 2.4; tries++;
    }
    addEnt({ type: kind, x: LANES[lane], z: z, spin: 0 });
    return z;
  }
  function placeRow(z, p) {
    const idx = Math.floor(z / 3) + 11;
    const r = C.hash2(idx, 17), r2 = C.hash2(idx, 53), r3 = C.hash2(idx, 87);
    // full-width gantry (slide under) — never too early
    if (p > 0.035 && r < 0.155) {
      addEnt({ type: "gantry", z: z, x: 0 });
      return;
    }
    // coin breather
    if (r > 0.7) {
      let lane = emulateLanePick(r2);
      if (laneNearGap(lane, z, 5.2)) lane = (lane + 1) % 3;
      if (laneNearGap(lane, z, 5.2)) return;
      const n = 4 + Math.floor(r3 * 2.5);
      spawnCoinLine(z - 2.35 * (n - 1) * 0.5, lane, n, 2.35);
      return;
    }
    // AC units / crates: one lane early, two lanes later (one lane is always free)
    const lanes = [0, 1, 2];
    for (let i = 2; i > 0; i--) {
      const j = Math.floor(C.hash2(idx + i * 9, 29) * (i + 1));
      const t = lanes[i]; lanes[i] = lanes[j]; lanes[j] = t;
    }
    const blocked = p > 0.2 ? (r3 < 0.12 + p * 0.48 ? 2 : 1) : 1;
    for (let i = 0; i < blocked; i++) {
      const lane = lanes[i];
      const zz = z + i * 0.9;
      if (laneNearGap(lane, zz, 3.0)) continue;
      const isAc = C.hash2(idx + i * 5, 71) > 0.36;
      addEnt({ type: isAc ? "ac" : "crate", lane: lane, x: LANES[lane], z: zz });
    }
  }
  function generateAhead() {
    if (!S.built) return;
    const horizonZ = S.playerZ + 152;
    let guard = 0;
    while (S.nextSpecialZ < horizonZ && guard++ < 40) {
      const z0 = S.nextSpecialZ;
      const p = clamp(z0 / S.built.routeZ, 0, 1);
      const roll = C.hash2(Math.floor(z0), 5);
      let kind;
      if (S.specialCount === 0) kind = "magnet";
      else if (roll < (p > 0.2 ? 0.36 : 0.5)) kind = "chai";
      else if (roll < 0.58) kind = "vada";
      else if (roll < 0.84) kind = "umbrella";
      else kind = "magnet";
      S.specialCount++;
      const placed = placeSpecial(kind, z0);
      S.nextSpecialZ = placed + 64 + C.hash2(Math.floor(placed), 13) * 28;
    }
    guard = 0;
    while (S.nextRowZ < horizonZ && guard++ < 60) {
      let z = S.nextRowZ;
      let tries = 0;
      while ((nearAnyGap(z, 4.8) || stationNear(z, 23) ||
        S.entities.some(function (e) { return (e.type === "chai" || e.type === "vada" || e.type === "umbrella" || e.type === "magnet" || e.type === "gantry") && Math.abs(e.z - z) < 4.4; })) && tries < 34) {
        z += 2.2; tries++;
      }
      const p = clamp(z / S.built.routeZ, 0, 1);
      if (!nearAnyGap(z, 4.8) && !stationNear(z, 23)) placeRow(z, p);
      const spacing = lerp(23, 18.5, p) + C.hash2(Math.floor(z * 3), 41) * 4.5;
      S.nextRowZ = z + spacing;
    }
  }

  /* ============================================================
     RUN LIFECYCLE
     ============================================================ */
  function clearTransient() {
    art && art.clearParticles && art.clearParticles();
    hideToast();
    if (el.pop) el.pop.classList.remove("show");
    clearTimeout(S.popTimer);
  }
  function setHudVisible(v) { if (el.hud) el.hud.hidden = !v; }
  function setMenuMode(on) {
    if (el.screen) el.screen.classList.toggle("in-menu", !!on);
    setHudVisible(!on);
  }
  function resetRun() {
    S.runId++;
    clearEntities();
    S.playerZ = 6; S.prevZ = 6; S.laneIdx = 1; S.x = 0; S.xV = 0; S.y = 0; S.vy = 0; S.onGround = true;
    S.lean = 0; S.slideTilt = 0; S.jumpT = 0; S.jumpHeld = false; S.jumpBuf = 0; S.slideBuf = 0; S.coyote = 0;
    S.sliding = false; S.slideT = 0; S.slideQueued = false; S.runT = 0; S.stepT = 0; S.speed = 0;
    S.turboT = 0; S.umbrellaT = 0; S.magnetT = 0; S.shield = false; S.gap = START_GAP; S.combo = 0; S.comboT = 0; S.maxCombo = 0;
    S.coins = 0; S.score = 0; S.distPts = 0; S.bonusScore = 0; S.nextStation = 1; S.nextPass = 0; S.elapsed = 0;
    S.shake = 0; S.leanShake = 0; S.flash = 0; S.flashColor = "255,255,255"; S.hitFlash = 0; S.invulnT = 0; S.stumbleT = 0;
    S.caughtT = 0; S.finishT = 0; S.finished = false; S.win = false; S.pausedFrom = null;
    S.nextRowZ = 46; S.nextSpecialZ = 58; S.specialCount = 0;
    S.rain = 0; S.rainLoud = false; S.rainTick = 0;
    const mode = S.built.mode;
    S.tod = mode.skyStart;
    S.w = { rain: 0, wet: 0, cloud: 0.24, wind: 0.15, boltT: 0, boltSeed: 1, nextBolt: 2.6, thunderT: 0, flash: 0, rainPop: false };
    S.cine = { intro: 1, caught: 0, finish: 0 };
    S.meme = { nearCd: 0, slapCd: 0, nearActive: false, caughtPlayed: false };
    S.cam.bob = 0; S.cam.roll = 0;
    S.result = null; S.coinSfxT = 0;
    S.chaiDrinks = 0; S.magnetUses = 0; S.hornT = 5.5; S.passPopT = 0;
    S.tutorial = { active: false, step: 0, doneMask: 0, pending: storeGet(TUT_KEY, "") !== "done" };
    hideTutorialUi();
    resetHudCache();
    memeStop();
    if (meme() && meme().resetCooldowns) meme().resetCooldowns();
    // friendly opening: tickets down the centre lane, chai on lane 2, magnet soon after
    spawnCoinLine(29.6, 1, 5, 2.35);
    addEnt({ type: "chai", x: LANES[2], z: 39, spin: 0 });
    if (art) { art.resetLaneTrains(); art.updateLaneTrains(S.playerZ); }
    generateAhead();
    updateHud(true);
  }
  function setupMenuScene() {
    S.phase = "menu"; S.finished = false; S.result = null; S.pausedFrom = null;
    clearEntities();
    S.playerZ = 12; S.prevZ = 12; S.laneIdx = 1; S.x = 0; S.xV = 0; S.y = 0; S.vy = 0; S.onGround = true;
    S.sliding = false; S.slideT = 0; S.slideQueued = false; S.speed = 0; S.runT = 0;
    S.gap = START_GAP; S.turboT = 0; S.umbrellaT = 0; S.magnetT = 0; S.shield = false; S.gliding = false; S.coins = 0; S.score = 0;
    S.combo = 0; S.comboT = 0; S.maxCombo = 0; S.chaiDrinks = 0; S.magnetUses = 0; S.elapsed = 0;
    S.bonusScore = 0; S.distPts = 0; S.nextStation = 1; S.nextPass = 0; S.hornT = 5.5; S.passPopT = 0;
    S.tutorial = { active: false, step: 0, doneMask: 0, pending: false };
    hideTutorialUi();
    S.tod = S.built ? S.built.mode.skyStart + 0.12 : 1.3;
    S.rain = 0; S.rainLoud = false; S.rainTick = 0; S.shake = 0; S.flash = 0; S.hitFlash = 0; S.invulnT = 0; S.stumbleT = 0;
    S.w = { rain: 0, wet: 0, cloud: 0.24, wind: 0.2, boltT: 0, boltSeed: 1, nextBolt: 2.6, thunderT: 0, flash: 0, rainPop: false };
    S.cine = { intro: 0, caught: 0, finish: 0 };
    S.meme = { nearCd: 0, slapCd: 0, nearActive: false, caughtPlayed: false };
    memeStop();
    // A little showcase of pickups floating between the platform and the runner
    spawnCoinLine(4.4, 0, 3, 2.35);
    addEnt({ type: "chai", x: LANES[2], z: 8.4, spin: 0 });
    addEnt({ type: "umbrella", x: LANES[1], z: 8.6, spin: 0 });
    if (art) { art.resetLaneTrains(); art.updateLaneTrains(S.playerZ); }
    resetHudCache();
    updateHud(true);
  }
  function startLoading() {
    S.loaded = false; S.loadP = 0;
    if (!el.loading) { S.loaded = true; return; }
    el.loading.classList.remove("done");
    if (el.loadBar) el.loadBar.style.width = "0%";
    if (el.loadText) el.loadText.textContent = "Borivali platform 4 · coach is arriving";
    const mode = S.built ? S.built.mode : C.MODES[0];
    const lines = [
      [0.3, mode.from + " platform · coach is arriving"],
      [0.56, "Checking the roof, greasing the chappals…"],
      [0.83, "Ticket checker spotted near the vestibule…"],
      [1.0, "All clear. Board the local!"]
    ];
    let t = 0;
    clearInterval(S.loadTimer);
    S.loadTimer = setInterval(function () {
      t += 1;
      S.loadP = Math.min(1, S.loadP + 0.11 + Math.random() * 0.09);
      if (el.loadBar) el.loadBar.style.width = (S.loadP * 100).toFixed(0) + "%";
      for (let i = 0; i < lines.length; i++) if (S.loadP <= lines[i][0] + 0.02) { if (el.loadText) el.loadText.textContent = lines[i][1]; break; }
      if (S.loadP >= 1) {
        clearInterval(S.loadTimer); S.loadTimer = 0;
        setTimeout(function () {
          if (!S.open) return;
          S.loaded = true;
          if (el.loading) el.loading.classList.add("done");
        }, 230);
      }
    }, 95);
  }

  /* ============================================================
     FX + COLLISIONS + EVENTS
     ============================================================ */
  function spawnDust(power) { if (art) art.dust(S.x, S.y + 0.05, S.playerZ - 0.2, power || 1); }
  function spawnBurst(x, y, z, colors, n, speed) { if (art) art.burst(x, y, z, colors, n, speed); }
  function addCombo(n) {
    S.combo = Math.min(9, S.combo + n);
    S.comboT = 2.4;
    if (S.combo > S.maxCombo) S.maxCombo = S.combo;
    setCombo(S.combo);
  }
  function collectCoin(e) {
    e.hit = true; e.dead = true;
    addCombo(1);
    const mult = Math.min(5, 1 + Math.floor((S.combo - 1) / 2));
    const pts = 50 * mult;
    S.bonusScore += pts;
    S.coins++;
    if (S.coins > 0 && S.coins % 50 === 0) memePlay("coin_milestone");
    S.gap = Math.min(MAX_GAP, S.gap + 0.014);
    if (S.coinSfxT <= 0) { sfx("coin", { pitch: Math.min(1.7, 0.9 + S.combo * 0.08) }); S.coinSfxT = 0.045; }
    if (art) art.burst(e.x, 0.95, e.z, ["#ffd76b", "#fff6cf", "#f4c321"], 5, 2.6, 3.5);
    addFloat("+" + pts, "#f4c321", 0, 0.3, 1);
  }
  function collectSpecial(e) {
    e.hit = true; e.dead = true;
    if (e.type === "chai") {
      S.turboT = CHAI_TIME; S.gap = Math.min(MAX_GAP, S.gap + 1.5); S.bonusScore += 150;
      S.chaiDrinks++;
      sfx("boost"); sfx("power");
      memePlay("speed_boost");
      pop("CHAI TURBO! 🫖", "good"); addFloat("TURBO!", "#ffd36b", 0, 0.4, 1.15);
      spawnBurst(S.x, 1.0, S.playerZ, ["#ffd76b", "#f4c321", "#ffffff"], 16, 4.2);
      S.flash = 0.22; S.flashColor = "255,211,107"; A.vibrate(25);
    } else if (e.type === "umbrella") {
      S.umbrellaT = UMBRELLA_TIME; S.gap = Math.min(MAX_GAP, S.gap + 0.35); S.bonusScore += 130;
      sfx("umbrella"); pop("UMBRELLA GLIDE! ☔", "good"); addFloat("HOLD JUMP TO GLIDE", "#9ed7ff", 0, 0.4, 1);
      spawnBurst(S.x, 1.0, S.playerZ, ["#9ed7ff", "#ffffff", "#f4c321"], 14, 3.8);
      S.flash = 0.16; S.flashColor = "158,215,255"; A.vibrate(20);
    } else if (e.type === "magnet") {
      S.magnetT = MAGNET_TIME; S.magnetUses++; S.gap = Math.min(MAX_GAP, S.gap + 0.25); S.bonusScore += 140;
      sfx("power"); sfx("coin", { pitch: 1.5 });
      memePlay("coin_magnet");
      pop("TICKET MAGNET! 🧲", "good"); addFloat("ALL TICKETS PULL IN!", "#ff9ab0", 0, 0.4, 1);
      spawnBurst(S.x, 1.0, S.playerZ, ["#ff6b8b", "#ffd0dc", "#ffffff"], 16, 4.2);
      S.flash = 0.18; S.flashColor = "255,107,139"; A.vibrate(25);
    } else {
      S.shield = true; S.gap = Math.min(MAX_GAP, S.gap + 0.25); S.bonusScore += 120;
      sfx("shield"); pop("VADA PAV SHIELD! 🥪", "good"); addFloat("SHIELD!", "#ffd36b", 0, 0.4, 1.1);
      spawnBurst(S.x, 1.0, S.playerZ, ["#f4c321", "#fff3c4", "#e8932e"], 14, 3.6);
      S.flash = 0.18; S.flashColor = "255,211,107";
    }
    A.vibrate(20);
    updateHud(true);
  }
  function absorbWithShield(label) {
    S.shield = false; S.invulnT = 0.95; S.shake = Math.max(S.shake, 7);
    S.flash = 0.26; S.flashColor = "255,211,107";
    sfx("shield"); pop(label, "good");
    spawnBurst(S.x, 1.0, S.playerZ, ["#f4c321", "#fff3c4", "#ffffff"], 14, 4.2);
    A.vibrate(35);
    updateHud(true);
  }
  function tookHit(popText, heavySound) {
    if (S.invulnT > 0) return;
    if (S.shield) { absorbWithShield("VADA PAV SAVED YOU! 🥪"); return; }
    S.gap -= 0.92; S.invulnT = 1.05; S.stumbleT = 0.55;
    S.shake = 11; S.flash = 0.36; S.flashColor = "255,75,62"; S.hitFlash = 0.55;
    S.combo = 0; S.comboT = 0; setCombo(0);
    sfx(heavySound || "crash"); A.vibrate(75);
    pop(popText, "bad");
    spawnBurst(S.x, 1.0, S.playerZ, ["#ff6a5e", "#ffd36b", "#ffffff"], 16, 4.6);
    addFloat("-0.9m", "#ff6a5e", 0, 0.5, 1);
    updateHud(false);
    if (S.gap <= CATCH_GAP) caught("obstacle");
    else memePlay("near_miss");
  }
  function collideEntity(e, prevZ) {
    if (e.hit || e.dead || S.phase !== "run") return;
    const dx = Math.abs(S.x - e.x);
    if (e.type === "coin") {
      if (dx < 0.68 && S.y < 1.25) collectCoin(e); else e.hit = true;
    } else if (e.type === "chai" || e.type === "vada" || e.type === "umbrella" || e.type === "magnet") {
      if (dx < 0.78 && S.y < 1.35) collectSpecial(e); else e.hit = true;
    } else if (e.type === "gantry") {
      if (S.sliding) {
        if (S.combo < 1) addCombo(1);
        S.bonusScore += 20;
        memePlay("slide");
        if (S.coinSfxT <= 0) { sfx("hover", { pitch: 1.25 }); S.coinSfxT = 0.06; }
      } else {
        tookHit("GANTRY! SLIDE NEXT TIME!");
      }
    } else if (e.type === "ac" || e.type === "crate") {
      if (dx < 0.76) {
        const need = e.type === "crate" ? 1.08 : 0.86;
        if (S.y >= need) {
          if (!e.clear) {
            e.clear = true;
            addCombo(1);
            const mult = Math.min(5, 1 + Math.floor((S.combo - 1) / 2));
            S.bonusScore += 35 * mult;
            memePlay("near_miss");
            addFloat("CLOSE CALL! +" + (35 * mult), "#86f2c4", 0, 0.2, 0.95);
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
      S.onGround = false; S.vy = 6.2; S.y = 0.06;
      absorbWithShield("VADA PAV PULLED YOU UP! 🥪");
      return;
    }
    S.onGround = false; S.vy = 5.4; S.y = 0.06;
    S.gap -= 0.95; S.invulnT = 1.1; S.stumbleT = 0.65;
    S.shake = 12; S.flash = 0.38; S.flashColor = "255,75,62"; S.hitFlash = 0.55;
    S.combo = 0; S.comboT = 0; setCombo(0);
    sfx("crash"); A.vibrate(80);
    pop("COACH GAP! ALMOST FELL!", "bad");
    spawnBurst(S.x, 0.2, S.playerZ, ["#ff6a5e", "#ffd36b", "#d6e0f4"], 16, 4.0);
    addFloat("-0.9m", "#ff6a5e", 0, 0.5, 1);
    updateHud(false);
    if (S.gap <= CATCH_GAP) caught("obstacle");
    else memePlay("near_miss");
  }
  function arriveStation(i) {
    const stops = S.built.stops;
    const st = stops[i]; if (!st) return;
    const isLast = i === stops.length - 1;
    S.nextStation = i + 1;
    const restore = st.major ? 0.35 : 0.15;
    S.gap = Math.min(MAX_GAP, S.gap + restore);
    sfx("announce");
    if (st.id === "DDR" || st.en === "Dadar") memePlay("station_dadar");
    if (!isLast) {
      const bonus = st.major ? 440 : 220;
      S.bonusScore += bonus;
      addCombo(1);
      sfx("station");
      if (st.major) setTimeout(function () { if (S.open && S.phase === "run") sfx("whistle"); }, 260);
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
  function checkPassStations() {
    const arr = S.built.passStations;
    let guard = 0;
    while (S.nextPass < arr.length && S.playerZ >= arr[S.nextPass].z && guard++ < 8) {
      const st = arr[S.nextPass++];
      if (S.phase !== "run") return;
      if (st.id === "DDR" || st.en === "Dadar") memePlay("station_dadar");
      showToast("PASSING THROUGH", st.en, st.mr + " · " + st.hi, 1.15);
      sfx("announce", { vol: 0.35 });
    }
  }
  function caught(cause) {
    if (S.phase !== "run") return;
    S.phase = "caught"; S.caughtT = 0.95; S.gap = 0;
    S.combo = 0; setCombo(0); S.shake = 12;
    S.cine.caught = 0;
    pop("PAKDI GAYE! 👮", "bad");
    sfx("caught"); A.vibrate(100);
    S.meme.caughtPlayed = memePlay(cause === "obstacle" ? "gameover_obstacle" : "gameover_caught");
    if (S.rainLoud && window.ArcadeAudio) { window.ArcadeAudio.setRain(false); S.rainLoud = false; }
    if (window.ArcadeAudio) { window.ArcadeAudio.setEngine(false); window.ArcadeAudio.stopMusic(); }
    updateHud(true);
  }
  function startFinish() {
    if (S.phase !== "run") return;
    S.phase = "finish"; S.finishT = 0.95; S.win = true; S.cine.finish = 0;
    sfx("win"); A.vibrate(40);
    if (art) art.confetti(S.x, S.playerZ + 4, S.lowGfx ? 30 : 80);
    if (S.rainLoud && window.ArcadeAudio) { window.ArcadeAudio.setRain(false); S.rainLoud = false; }
    if (window.ArcadeAudio) { window.ArcadeAudio.setEngine(false); window.ArcadeAudio.stopMusic(); }
  }
  function finalizeRun(win) {
    if (S.phase === "results") return;
    S.phase = "results"; S.finished = true;
    clearTransient();
    const built = S.built, mode = built.mode, stops = built.stops;
    const total = Math.floor(S.score);
    const stopIdx = win ? stops.length - 1 : clamp(S.nextStation, 0, stops.length - 1);
    const stopName = stops[stopIdx] ? stops[stopIdx].en : mode.to;
    const prevStats = C.mergeStats(S.stats);
    const r = {
      win: win, completed: win, km: win ? built.totalKm : kmDone(), coins: S.coins,
      maxCombo: Math.max(1, S.maxCombo), score: total, time: S.elapsed,
      modeId: mode.id, modeName: mode.shortName, badge: mode.badge, fromName: built.from ? built.from.en : mode.from, toName: built.to ? built.to.en : mode.to,
      stopIdx: stopIdx, stopName: stopName, totalKm: built.totalKm, newBest: false, newDaily: [], unlocked: []
    };
    const stats = loadStats();
    stats.runs += 1;
    stats.coins += r.coins;
    if (r.km > stats.bestKm) stats.bestKm = Math.round(r.km * 100) / 100;
    if (r.maxCombo > stats.bestCombo) stats.bestCombo = r.maxCombo;
    if (win) stats.completed += 1; else stats.catches += 1;
    if (r.score > stats.bestScore) { r.newBest = true; stats.bestScore = r.score; }
    if (!stats.modes[mode.id]) stats.modes[mode.id] = { runs: 0, bestScore: 0, bestKm: 0, completed: 0 };
    const ms = stats.modes[mode.id];
    ms.runs += 1;
    if (r.score > ms.bestScore) ms.bestScore = r.score;
    if (r.km > ms.bestKm) ms.bestKm = Math.round(r.km * 100) / 100;
    if (win) ms.completed += 1;
    for (let i = 0; i < C.CHARACTERS.length; i++) {
      const ch = C.CHARACTERS[i];
      if (ch.unlock && !C.isUnlocked(i, prevStats) && C.isUnlocked(i, stats)) r.unlocked.push(ch.name + " · " + ch.role);
    }
    S.stats = stats;
    saveStats();
    const daily = loadDaily();
    daily.progress.tickets = (daily.progress.tickets || 0) + r.coins;
    daily.progress.chai = (daily.progress.chai || 0) + (S.chaiDrinks || 0);
    daily.progress.magnet = (daily.progress.magnet || 0) + (S.magnetUses || 0);
    daily.progress.distance = Math.min(99, Math.round(((daily.progress.distance || 0) + r.km) * 100) / 100);
    for (let i = 0; i < C.DAILY_DEFS.length; i++) {
      const def = C.DAILY_DEFS[i];
      if (daily.progress[def.id] >= def.target && !daily.rewarded[def.id]) {
        daily.rewarded[def.id] = true;
        r.newDaily.push({ id: def.id, label: def.label });
      }
    }
    saveDaily(daily);
    S.result = r;
    const highPlayed = r.newBest ? memePlay("new_high_score") : false;
    if (!win && !(S.meme && S.meme.caughtPlayed) && !highPlayed) sfx("lose");
    renderResults();
    setMenuMode(true);
    showOverlay();
    if (window.ArcadeNav && window.ArcadeNav.refreshHome) window.ArcadeNav.refreshHome();
  }

  /* ============================================================
     UPDATE — run simulation
     ============================================================ */
  function modeRain(p) {
    const mode = S.built.mode;
    return clamp(C.interpKeys(mode.rainKeys, clamp(p, 0, 1)) * (mode.rainScale || 1), 0, 1);
  }
  function updateWeather(dt, p, live) {
    const w = S.w;
    const rainTarget = live ? modeRain(p) : 0;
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
      if (w.thunderT <= 0) { if (S.open && S.phase !== "menu") sfx("thunder"); w.thunderT = 0; }
    }
    if (live && S.rain > 0.45) {
      w.nextBolt -= dt;
      if (w.nextBolt <= 0) {
        w.nextBolt = 2.4 + Math.random() * 4.6;
        w.boltT = 0.34; w.boltSeed = ((Math.random() * 997) | 0) + 1; w.flash = 1;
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
    if (n !== prev && n > 0 && n <= 3) { S.countShown = n; pop(String(n), ""); sfx("count"); }
    S.runT += dt * 0.3;
    S.tod = S.built.mode.skyStart;
    S.cine.intro = clamp(S.countT / 2.1, 0, 1);
    S.cine.caught = 0; S.cine.finish = 0;
    S.cam.bob = Math.sin(S.runT * 1.6) * 0.012;
    updateWeather(dt, 0, false);
    if (S.countT <= 0) {
      S.phase = "run"; S.lastTs = performance.now();
      S.gap = START_GAP; S.invulnT = 0.6;
      S.cine.intro = 0;
      beginTutorial();
      pop("BHAGO! 🏃", "good"); sfx("go");
      if (audio()) { audio().startMusic("local"); audio().setEngine(true, 0.08, false); }
      const built = S.built, mode = built.mode;
      showToast(mode.from.toUpperCase() + " · PLATFORM", "CHUK CHUK…",
        (built.from ? built.from.en : mode.from) + " → " + (built.to ? built.to.en : mode.to) + " · " + built.totalKm.toFixed(1) + " km", 1.9);
      S.distPts = S.playerZ * 2.2;
      updateHud(true);
    }
  }
  function updateFinish(dt) {
    S.finishT -= dt;
    S.cine.finish = clamp(1 - S.finishT / 0.95, 0, 1);
    S.runT += dt * 2.2;
    S.speed *= Math.exp(-1.8 * dt);
    S.playerZ = Math.min(S.built.routeZ, S.playerZ + S.speed * dt);
    S.y = Math.max(0, S.y + S.vy * dt);
    S.distPts = Math.min(S.built.routeZ, S.playerZ) * 2.2;
    S.score = S.distPts + S.bonusScore;
    updateWeather(dt, progress(), false);
    updateHud(false);
    S.shake *= Math.exp(-7 * dt);
    if (S.finishT <= 0) finalizeRun(true);
  }
  function updateCaught(dt) {
    S.caughtT -= dt;
    S.cine.caught = clamp(1 - S.caughtT / 0.95, 0, 1);
    S.shake *= Math.exp(-5 * dt);
    updateWeather(dt, progress(), false);
    if (S.caughtT <= 0) { S.result = null; finalizeRun(false); }
  }
  function updateRun(dt) {
    const p = progress(), built = S.built, mode = built.mode;
    S.elapsed += dt;
    if (S.turboT > 0) S.turboT = Math.max(0, S.turboT - dt);
    if (S.umbrellaT > 0) S.umbrellaT = Math.max(0, S.umbrellaT - dt);
    if (S.magnetT > 0) S.magnetT = Math.max(0, S.magnetT - dt);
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
    if (S.passPopT > 0) S.passPopT = Math.max(0, S.passPopT - dt);
    S.shake *= Math.exp(-7 * dt);
    if (S.shake < 0.04) S.shake = 0;

    // forward speed scales with the chosen route
    let target = mode.baseSpeed + p * mode.rampSpeed + (S.turboT > 0 ? mode.turboSpeed : 0);
    if (S.stumbleT > 0) target *= 0.52;
    target *= 1 - S.w.wet * 0.028;
    S.speed += (target - S.speed) * (1 - Math.exp(-(S.stumbleT > 0 ? 8 : 2.6) * dt));
    S.speed = clamp(S.speed, 4, 26);

    // lateral lane spring (wet roofs have a touch less grip)
    const tx = LANES[S.laneIdx];
    const gripDamp = 24 - S.w.wet * 4.6;
    S.xV += ((tx - S.x) * 172 - S.xV * gripDamp) * dt;
    S.x += S.xV * dt;
    if (Math.abs(tx - S.x) < 0.004 && Math.abs(S.xV) < 0.03) { S.x = tx; S.xV = 0; }
    S.lean += (clamp(S.xV * 0.045, -0.32, 0.32) - S.lean) * (1 - Math.exp(-11 * dt));

    // vertical motion: variable jump, umbrella glide, fast fall, landing buffers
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
        if (S.jumpBuf > 0 && !S.sliding) { S.jumpBuf = 0; startJump(); }
      }
    } else {
      S.coyote = 0.1; S.gliding = false;
      if (S.jumpBuf > 0) { S.jumpBuf = 0; startJump(); }
    }
    if (S.sliding) {
      S.slideT -= dt;
      if (S.slideT <= 0) { S.sliding = false; S.slideT = 0; }
    }

    // advance along the line
    const prev = S.playerZ;
    S.playerZ += S.speed * dt;
    S.prevZ = prev;
    S.distPts = Math.min(built.routeZ, S.playerZ) * 2.2;
    S.runT += dt * (0.7 + S.speed / 14) * (S.turboT > 0 ? 1.25 : 1);
    if (S.onGround && !S.sliding) {
      S.stepT -= dt * (0.6 + S.speed / 15);
      if (S.stepT <= 0) { S.stepT = 0.27; spawnDust(0.16); sfx("step", { vol: S.turboT > 0 ? 0.03 : 0 }); }
    }

    // coupling-gap check on the player's current track
    const ng = C.nearestGap(S.laneIdx, S.playerZ);
    if (S.onGround && S.y < 0.14 && ng.dist < GAP_HALF + 0.14) {
      gapFall();
      if (S.phase !== "run") return;
    }

    // ticket magnet pulls every ticket on the roofs ahead straight in
    if (S.magnetT > 0) {
      const ents = S.entities;
      for (let i = 0; i < ents.length; i++) {
        const e = ents[i];
        if (e.type !== "coin" || e.hit || e.dead) continue;
        const dz = e.z - S.playerZ, dx = e.x - S.x;
        if (dz > -0.8 && dz < 27 && Math.abs(dx) < 7.6) {
          if (art) { art.trail(e.x, 0.95, e.z, "#ff9ab0", 0.32, 0.42); art.trail(e.x, 0.9, e.z - 0.5, "#ffd76b", 0.26, 0.35); }
          collectCoin(e);
        }
      }
    }

    // entity crossings
    const ents = S.entities;
    for (let i = 0; i < ents.length; i++) {
      const e = ents[i];
      if (e.hit || e.dead) continue;
      if (prev < e.z && e.z <= S.playerZ + 0.001) {
        collideEntity(e, prev);
        if (S.phase !== "run") return;
      }
    }
    for (let i = ents.length - 1; i >= 0; i--) {
      const e = ents[i];
      if (e.dead || e.z < S.playerZ - 14 || (e.hit && e.z < S.playerZ - 3)) {
        removeEntGroup(e); ents.splice(i, 1);
      }
    }

    // pass-through stations (fast local skips most halts)
    checkPassStations();
    if (S.phase !== "run") return;

    // station arrivals
    while (S.nextStation < built.stops.length && S.playerZ >= built.stops[S.nextStation].z) {
      arriveStation(S.nextStation);
      if (S.phase !== "run") return;
    }

    // ticket-checker pressure
    const decay = (mode.tcDrain + mode.tcDrainRamp * p) * (S.turboT > 0 ? 0.32 : 1);
    S.gap = Math.max(0, S.gap - decay * dt);

    // proximity voice line
    if (S.gap < 1.55 && S.elapsed > 2) {
      memePlay("tc_chase");
    }

    // scoring
    S.score = S.distPts + S.bonusScore;
    if (S.gap <= CATCH_GAP) { caught("tc"); return; }

    // sky, weather, audio beds
    S.tod = lerp(mode.skyStart, mode.skyEnd, p);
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
    if (window.ArcadeAudio) window.ArcadeAudio.setEngine(true, clamp(S.speed / 24, 0, 1), S.turboT > 0);
    if (S.hornT > 0) S.hornT -= dt;
    if (S.hornT <= 0) { S.hornT = 9 + Math.random() * 9; sfx("hornLocal"); }

    S.cam.bob = Math.sin(S.runT * TAU * 1.45) * 0.022 * (S.speed / 14);
    S.slideTilt += ((S.sliding ? -0.16 : 0) - S.slideTilt) * (1 - Math.exp(-14 * dt));
    updateHud(false);
    generateAhead();
  }
  function updateAmbient(dt) {
    S.runT += dt;
    if (S.phase === "menu") {
      S.tod = (S.built ? S.built.mode.skyStart : 1.2) + 0.12;
      updateWeather(dt, 0, false);
      if (S.open && !S.idleMemePlayed) {
        S.menuIdleT = (S.menuIdleT || 0) + dt;
        if (S.menuIdleT >= 10) {
          S.idleMemePlayed = true;
          memePlay("idle_homepage");
        }
      }
    } else {
      updateWeather(dt, progress(), false);
      S.shake *= Math.exp(-6 * dt);
    }
  }
  function step(dt, now) {
    switch (S.phase) {
      case "count": updateCountdown(dt); S.shake *= Math.exp(-7 * dt); break;
      case "run": updateRun(dt); break;
      case "caught": updateCaught(dt); break;
      case "finish": updateFinish(dt); break;
      case "menu": case "results": updateAmbient(dt); break;
      case "paused": break;
      default: break;
    }
  }

  /* ============================================================
     TUTORIAL
     ============================================================ */
  const TUT_STEPS = C.TUT_STEPS;
  function finishTutorial(completed) {
    if (!S.tutorial) return;
    S.tutorial.active = false; S.tutorial.pending = false;
    storeSet(TUT_KEY, "done");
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
    S.tutorial.active = true; S.tutorial.step = 0; S.tutorial.doneMask = 0;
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

  /* ============================================================
     MENU / RESULTS RENDERING
     ============================================================ */
  function dailyPanelHtml() {
    const daily = loadDaily();
    const rows = C.DAILY_DEFS.map(function (def) {
      const v = daily.progress[def.id] || 0;
      const pct = Math.round(C.dailyPct(def, daily) * 100);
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
  function modeCardsHtml() {
    return C.MODES.map(function (m, i) {
      const ms = C.modeStats(S.stats, m.id);
      const on = m.id === S.modeId;
      const best = ms.runs > 0
        ? '<span class="ml-mode-best">BEST ' + A.pad(ms.bestScore, 6) + " · " + ms.bestKm.toFixed(1) + " km</span>"
        : '<span class="ml-mode-best">NOT RUN YET</span>';
      return '<button type="button" class="ml-mode-card' + (on ? " on" : "") + '" data-ml-mode="' + m.id + '" aria-pressed="' + (on ? "true" : "false") + '" style="--mode-accent:' + m.accent + '">' +
        '<span class="ml-mode-top"><i class="ml-mode-no">0' + (i + 1) + '</i><span class="ml-mode-badge">' + m.badge + "</span></span>" +
        '<b class="ml-mode-name">' + m.shortName + "</b>" +
        '<span class="ml-mode-route">' + m.from + " → " + m.to + "</span>" +
        '<span class="ml-mode-detail">' + m.detail + "</span>" +
        best + "</button>";
    }).join("");
  }
  function skinSwatches() {
    return C.CHARACTERS.map(function (ch, i) {
      const locked = !C.isUnlocked(i, S.stats);
      const on = i === S.skinIdx;
      return '<button type="button" class="ml-swatch' + (on ? " on" : "") + (locked ? " locked" : "") + '" data-ml-skin="' + i + '" aria-pressed="' + (on ? "true" : "false") + '"' +
        (locked ? ' aria-disabled="true" title="Locked — ' + ch.unlockText + '"' : ' title="' + ch.name + " · " + ch.role + '"') + ">" +
        '<i style="background:' + ch.swatch + ";border-color:" + ch.accent + '"><em style="background:' + ch.accent + '"></em></i>' +
        '<span class="ml-swatch-txt"><b>' + ch.name + "</b><small>" + ch.role + "</small></span>" +
        (locked ? '<span class="lock" aria-hidden="true">🔒</span>' : "") + "</button>";
    }).join("");
  }
  function runnerBioHtml() {
    const ch = C.CHARACTERS[S.skinIdx];
    const prog = C.unlockProgress(ch, S.stats);
    let extra = "";
    if (ch.unlock) {
      if (prog.unlocked) extra = ' <em class="ml-bio-ok">✓ Unlocked</em>';
      else {
        let have = "";
        if (ch.unlock.type === "bestKm") have = (Number(prog.have) || 0).toFixed(1) + "/" + prog.need + " km";
        else if (ch.unlock.type === "bestScore") have = Math.floor(prog.have) + "/" + prog.need + " pts";
        else if (ch.unlock.type === "completed") have = Math.floor(prog.have) + "/" + prog.need + " finishes";
        else have = Math.floor(prog.have) + "/" + prog.need + " tickets";
        extra = ' <em class="ml-bio-lock">🔒 ' + ch.unlockText + " · " + have + "</em>" +
          '<span class="ml-bio-bar"><i style="width:' + Math.round(prog.pct * 100) + '%"></i></span>';
      }
    }
    return '<div class="ml-runner-bio"><b>' + ch.name + "</b> <span>" + ch.role + "</span> — " + ch.blurb + extra + "</div>";
  }
  function renderMenu() {
    if (!el.body) return;
    S.stats = loadStats();
    if (S.skinIdx >= C.CHARACTERS.length || !C.isUnlocked(S.skinIdx, S.stats)) S.skinIdx = safeSkinIdx();
    S.built = S.built || C.buildMode(S.modeId);
    const mode = S.built.mode;
    const hasBest = S.stats.runs > 0 && S.stats.bestScore > 0;
    const bestShareTxt = "I scored " + A.pad(S.stats.bestScore, 6) + " (" + S.stats.bestKm.toFixed(1) + " km) on Mumbai Local 3D! Can you beat my run? 🚆";
    const errHtml = S.initError
      ? '<div class="ml-menu-notice" role="alert"><b>3D could not start.</b> ' + S.initError + "</div>"
      : (S.menuNotice ? '<div class="ml-menu-notice" role="status">' + S.menuNotice + "</div>" : "");
    const ms = C.modeStats(S.stats, mode.id);
    const unionBest = C.CHARACTERS.length - C.CHARACTERS.filter(function (_, i) { return !C.isUnlocked(i, S.stats); }).length;
    el.body.innerHTML =
      '<div class="ml-menu-head"><div>' +
        '<span class="ml-kicker">WESTERN LINE · ' + mode.badge + " · " + mode.from.toUpperCase() + " → " + mode.to.toUpperCase() + "</span>" +
        '<h2>MUMBAI <em>LOCAL</em> <span class="ml-title-3d">3D</span></h2>' +
      "</div></div>" +
      '<p class="ml-menu-sub">Run the roofs across <b>three parallel local tracks</b>. Pick one of <b>three Western Line routes</b> — the all-stops <b>Slow</b>, the six-halt <b>Fast</b>, or the full <b>Virar → Churchgate</b> marathon. Dodge AC units, slide under gantries, leap moving-train gaps and outrun the <b>ticket checker</b>. Chai = turbo, vada pav = shield, umbrella = glide, magnet = ticket vacuum.</p>' +
      '<div class="ml-section-label"><span>01 · PICK YOUR LOCAL</span><small>' + S.built.stops.length + " halts · " + S.built.totalKm.toFixed(1) + " km</small></div>" +
      '<div class="ml-modes" role="group" aria-label="Choose your local route">' + modeCardsHtml() + "</div>" +
      '<p class="ml-mode-tag">' + mode.tagline + "</p>" +
      '<div class="ml-section-label"><span>02 · PICK YOUR RUNNER</span><small>' + unionBest + " / " + C.CHARACTERS.length + " unlocked</small></div>" +
      '<div class="ml-runner-pick"><span class="ml-pick-label">Runner</span>' + skinSwatches() + "</div>" +
      runnerBioHtml() +
      errHtml +
      (meme() && meme().renderToggleHtml
        ? '<div class="meme-mode-bar ml-meme-bar"><span class="meme-mode-caption">MEME AUDIO</span>' + meme().renderToggleHtml() + "</div>"
        : "") +
      '<div class="ml-cta-row">' +
        '<button class="btn-poster yellow" type="button" data-ml-start>🚆 BOARD THE ' + mode.shortName.toUpperCase() + " · RUN!</button>" +
        '<button class="btn-poster ink" type="button" data-ml-home>Home</button>' +
      "</div>" +
      dailyPanelHtml() +
      '<div class="ml-brief-grid">' +
        '<div class="ml-brief"><span>🛤️</span><b>3 TRACKS, 1 ROOF RUN</b><small>Three local trains run side by side. Switch tracks to dodge gaps, AC units and crates.</small></div>' +
        '<div class="ml-brief"><span>👮</span><b>TICKET CHECKER</b><small>He closes in every second and after every hit. Chai, stations and clean ducks buy room.</small></div>' +
        '<div class="ml-brief"><span>🎫</span><b>POWER-UPS</b><small>Chai = turbo. Vada pav = one-hit shield. Umbrella = glide. Magnet = pulls every ticket in.</small></div>' +
      "</div>" +
      '<div class="ml-settings-row">' +
        '<button type="button" class="ml-chip-btn' + (S.lowGfx ? " on" : "") + '" data-ml-quality aria-pressed="' + (S.lowGfx ? "true" : "false") + '">⚙️ Low graphics: ' + (S.lowGfx ? "ON" : "OFF") + "</button>" +
        '<button type="button" class="ml-chip-btn" data-ml-replay-tut>🎓 Replay tutorial</button>' +
        (hasBest ? '<a class="ml-share-link" href="' + waShareUrl(bestShareTxt) + '" target="_blank" rel="noopener noreferrer">💬 Share best on WhatsApp</a>' : "") +
      "</div>" +
      '<div class="ml-best-row"><span>Best score <b>' + (hasBest ? A.pad(S.stats.bestScore, 6) : "—") + "</b></span>" +
        "<span>Best distance <b>" + (hasBest ? S.stats.bestKm.toFixed(1) + " km" : "—") + "</b></span>" +
        "<span>Churchgate finishes <b>" + S.stats.completed + "</b></span>" +
        "<span>" + mode.shortName + " best <b>" + (ms.runs > 0 ? A.pad(ms.bestScore, 6) : "—") + "</b></span></div>" +
      '<p class="ml-safety"><b>Safety warning:</b> This is only a game. On a real train the wire above the roof carries 25,000 volts and roof riding kills. Never climb on a train.</p>' +
      '<p class="ml-how"><kbd>←</kbd><kbd>→</kbd> or <kbd>A</kbd><kbd>D</kbd> change track · <kbd>↑</kbd>/<kbd>W</kbd>/<kbd>Space</kbd> jump (hold in air to glide with umbrella) · <kbd>↓</kbd>/<kbd>S</kbd> slide · <kbd>Esc</kbd>/<kbd>P</kbd> pause · <kbd>M</kbd> mute. On touch: swipe or use the on-screen buttons.</p>';
  }
  function renderResults() {
    const r = S.result; if (!r || !el.body) return;
    const win = r.completed;
    const total = Math.floor(r.score);
    const shareTxt = win
      ? "I finished Mumbai Local 3D — " + r.fromName + " → " + r.toName + " (" + r.modeName + ", " + r.totalKm.toFixed(1) + " km) in " + A.fmtTime(r.time) + " with " + A.pad(total, 6) + " points! 🚆 Can you beat my run?"
      : "I ran " + r.km.toFixed(1) + " km on Mumbai Local 3D — " + r.modeName + " (" + r.fromName + " → " + r.toName + ") before the ticket checker caught me! 🎫 Score " + A.pad(total, 6) + ". Beat it?";
    const shareHref = waShareUrl(shareTxt);
    const newDailyTxt = (r.newDaily && r.newDaily.length)
      ? '<div class="ml-result-daily">🎯 Daily mission' + (r.newDaily.length > 1 ? "s" : "") + " complete: <b>" + r.newDaily.map(function (d) { return d.label; }).join(" · ") + "</b></div>"
      : "";
    const unlockTxt = (r.unlocked && r.unlocked.length)
      ? '<div class="ml-result-unlock">🎉 New runner unlocked: <b>' + r.unlocked.join(" · ") + "</b> — pick them on your next run!</div>"
      : "";
    const stats = S.stats;
    const ms = C.modeStats(stats, r.modeId);
    el.body.innerHTML =
      '<div class="ml-result-head">' +
        '<div class="ml-result-stamp' + (win ? " win" : "") + '">' + (win ? r.badge + " · ROUTE COMPLETE" : "CAUGHT WITHOUT TICKET") + "</div>" +
        "<h2>" + (win ? "AA GAYA <em>" + r.toName.toUpperCase() + "!</em>" : "LOCAL <em>PAKDI GAYI!</em>") + "</h2>" +
        "<p>" + (win
          ? "Full roof run done — " + r.fromName + " to " + r.toName + " without falling into a gap or getting caught. Legendary bhagoda energy."
          : "The ticket checker got you near <b>" + r.stopName + "</b>. Grab more tickets, drink chai, and keep that gap wide.") + "</p>" +
      "</div>" +
      '<div class="ml-result-stats">' +
        '<div class="ml-result-stat"><small>Score</small><b class="yellow">' + A.pad(total, 6) + "</b></div>" +
        '<div class="ml-result-stat"><small>Distance</small><b>' + r.km.toFixed(1) + '<span> km</span></b></div>' +
        '<div class="ml-result-stat"><small>Tickets</small><b>' + r.coins + "</b></div>" +
        '<div class="ml-result-stat"><small>Best combo</small><b>' + r.maxCombo + '<span> x</span></b></div>' +
      "</div>" +
      (r.newBest ? '<div style="text-align:center"><span class="ml-new-best">NEW BEST SCORE!</span></div>' : "") +
      '<div class="ml-result-route">' + r.fromName + " → <b>" + r.stopName + "</b> · " + r.km.toFixed(1) + " of " + r.totalKm.toFixed(1) + " km covered · " +
        r.modeName + " · " +
        (win ? "reached " + r.toName + " in <b>" + A.fmtTime(r.time) + "</b>" : "ticket checker caught you after <b>" + A.fmtTime(r.time) + "</b>") + "</div>" +
      unlockTxt + newDailyTxt +
      '<div class="ml-cta-row">' +
        '<button class="btn-poster yellow" type="button" data-ml-again>🔁 RUN AGAIN</button>' +
        '<a class="btn-poster wa" href="' + shareHref + '" target="_blank" rel="noopener noreferrer">💬 WhatsApp</a>' +
        '<button class="btn-poster ink" type="button" data-ml-home>Home</button>' +
      "</div>" +
      '<div class="ml-best-row"><span>Best score <b>' + A.pad(stats.bestScore, 6) + "</b></span>" +
        "<span>Best distance <b>" + stats.bestKm.toFixed(1) + " km</b></span>" +
        "<span>Churchgate finishes <b>" + stats.completed + "</b></span>" +
        "<span>" + r.modeName + " best <b>" + (ms.runs > 0 ? A.pad(ms.bestScore, 6) : "—") + "</b></span></div>";
  }

  /* ============================================================
     SELECTION + QUALITY
     ============================================================ */
  function rebuildChecker() {
    if (!art || !scene) return;
    if (checkerRig && checkerRig.group) scene.remove(checkerRig.group);
    checkerRig = art.buildChecker({ scale: 1.08 });
    scene.add(checkerRig.group);
  }
  function setMode(id) {
    const m = C.modeById(id);
    if (!m || m.id !== id) return;
    const changed = S.modeId !== m.id;
    S.modeId = m.id; storeSet(MODE_KEY, S.modeId); S.menuNotice = "";
    S.built = C.buildMode(m);
    if (art) {
      art.setMode(S.built);
      setupMenuScene();
      if (changed) sfx("click");
    }
    if (S.phase === "menu" || S.phase === "results") renderMenu();
  }
  function setSkin(i) {
    i = clamp(i | 0, 0, C.CHARACTERS.length - 1);
    if (!C.isUnlocked(i, S.stats)) {
      const ch = C.CHARACTERS[i];
      S.menuNotice = ch.name + " (" + ch.role + ") is locked — " + ch.unlockText + ".";
      sfx("back");
      if (S.phase === "menu") renderMenu();
      return;
    }
    S.skinIdx = i; S.menuNotice = "";
    storeSet(SKIN_KEY, S.skinIdx);
    rebuildRunnerRig();
    sfx("click");
    if (S.phase === "menu") renderMenu();
  }
  function toggleQuality() {
    const next = !S.lowGfx;
    storeSet(QUALITY_KEY, next ? "low" : "high");
    S.lowGfx = next; S.menuNotice = "";
    applyLowGfxClass();
    if (art) {
      if (renderer) {
        renderer.shadowMap.enabled = !next;
        renderer.setPixelRatio(Math.min(next ? 1 : 2, window.devicePixelRatio || 1));
      }
      art.setQuality(next);
      art.setMode(S.built);
      rebuildRunnerRig(); rebuildChecker();
    }
    resize();
    if (S.phase === "menu") { setupMenuScene(); renderMenu(); }
  }
  function replayTutorialNotice() {
    storeSet(TUT_KEY, "");
    S.menuNotice = "Tutorial will show when you start your next run.";
    sfx("click");
    if (S.phase === "menu") renderMenu();
  }
  function onClick(ev) {
    const t = ev.target && ev.target.closest ? ev.target.closest("[data-ml-start],[data-ml-again],[data-ml-home],[data-ml-skin],[data-ml-mode],[data-ml-quality],[data-ml-replay-tut]") : null;
    if (!t) return;
    if (S.phase !== "menu" && S.phase !== "results") return;
    if (t.hasAttribute("data-ml-skin")) {
      sfx("click"); setSkin(parseInt(t.getAttribute("data-ml-skin"), 10) || 0); return;
    }
    if (t.hasAttribute("data-ml-mode")) { setMode(t.getAttribute("data-ml-mode")); return; }
    if (t.hasAttribute("data-ml-quality")) { sfx("click"); toggleQuality(); return; }
    if (t.hasAttribute("data-ml-replay-tut")) { replayTutorialNotice(); return; }
    if (t.hasAttribute("data-ml-home")) { sfx("back"); quitToHome(); return; }
    sfx("click"); startRun();
  }

  /* ============================================================
     VISUALS — rigs, pickups, weather, camera
     ============================================================ */
  function updatePlayerVisual(dt, at) {
    if (!playerRig || !playerRig.group) return;
    const g = playerRig.group;
    g.visible = true;
    const run = S.phase === "run" || S.phase === "count" || S.phase === "caught" || S.phase === "finish" || S.phase === "paused";
    if (!run) {
      g.position.set(S.x, 0, S.playerZ);
      g.rotation.set(0, Math.sin(at * 0.35) * 0.24, 0);
      playerRig.animate({
        t: at, state: S.phase === "results" && S.win ? "win" : (S.phase === "results" ? "caught" : "idle"),
        caughtT: 1, wave: S.phase === "menu" || S.phase === "results" && S.win, runT: 0, phase: 0, speed: 0
      });
    } else {
      g.position.set(S.x, S.y, S.playerZ);
      let state = "run";
      if (S.phase === "count") state = "idle";
      else if (S.phase === "caught") state = "caught";
      else if (S.phase === "finish") state = "win";
      else if (S.stumbleT > 0) state = "stumble";
      else if (S.sliding) state = "slide";
      else if (!S.onGround) state = S.gliding ? "glide" : "air";
      const rotZ = S.phase === "run" ? -(S.lean || 0) * 0.34 : 0;
      g.rotation.set(0, S.phase === "run" ? (S.lean || 0) * 0.22 : 0, rotZ);
      playerRig.animate({
        t: at, runT: S.runT, phase: S.laneIdx * 1.35 + 0.4, speed: S.speed, vy: S.vy,
        state: state, umbrella: S.umbrellaT > 0, caughtT: 1 - S.caughtT / 0.95
      });
      if (dt > 0 && S.phase === "run") {
        if (S.turboT > 0) {
          art.trail(S.x + (Math.random() - 0.5) * 0.45, 0.35 + Math.random() * 0.9, S.playerZ - 0.8, Math.random() < 0.5 ? "#ffd36b" : "#f4c321", 0.3, 0.35);
        }
        if (S.magnetT > 0 && Math.random() < dt * 16) {
          const a = at * 5.2;
          art.trail(S.x + Math.cos(a) * 1.1, 0.5 + Math.random() * 1.0, S.playerZ + Math.sin(a) * 1.1, "#ff8fa8", 0.26, 0.4);
        }
        if (S.gliding && Math.random() < dt * 22) {
          art.trail(S.x + (Math.random() - 0.5) * 1.3, S.y + 1.2 + Math.random() * 0.7, S.playerZ - 0.4, "#9ed7ff", 0.24, 0.38);
        }
      }
    }
    // --- umbrella prop ---
    if (art && art.umbrella) {
      const showUmb = S.umbrellaT > 0 && run && S.phase !== "count" && S.phase !== "paused" || (S.umbrellaT > 0 && S.phase === "paused");
      art.umbrella.visible = showUmb;
      if (showUmb) {
        const gl = S.gliding || (S.phase === "paused" && S.gliding);
        art.umbrella.position.set(S.x + (gl ? 0 : 0.34), S.y + (gl ? 3.0 : 2.72) + Math.sin(at * 4) * 0.035, S.playerZ - 0.08);
        art.umbrella.rotation.set(gl ? 0.06 : -0.22, at * (gl ? 0.5 : 0), S.lean * 0.45 + (gl ? Math.sin(at * 3.4) * 0.06 : 0.16));
      }
    }
    if (art && art.shield) {
      const showShield = S.shield && (run && S.phase !== "count");
      art.shield.visible = showShield;
      if (showShield) {
        art.shield.position.set(S.x, S.y, S.playerZ);
        art.shield.rotation.y = at * 0.9;
        const sc = 1 + Math.sin(at * 6.5) * 0.035;
        art.shield.scale.set(sc, sc, sc);
      }
    }
    if (art && art.aura) {
      const showAura = S.magnetT > 0 && run && S.phase !== "count";
      art.aura.visible = showAura;
      if (showAura) {
        art.aura.position.set(S.x, S.y, S.playerZ);
        art.aura.rotation.y = at * 3.4;
        const pulse = 1 + Math.sin(at * 7.5) * 0.08;
        art.aura.scale.set(pulse, 1, pulse);
        if (art.aura.userData && art.aura.userData.rings) art.aura.userData.rings[1].rotation.z = at * 2.6;
      }
    }
  }
  function updateCheckerVisual(dt, at) {
    if (!checkerRig || !checkerRig.group) return;
    const g = checkerRig.group;
    if (S.phase === "menu") { g.visible = false; return; }
    g.visible = true;
    const runLike = S.phase === "run" || S.phase === "count" || S.phase === "caught" || S.phase === "finish" || S.phase === "paused";
    if (!runLike) {
      // results: looms behind the runner, or gives up in the distance
      const win = S.win || (S.result && S.result.win);
      if (win) {
        g.position.set(S.x * 0.4, 0, S.playerZ - 14);
        g.rotation.set(0, 0, 0);
        checkerRig.animate({ t: at, state: "idle", runT: 0, phase: 1.7, speed: 0 });
      } else {
        g.position.set(S.x, 0, S.playerZ - 1.25);
        g.rotation.set(0, 0, 0);
        checkerRig.animate({ t: at, state: "run", runT: 0.3, phase: 1.7, speed: 10, reach: 1 });
      }
      return;
    }
    let cx = S.x, cz = S.playerZ - 9, reach = 0, state = "run";
    if (S.phase === "count") {
      cx = S.x; cz = S.playerZ - 11.6; state = "idle";
    } else if (S.phase === "caught") {
      const c = clamp(1 - S.caughtT / 0.95, 0, 1);
      cx = S.x + Math.sin(at * 9) * 0.12 * (1 - c);
      cz = S.playerZ - lerp(4.4, 1.2, smooth(clamp(c * 1.3, 0, 1)));
      reach = smooth(clamp(c * 1.8, 0, 1));
      state = "run";
    } else if (S.phase === "finish") {
      cx = S.x * 0.4; cz = S.playerZ - lerp(4.8, 16, smooth(clamp((1 - S.finishT / 0.95), 0, 1))); state = "idle";
    } else if (S.phase === "paused") {
      cx = S.checker.cx !== undefined ? S.checker.cx : S.x;
      cz = S.checker.cz !== undefined ? S.checker.cz : S.checker.z;
      state = S.checker.state || "idle"; reach = S.checker.reach || 0;
    } else {
      const dist = 3.3 + clamp(S.gap / MAX_GAP, 0, 1) * 10.2;
      const frantic = S.gap < 1.5 ? 1 : 0.35;
      cx = S.x * 0.82 + Math.sin(at * 5.8) * 0.24 * frantic;
      cz = S.playerZ - dist;
      reach = clamp((1.9 - S.gap) / 1.25, 0, 1) * 0.42;
      state = "run";
    }
    if (S.phase !== "paused") {
      S.checker.cx = cx; S.checker.cz = cz; S.checker.state = state; S.checker.reach = reach;
      const k = 1 - Math.exp(-(S.phase === "caught" ? 16 : 9) * dt);
      S.checker.x += (cx - S.checker.x) * k;
      S.checker.z += (cz - S.checker.z) * k;
    }
    g.position.set(S.checker.x, 0, S.checker.z);
    g.rotation.set(0, 0, 0);
    const runT = state === "run" ? (S.phase === "count" ? 0 : S.runT * 1.06 + 0.3) : 0;
    checkerRig.animate({
      t: at, runT: runT, phase: 1.7, speed: state === "run" ? 17 : 0,
      state: state === "run" ? "run" : "idle", reach: reach
    });
  }
  function updateEntityVisuals(at, dt) {
    const ents = S.entities;
    for (let i = 0; i < ents.length; i++) {
      const e = ents[i];
      if (!e.group) continue;
      const kind = e.type;
      if (kind === "coin" || kind === "chai" || kind === "vada" || kind === "umbrella" || kind === "magnet") {
        e.group.position.x = e.x; e.group.position.z = e.z;
        if (e.group.userData.animate) e.group.userData.animate(at + (e.spin || 0));
        if (kind === "chai" && e.z > S.playerZ && e.z < S.playerZ + 80 && Math.random() < dt * 5.5) {
          art.steam(e.x, e.group.position.y + 0.12, e.z, "#fff4dc");
        }
      }
    }
  }
  function applySkyAndWorld(dt, at) {
    if (!art || !S.built) return;
    const menuish = S.phase === "menu" || S.phase === "results";
    const sky = C.skyAt(S.tod);
    const sunDir = menuish ? { x: -0.42 + Math.sin(at * 0.06) * 0.06, y: 0.27, z: -0.86 } : undefined;
    art.setSky(sky, { rain: S.rain, wet: S.w.wet, time: at, flash: S.w.flash, tod: S.tod, sunDir: sunDir });
    art.setSunTarget(menuish ? -0.4 : S.x * 0.3, S.playerZ + (menuish ? -1 : 18));
    art.updateLaneTrains(S.playerZ);
    const liveCB = S.phase === "run" || S.phase === "count";
    art.updateOuterTrains(dt, S.playerZ,
      liveCB ? function () { S.shake = Math.max(S.shake, 3.6); S.passPopT = 0.35; } : null,
      liveCB ? function () { sfx("hornLocal", { vol: 0.72 }); } : null, at);
    art.updateWorld(dt, S.playerZ, S.built, at);
    art.updateParticles(dt);
    art.setWeatherFx(dt, S.rain, S.w.wind, at, S.x * 0.2, S.playerZ + 8, S.w.boltSeed, S.w.flash * 0.9);
  }
  function updateCamera(dt) {
    if (!camera) return;
    const aspect = CW / Math.max(1, CH);
    if (S.phase === "menu") {
      const t = S.visT || 0;
      const orbit = Math.sin(t * 0.2) * 0.85;
      camera.position.set(2.55 + orbit, 1.98 + Math.sin(t * 0.31) * 0.07, S.playerZ + 8.3 - Math.abs(orbit) * 0.25);
      camera.lookAt(S.x - 4.35 + Math.sin(t * 0.17) * 0.18, 1.32, S.playerZ - 3.0);
      camera.rotation.z = 0;
      S.cam.fov = 44; camera.fov = 44; camera.updateProjectionMatrix();
      return;
    }
    if (S.phase === "results") {
      S.resultsCam = (S.resultsCam || 0) + dt;
      const a = 0.55 + S.resultsCam * 0.16;
      const dist = aspect < 0.8 ? 7.8 : 6.8;
      camera.position.set(Math.sin(a) * dist + S.x * 0.3, 2.15 + Math.sin(S.resultsCam * 0.3) * 0.12, S.playerZ + Math.cos(a) * dist);
      camera.lookAt(S.x, 1.05, S.playerZ);
      camera.rotation.z = 0;
      const fov = aspect < 0.8 ? 54 : 48;
      S.cam.fov += (fov - S.cam.fov) * (dt > 0 ? 1 - Math.exp(-4 * dt) : 0);
      camera.fov = S.cam.fov; camera.updateProjectionMatrix();
      return;
    }
    const portrait = aspect < 0.8 ? 1 : 0;
    let camX = S.x * 0.5 + S.lean * 1.3;
    let camY = 4.18 + S.y * 0.32 + (S.sliding ? -0.26 : 0) + (S.cam.bob || 0) + (portrait ? 0.4 : 0);
    let camZ = S.playerZ - 9.25 - (portrait ? 0.8 : 0) - Math.max(0, S.speed - 12) * 0.07;
    if (S.phase === "count") {
      const k = smooth(clamp(S.countT / 2.1, 0, 1)); // 1 -> 0
      const ang = k * 1.05;
      camX += Math.sin(ang) * 4.6; camY += k * 1.3; camZ -= k * 1.1;
    }
    const sh = S.shake;
    if (sh > 0.01) {
      camX += (Math.random() - 0.5) * 0.038 * sh;
      camY += (Math.random() - 0.5) * 0.032 * sh;
    }
    camera.position.set(camX, camY, camZ);
    const lookX = S.x * (portrait ? 0.38 : 0.55);
    const lookY = 1.18 + S.y * 0.4 + (S.sliding ? -0.2 : 0);
    camera.up.set(0, 1, 0);
    camera.lookAt(lookX, lookY, S.playerZ + (portrait ? 13.2 : 11.4));
    camera.rotation.z += S.lean * 0.16 + (sh > 0.01 ? (Math.random() - 0.5) * 0.0035 * sh : 0);
    const targetFov = 62 + (portrait ? 6 : 0) + (S.turboT > 0 ? 4.2 : 0);
    S.cam.fov += (targetFov - S.cam.fov) * (dt > 0 ? 1 - Math.exp(-5 * dt) : 0);
    camera.fov = S.cam.fov; camera.updateProjectionMatrix();
  }
  function syncVisuals(dt, at) {
    if (!S.ready || !art) return;
    updatePlayerVisual(dt, at);
    updateCheckerVisual(dt, at);
    updateEntityVisuals(at, dt);
    applySkyAndWorld(dt, at);
    updateCamera(dt);
  }

  /* ============================================================
     FLOATING DOM NUMBERS (+150 etc.)
     ============================================================ */
  const floats = [];
  let _projV = null;
  function clearFloats() {
    for (let i = 0; i < floats.length; i++) {
      const n = floats[i].node;
      if (n && n.parentNode) n.parentNode.removeChild(n);
    }
    floats.length = 0;
  }
  function addFloat(text, color, dx, dz, size) {
    if (!el.hud || !el.screen || S.phase !== "run") return;
    const node = document.createElement("span");
    node.className = "ml-float";
    node.textContent = text;
    node.style.color = color || "#f4c321";
    node.style.fontSize = Math.round(17 * (size || 1)) + "px";
    el.hud.appendChild(node);
    floats.push({ node: node, x: S.x + (dx || 0), y: 1.8, z: S.playerZ + (dz === undefined ? 0.4 : dz), life: 0.9, max: 0.9 });
    if (floats.length > 16) {
      const old = floats.shift();
      if (old.node && old.node.parentNode) old.node.parentNode.removeChild(old.node);
    }
  }
  function updateFloats(dt) {
    if (!floats.length) return;
    if (!camera || !THREE) return;
    if (!_projV) _projV = new THREE.Vector3();
    camera.updateMatrixWorld();
    for (let i = floats.length - 1; i >= 0; i--) {
      const f = floats[i];
      f.life -= dt;
      if (f.life <= 0) {
        if (f.node && f.node.parentNode) f.node.parentNode.removeChild(f.node);
        floats.splice(i, 1);
        continue;
      }
      const rise = (1 - f.life / f.max) * 0.9;
      _projV.set(f.x, f.y + rise, f.z).project(camera);
      if (_projV.z < -1 || _projV.z > 1) { f.node.style.opacity = "0"; continue; }
      const sx = (_projV.x * 0.5 + 0.5) * CW;
      const sy = (-_projV.y * 0.5 + 0.5) * CH;
      const k = f.life / f.max;
      f.node.style.left = sx.toFixed(1) + "px";
      f.node.style.top = sy.toFixed(1) + "px";
      f.node.style.opacity = clamp(k * 1.6, 0, 1).toFixed(2);
      f.node.style.transform = "translate(-50%, -50%) scale(" + (0.85 + k * 0.25).toFixed(2) + ")";
    }
  }

  /* ============================================================
     INPUT
     ============================================================ */
  function clearKeyState() { S.swipe = null; S.jumpHeld = false; }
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
    memePlay("ramp_jump");
    spawnDust(0.35);
  }
  function doJump() {
    if (S.phase !== "run") return;
    if (S.onGround || S.coyote > 0) {
      startJump();
    } else {
      S.jumpBuf = 0.14; S.jumpHeld = true;
    }
  }
  function jumpKeyUp() {
    if (S.phase !== "run" || !S.jumpHeld) return;
    S.jumpHeld = false;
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
      S.vy = Math.min(S.vy, -12.5);
      S.slideBuf = 0.18;
      S.jumpHeld = false;
    }
  }
  function tapJump() {
    doJump();
    const id = S.runId;
    setTimeout(function () { if (S.open && S.runId === id) jumpKeyUp(); }, 190);
  }
  function toggleMute() {
    const au = audio(); if (!au) return;
    if (au.unlock) au.unlock();
    if (au.toggleMuted) au.toggleMuted();
    if (A.muteIcons) A.muteIcons();
  }
  function toggleFullscreen() {
    const target = $("local") || document.documentElement;
    try {
      if (document.fullscreenElement) document.exitFullscreen();
      else if (target.requestFullscreen) target.requestFullscreen();
    } catch (e) { /* ignore */ }
  }
  function onKeyDown(ev) {
    if (!S.open) return;
    const k = ev.key;
    if (S.phase === "menu" || S.phase === "results") return;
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
      else if (k === "ArrowUp" || k === "w" || k === "W" || k === " " || k === "Spacebar") doJump();
      else if (k === "ArrowDown" || k === "s" || k === "S") doSlide();
    }
  }
  function onKeyUp(ev) {
    if (!S.open) return;
    const k = ev.key;
    if (k === "ArrowUp" || k === "w" || k === "W" || k === " " || k === "Spacebar") jumpKeyUp();
  }
  function setupInput() {
    window.addEventListener("keydown", onKeyDown);
    window.addEventListener("keyup", onKeyUp);
    if (el.overlay) el.overlay.addEventListener("click", onClick);

    function press(btn, fn) {
      if (!btn) return;
      btn.addEventListener("pointerdown", function (ev) {
        ev.preventDefault(); ev.stopPropagation();
        if (S.phase === "run") fn();
      });
    }
    if (el.tutSkip) {
      el.tutSkip.addEventListener("click", function (ev) {
        ev.preventDefault(); ev.stopPropagation();
        sfx("back"); finishTutorial(false);
      });
    }
    press(el.tLeft, function () { moveLane(-1); });
    press(el.tRight, function () { moveLane(1); });
    if (el.tUp) {
      el.tUp.addEventListener("pointerdown", function (ev) {
        ev.preventDefault(); ev.stopPropagation();
        if (S.phase === "run") doJump();
      });
      const up = function (ev) { if (ev) { ev.preventDefault(); ev.stopPropagation(); } jumpKeyUp(); };
      el.tUp.addEventListener("pointerup", up);
      el.tUp.addEventListener("pointercancel", up);
      el.tUp.addEventListener("pointerleave", function () { jumpKeyUp(); });
    }
    press(el.tDown, doSlide);

    if (canvas) {
      canvas.style.touchAction = "none";
      canvas.addEventListener("pointerdown", function (ev) {
        if (S.phase !== "run") return;
        S.swipe = { id: ev.pointerId, x: ev.clientX, y: ev.clientY, t: performance.now() };
        try { canvas.setPointerCapture(ev.pointerId); } catch (e) { /* ignore */ }
      });
      canvas.addEventListener("pointerup", function (ev) {
        const sw = S.swipe; if (!sw || sw.id !== ev.pointerId) return;
        S.swipe = null;
        if (S.phase !== "run") return;
        const dx = ev.clientX - sw.x, dy = ev.clientY - sw.y;
        const adx = Math.abs(dx), ady = Math.abs(dy);
        if (Math.max(adx, ady) < 24) { tapJump(); return; }
        if (adx > ady) moveLane(dx > 0 ? 1 : -1);
        else if (dy < 0) tapJump(); else doSlide();
      });
      canvas.addEventListener("pointercancel", function () { S.swipe = null; });
    }
    const btn = function (node, fn) { if (node) node.addEventListener("click", function () { fn(); }); };
    btn(el.back, function () { sfx("back"); quitToHome(); });
    btn(el.mute, function () { sfx("click"); toggleMute(); });
    btn(el.fullscreen, function () { sfx("click"); toggleFullscreen(); });
    btn(el.pauseBtn, function () { sfx("click"); pauseGame("user"); });
    btn(el.resume, function () { sfx("click"); resumeGame(); });
    btn(el.restart, function () {
      sfx("click");
      if (el.pause) el.pause.hidden = true;
      S.pausedFrom = null;
      startRun();
    });
    btn(el.quit, function () {
      sfx("back");
      if (el.pause) el.pause.hidden = true;
      S.pausedFrom = null;
      S.phase = "menu";
      memeStop();
      if (audio()) audio().stopAll();
      quitToHome();
    });
    document.addEventListener("fullscreenchange", resize);
    window.addEventListener("resize", resize);
    window.addEventListener("orientationchange", function () { setTimeout(resize, 120); });
    window.addEventListener("blur", function () { if (S.open && S.phase === "run") pauseGame("auto"); });
  }

  /* ============================================================
     RUN FLOW
     ============================================================ */
  function startRun() {
    if (!S.open) return;
    if (!S.ready) {
      S.menuNotice = S.initError || "3D is still loading. Give it a second and tap again.";
      if (S.phase === "menu") renderMenu();
      return;
    }
    if (audio() && audio().unlock) audio().unlock();
    clearTransient();
    clearFloats();
    resetRun();
    S.phase = "count"; S.countT = 2.1; S.countShown = 4;
    S.resultsCam = 0; S.visT = 0;
    S.checker.x = S.x; S.checker.z = S.playerZ - 11.6; S.checker.state = "idle"; S.checker.reach = 0;
    if (el.loading) el.loading.classList.add("done");
    hideOverlay();
    if (el.pause) el.pause.hidden = true;
    if (el.combo) el.combo.hidden = true;
    setMenuMode(false);
    clearKeyState();
    sfx("click");
    if (audio()) {
      audio().stopMusic();
      audio().startMusic("local");
      audio().setEngine(true, 0.05, false);
    }
    memePlay("game_start");
    const built = S.built, mode = built.mode;
    showToast(mode.from.toUpperCase() + " · PLATFORM", "CHUK CHUK…",
      mode.from + " → " + mode.to + " · " + built.totalKm.toFixed(1) + " km", 1.85);
    S.lastTs = performance.now();
    updateHud(true);
  }
  function pauseGame(reason) {
    if (S.phase !== "run" && S.phase !== "count") return;
    S.pausedFrom = S.phase; S.phase = "paused"; S.pauseReason = reason || "user";
    if (el.pause) el.pause.hidden = false;
    clearKeyState();
    memeStop();
    if (audio()) {
      audio().setEngine(false);
      if (S.rainLoud) { audio().setRain(false); S.rainLoud = false; }
      audio().stopMusic();
    }
  }
  function resumeGame() {
    if (S.phase !== "paused") return;
    S.phase = S.pausedFrom || "run"; S.pausedFrom = null;
    if (el.pause) el.pause.hidden = true;
    S.lastTs = performance.now();
    clearKeyState();
    if (audio()) {
      if (audio().unlock) audio().unlock();
      audio().startMusic("local");
      audio().setEngine(true, clamp(S.speed / 22, 0, 1), S.turboT > 0);
    }
  }
  function autoPause() {
    if (S.open && (S.phase === "run" || S.phase === "count")) pauseGame("auto");
  }
  function quitToHome() {
    if (window.ArcadeNav && window.ArcadeNav.show) window.ArcadeNav.show("home");
    else closeGame();
  }
  function openGame() {
    S.open = true;
    S.stats = loadStats();
    S.skinIdx = safeSkinIdx();
    S.lowGfx = resolveLowGfx();
    applyLowGfxClass();
    const savedMode = C.modeById(storeGet(MODE_KEY, S.modeId || "slow"));
    S.modeId = savedMode.id;
    S.built = C.buildMode(S.modeId);
    S.initError = "";
    S.menuIdleT = 0;
    S.idleMemePlayed = false;
    if (A.muteIcons) A.muteIcons();
    resize();
    if (!initialized) initThree();
    if (S.ready) {
      if (renderer) {
        renderer.shadowMap.enabled = !S.lowGfx;
        renderer.setPixelRatio(Math.min(S.lowGfx ? 1 : 2, window.devicePixelRatio || 1));
      }
      art.setQuality(S.lowGfx);
      art.setMode(S.built);
      rebuildRunnerRig();
      if (!checkerRig) {
        checkerRig = art.buildChecker({ scale: 1.08 });
        scene.add(checkerRig.group);
      }
    } else if (el.loading) {
      S.loaded = true;
      el.loading.classList.add("done");
    }
    resize();
    setupMenuScene();
    setMenuMode(true);
    renderMenu();
    showOverlay();
    if (el.pause) el.pause.hidden = true;
    clearTransient();
    clearFloats();
    if (!S.loaded) startLoading();
    else if (el.loading) el.loading.classList.add("done");
    S.lastTs = performance.now();
    if (!S.raf && S.ready) S.raf = requestAnimationFrame(loop);
  }
  function closeGame() {
    if (!S.open) return;
    S.open = false;
    if (S.raf) { cancelAnimationFrame(S.raf); S.raf = 0; }
    if (S.loadTimer) { clearInterval(S.loadTimer); S.loadTimer = 0; }
    if (el.pause) el.pause.hidden = true;
    clearTransient();
    clearFloats();
    clearKeyState();
    clearEntities();
    memeStop();
    if (audio()) audio().stopAll();
    S.phase = "menu"; S.result = null; S.pausedFrom = null;
    S.turboT = 0; S.shield = false; S.rainLoud = false; S.umbrellaT = 0; S.magnetT = 0; S.gliding = false;
    S.tutorial = { active: false, step: 0, doneMask: 0, pending: false };
    hideTutorialUi();
    if (el.screen) {
      el.screen.classList.remove("turbo", "fx-turbo", "fx-umbrella", "fx-shield", "fx-magnet", "is-hit");
    }
  }

  /* ============================================================
     MAIN LOOP + INIT + PUBLIC API
     ============================================================ */
  function loop(now) {
    if (!S.open || !S.ready) { S.raf = 0; return; }
    const dt = Math.min(0.04, Math.max(0.001, (now - S.lastTs) / 1000));
    S.lastTs = now;
    const vdt = S.phase === "paused" ? 0 : dt;
    S.visT = (S.visT || 0) + vdt;
    step(dt, now);
    if (S.toastTimer > 0) {
      S.toastTimer -= dt;
      if (S.toastTimer <= 0) hideToast();
    }
    if (renderer && scene && camera) {
      syncVisuals(vdt, S.visT);
      // danger / hit vignette vars for the CSS layer
      if (el.screen) {
        const danger = (S.phase === "run" || S.phase === "count") ? clamp((1.75 - S.gap) / 1.1, 0, 1) : 0;
        el.screen.style.setProperty("--ml-danger", danger.toFixed(2));
        el.screen.style.setProperty("--ml-hit", clamp(S.hitFlash, 0, 1).toFixed(2));
        el.screen.style.setProperty("--ml-flash", clamp(S.flash, 0, 1).toFixed(2));
        el.screen.style.setProperty("--ml-flash-color", S.flashColor || "255,255,255");
      }
      updateFloats(vdt);
      renderer.render(scene, camera);
    }
    S.raf = requestAnimationFrame(loop);
  }
  function init() {
    S.stats = loadStats();
    S.skinIdx = safeSkinIdx();
    S.lowGfx = resolveLowGfx();
    applyLowGfxClass();
    S.modeId = C.modeById(storeGet(MODE_KEY, "slow")).id;
    S.built = C.buildMode(S.modeId);
    S.visT = 0;
    setupInput();
    S.lastTs = performance.now();
  }

  window.LocalGame = {
    open: openGame,
    close: closeGame,
    start: startRun,
    pause: function () { pauseGame("user"); },
    resume: resumeGame,
    autoPause: autoPause,
    isRunning: function () { return S.phase === "run" || S.phase === "count"; },
    getStats: function () { S.stats = loadStats(); return S.stats; },
    _debug: function () {
      return {
        phase: S.phase, open: S.open, z: S.playerZ, km: kmDone(), gap: S.gap, score: S.score,
        coins: S.coins, combo: S.combo, shield: S.shield, turbo: S.turboT, speed: S.speed,
        umbrella: S.umbrellaT, gliding: S.gliding, chaiDrinks: S.chaiDrinks, lowGfx: S.lowGfx,
        tutorialActive: !!(S.tutorial && S.tutorial.active), tutorialStep: S.tutorial ? S.tutorial.step : -1,
        laneIdx: S.laneIdx, x: S.x, y: S.y, onGround: S.onGround, sliding: S.sliding,
        station: S.nextStation, entities: S.entities.length, tod: S.tod, rain: S.rain,
        result: S.result, loaded: S.loaded,
        mode: S.modeId, modeName: S.built ? S.built.mode.name : "", skinIdx: S.skinIdx,
        skin: C.CHARACTERS[S.skinIdx] ? C.CHARACTERS[S.skinIdx].id : "",
        magnet: S.magnetT, magnetUses: S.magnetUses, ready: S.ready, initError: S.initError,
        routeZ: S.built ? S.built.routeZ : 0, totalKm: S.built ? S.built.totalKm : 0,
        stops: S.built ? S.built.stops.length : 0, maxCombo: S.maxCombo, time: S.elapsed,
        pausedFrom: S.pausedFrom, pausing: S.phase === "paused"
      };
    },
    _debugEnts: function () { return S.entities; },
    _debugJump: function (z, gap) {
      if (typeof z === "number" && isFinite(z)) {
        S.playerZ = clamp(z, 0, S.built.routeZ);
        S.prevZ = S.playerZ;
        clearEntities();
        clearFloats();
        clearParticlesOnly();
        S.nextRowZ = S.playerZ + 40;
        S.nextSpecialZ = S.playerZ + 50;
        const stops = S.built.stops;
        let nextS = stops.length - 1;
        for (let i = 1; i < stops.length; i++) if (stops[i].z > S.playerZ + 0.05) { nextS = i; break; }
        S.nextStation = clamp(nextS, 1, stops.length - 1);
        const passes = S.built.passStations;
        let np = passes.length;
        for (let i = 0; i < passes.length; i++) if (passes[i].z > S.playerZ + 0.05) { np = i; break; }
        S.nextPass = np;
        if (art) { art.resetLaneTrains(); art.updateLaneTrains(S.playerZ); }
        generateAhead();
        updateHud(true);
      }
      if (typeof gap === "number" && isFinite(gap)) S.gap = clamp(gap, 0, MAX_GAP);
      updateHud(true);
    }
  };
  function clearParticlesOnly() {
    if (art && art.clearParticles) art.clearParticles();
  }

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init);
  else init();
})();
