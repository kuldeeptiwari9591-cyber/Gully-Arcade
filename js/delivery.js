/* Gully Arcade — GAME 01: Delivery Kalesh (original top-down parcel-scooter chaos) */
(function () {
  "use strict";
  const A = window.Arcade;
  const $ = A.$;
  const STATS_KEY = "ga-dk-stats";
  const TAU = Math.PI * 2;
  const clamp = A.clamp, lerp = A.lerp, rand = A.rand, choice = A.choice, dist = A.dist;

  /* ---------------- World layout ---------------- */
  const W = 1960, H = 1320, RH = 58;
  const XS = [220, 600, 980, 1360, 1740];
  const YS = [180, 500, 820, 1140];
  const COLS = XS.length, ROWS = YS.length, NN = COLS * ROWS;
  const BLOCK_COLORS = ["#f64222", "#2449d8", "#18a88f", "#7a4bd6", "#ff7a2f", "#2f9e44", "#e8467c", "#2d8fd5", "#c9a227"];
  const BOT_DEFS = [
    { name: "Chotu", color: "#18b7a0", helmet: "#0b7566", base: 252 },
    { name: "Pappu", color: "#3b63f0", helmet: "#1c3699", base: 240 },
    { name: "Raju", color: "#8b5cf6", helmet: "#5530b0", base: 248 },
    { name: "Bunty", color: "#38a34c", helmet: "#1f6a2e", base: 236 }
  ];
  const ITEMS = [
    { id: "chai", icon: "🫖", name: "Cutting Chai", hint: "Use: turbo boost" },
    { id: "baba", icon: "🧿", name: "Traffic Baba", hint: "Use: 5s immunity" },
    { id: "pichkari", icon: "💦", name: "Pichkari", hint: "Use: soak rivals ahead" },
    { id: "sutli", icon: "💣", name: "Sutli Bomb", hint: "Use: blast nearby rivals" }
  ];
  const ITEM_BY_ID = {};
  ITEMS.forEach(function (it) { ITEM_BY_ID[it.id] = it; });
  const PLACE_NAMES = ["1st", "2nd", "3rd", "4th", "5th"];

  const S = {
    built: false, running: false, raf: 0, last: 0,
    cw: 960, ch: 600, dpr: 1, zoom: 1, camX: W / 2, camY: H / 2, menuZoom: 0.62,
    state: "closed", mode: "race",
    buildings: [], xs: XS, ys: YS,
    player: null, bots: [], traffic: [], crates: [], particles: [], floats: [],
    parcel: null, startNode: 0, pickNode: 0, dropNode: 0,
    routes: { yellow: null, green: null }, routeTimer: 0,
    keys: {}, joy: { active: false, id: null, x: 0, y: 0 },
    timeLeft: 90, elapsed: 0, countdown: 0, lastCount: 4, goTimer: 0,
    shake: 0, flash: 0, flashColor: "255,255,255", rank: 1, hudTimer: 0, slowTimer: 0, secondTick: 0,
    stats: { punches: 0, hits: 0, items: 0, crashes: 0 },
    result: null, toastTimer: 0, pauseReason: "user", botSeed: 0, itemMax: 5, effectMax: 5,
    rings: [], _objTxt: undefined, _itemId: undefined, _fxHtml: undefined, _rank: undefined, _spd: undefined, _rankInit: false, _rankTimer: 0
  };

  /* ---------------- DOM ---------------- */
  const el = {};
  ["dk-canvas", "dk-minimap", "dk-menu-body", "dk-overlay", "dk-pause", "dk-timer", "dk-pos", "dk-speed", "dk-objective",
   "dk-mode-badge", "dk-toast", "dk-countdown", "dk-position-pop", "dk-item-empty", "dk-item-filled", "dk-item-icon",
   "dk-item-name", "dk-item-hint", "dk-item-ring", "dk-effects", "dk-touch", "dk-joystick", "dk-joy-knob",
   "dk-touch-punch", "dk-touch-item", "dk-back", "dk-mute", "dk-pause-btn", "dk-resume", "dk-restart", "dk-quit", "dk-pause"]
    .forEach(function (id) { el[id] = document.getElementById(id); });
  el.pauseBtn = $("dk-pause-btn");
  el.overlay = el["dk-overlay"];
  el.effects = el["dk-effects"];
  el.toast = el["dk-toast"];
  el.objective = el["dk-objective"];
  let ctx = null, miniCtx = null, dpr = 1;
  const mini = { w: 184, h: 132 };

  /* ---------------- Stats ---------------- */
  function loadStats() {
    const def = { races: 0, winsRace: 0, dms: 0, winsDm: 0, bestTime: null, bestDm: 0, bestScore: 0, punches: 0, items: 0 };
    const s = A.storeGet(STATS_KEY, null) || {};
    return Object.assign(def, s);
  }
  let stats = loadStats();
  function saveStats() { A.storeSet(STATS_KEY, stats); if (window.ArcadeNav) window.ArcadeNav.refreshHome(); }

  /* ---------------- Graph helpers ---------------- */
  function idxAt(i, j) { return j * COLS + i; }
  function nodePos(idx) { return { x: XS[idx % COLS], y: YS[Math.floor(idx / COLS)] }; }
  function nearestNode(x, y) {
    let bi = 0, bj = 0, bd = Infinity;
    for (let j = 0; j < ROWS; j++) for (let i = 0; i < COLS; i++) {
      const dx = XS[i] - x, dy = YS[j] - y, d = dx * dx + dy * dy;
      if (d < bd) { bd = d; bi = i; bj = j; }
    }
    return idxAt(bi, bj);
  }
  function astar(start, goal) {
    if (start === goal) return [start];
    const prev = new Int16Array(NN).fill(-1), seen = new Uint8Array(NN), q = [start];
    seen[start] = 1;
    for (let qi = 0; qi < q.length; qi++) {
      const cur = q[qi];
      if (cur === goal) break;
      const ci = cur % COLS, cj = Math.floor(cur / COLS);
      const nb = [];
      if (ci > 0) nb.push(cur - 1);
      if (ci < COLS - 1) nb.push(cur + 1);
      if (cj > 0) nb.push(cur - COLS);
      if (cj < ROWS - 1) nb.push(cur + COLS);
      for (let k = 0; k < nb.length; k++) {
        const n = nb[k];
        if (!seen[n]) { seen[n] = 1; prev[n] = cur; q.push(n); }
      }
    }
    const out = [];
    let c = goal, guard = 0;
    while (c !== -1 && guard++ < 200) { out.push(c); if (c === start) break; c = prev[c]; }
    out.reverse();
    if (out[0] !== start) return [start, goal];
    return out;
  }
  function pathPoints(idxs, endX, endY) {
    const pts = idxs.map(function (k) { const p = nodePos(k); return { x: p.x, y: p.y }; });
    if (endX != null) {
      const last = pts[pts.length - 1];
      if (!last || dist(last.x, last.y, endX, endY) > 14) pts.push({ x: endX, y: endY });
    }
    return pts;
  }
  function shuffle(arr) {
    for (let i = arr.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); const t = arr[i]; arr[i] = arr[j]; arr[j] = t; }
    return arr;
  }

  /* ---------------- Buildings ---------------- */
  function mkBuilding(x, y, w, h, idx, zone) {
    if (w < 26 || h < 26) return null;
    return {
      x: x, y: y, w: w, h: h, color: BLOCK_COLORS[(idx * 7 + Math.floor(idx / 5) * 3 + (zone || 0)) % BLOCK_COLORS.length],
      seed: (idx + 1) * 37.13, tone: idx % 4, name: ["CHAI", "SODA", "TYRE", "STUDIO", "HOTEL", "GARAGE", "MART", "DHABA"][idx % 8]
    };
  }
  function buildWorld() {
    const bl = [];
    let n = 0;
    const gap = 10, rh = RH + gap;
    for (let j = 0; j < ROWS - 1; j++) for (let i = 0; i < COLS - 1; i++) {
      const b = mkBuilding(XS[i] + rh, YS[j] + rh, XS[i + 1] - XS[i] - 2 * rh, YS[j + 1] - YS[j] - 2 * rh, n++, 1);
      if (b) bl.push(b);
    }
    // outer left & right bands
    for (let j = 0; j < ROWS - 1; j++) {
      let b = mkBuilding(8, YS[j] + rh, XS[0] - rh - 8, YS[j + 1] - YS[j] - 2 * rh, n++, 2); if (b) bl.push(b);
      b = mkBuilding(XS[COLS - 1] + rh, YS[j] + rh, W - 8 - (XS[COLS - 1] + rh), YS[j + 1] - YS[j] - 2 * rh, n++, 2); if (b) bl.push(b);
    }
    // outer top & bottom bands
    for (let i = 0; i < COLS - 1; i++) {
      let b = mkBuilding(XS[i] + rh, 8, XS[i + 1] - XS[i] - 2 * rh, YS[0] - rh - 8, n++, 3); if (b) bl.push(b);
      b = mkBuilding(XS[i] + rh, YS[ROWS - 1] + rh, XS[i + 1] - XS[i] - 2 * rh, H - 8 - (YS[ROWS - 1] + rh), n++, 3); if (b) bl.push(b);
    }
    // corners
    const corners = [
      [8, 8, XS[0] - rh - 8, YS[0] - rh - 8], [XS[COLS - 1] + rh, 8, W - 8 - (XS[COLS - 1] + rh), YS[0] - rh - 8],
      [8, YS[ROWS - 1] + rh, XS[0] - rh - 8, H - 8 - (YS[ROWS - 1] + rh)], [XS[COLS - 1] + rh, YS[ROWS - 1] + rh, W - 8 - (XS[COLS - 1] + rh), H - 8 - (YS[ROWS - 1] + rh)]
    ];
    corners.forEach(function (c) { const b = mkBuilding(c[0], c[1], c[2], c[3], n++, 4); if (b) bl.push(b); });
    S.buildings = bl;
    S.built = true;
  }

  /* ---------------- Run setup ---------------- */
  function makeEntity(x, y, angle) {
    return {
      x: x, y: y, angle: angle || 0, vx: 0, vy: 0, speed: 0, r: 16, stun: 0, kvx: 0, kvy: 0,
      punchCd: 0, punchAnim: 0, hitFlash: 0, isPlayer: false, lean: 0
    };
  }
  function pickLayout() {
    const startIdx = A.randInt(0, 3);
    S.startNode = idxAt(startIdx % 2 === 0 ? 0 : COLS - 1, startIdx < 2 ? 0 : ROWS - 1);
    const sp = nodePos(S.startNode);
    let best = [], all = [];
    for (let k = 0; k < NN; k++) {
      if (k === S.startNode) continue;
      const p = nodePos(k), d = Math.abs(p.x - sp.x) + Math.abs(p.y - sp.y);
      all.push({ k: k, d: d });
      if (d >= 620) best.push(k);
    }
    S.pickNode = best.length ? choice(best) : choice(all).k;
    const pp = nodePos(S.pickNode);
    const drops = [];
    for (let k = 0; k < NN; k++) {
      if (k === S.startNode || k === S.pickNode) continue;
      const p = nodePos(k), d = Math.abs(p.x - pp.x) + Math.abs(p.y - pp.y);
      if (d >= 620) drops.push(k);
    }
    S.dropNode = drops.length ? choice(drops) : (S.startNode === 0 ? NN - 1 : 0);
  }
  function spawnTraffic() {
    const arr = [];
    const kinds = [
      { kind: "auto", len: 38, wid: 24, r: 20, color: "#f4b400", top: "#1f7a3a", spd: [78, 118] },
      { kind: "car", len: 46, wid: 25, r: 21, color: "#2449d8", top: "#dbe4ff", spd: [110, 158] },
      { kind: "taxi", len: 46, wid: 25, r: 21, color: "#15141b", top: "#ffc312", spd: [104, 146] },
      { kind: "bus", len: 88, wid: 30, r: 36, color: "#cf2f24", top: "#ffe9c2", spd: [74, 96] }
    ];
    const colors = ["#2449d8", "#18a88f", "#e8467c", "#e9e2cf", "#7a4bd6", "#ff7a2f", "#2f9e44", "#d92d20"];
    for (let n = 0; n < 16; n++) {
      const d = choice(kinds);
      const horiz = Math.random() < 0.5;
      const dir = Math.random() < 0.5 ? 1 : -1;
      const road = horiz ? choice(YS) : choice(XS);
      const laneOff = horiz ? (dir > 0 ? -24 : 24) : (dir > 0 ? 24 : -24);
      const posAlong = horiz ? rand(60, W - 60) : rand(60, H - 60);
      const t = {
        kind: d.kind, horiz: horiz, dir: dir, len: d.len, wid: d.wid, r: d.r, spd: rand(d.spd[0], d.spd[1]),
        color: d.kind === "car" ? choice(colors) : d.color, top: d.top, light: rand(0, 0.5),
        x: horiz ? posAlong : road + laneOff, y: horiz ? road + laneOff : posAlong,
        angle: horiz ? (dir > 0 ? 0 : Math.PI) : (dir > 0 ? Math.PI / 2 : -Math.PI / 2), wob: rand(0, 6)
      };
      arr.push(t);
    }
    return arr;
  }
  function spawnCrates() {
    const crates = [];
    const used = {};
    for (let n = 0; n < 7; n++) {
      let idx, guard = 0;
      do { idx = A.randInt(0, NN - 1); guard++; } while ((idx === S.startNode || idx === S.pickNode || idx === S.dropNode || used[idx]) && guard < 80);
      used[idx] = true;
      const p = nodePos(idx);
      const horiz = Math.random() < 0.5;
      const off = (Math.random() < 0.5 ? -1 : 1) * rand(18, 46);
      crates.push({
        x: p.x + (horiz ? off : 0), y: p.y + (horiz ? 0 : off), active: true, respawn: 0,
        type: ITEMS[n % ITEMS.length].id, phase: rand(0, TAU), bob: 0
      });
    }
    return crates;
  }
  function resetRun(mode) {
    S.mode = mode;
    el["dk-mode-badge"].textContent = (mode === "race" ? "RACE" : "DEATHMATCH") + " · 01";
    S.itemMax = mode === "race" ? 5 : 3;
    S.effectMax = mode === "race" ? 5 : 3;
    S.timeLeft = mode === "race" ? 90 : 60;
    S.elapsed = 0; S.countdown = 3.6; S.lastCount = 4; S.goTimer = 0;
    S.shake = 0; S.flash = 0; S.state = "countdown";
    S.stats = { punches: 0, hits: 0, items: 0, crashes: 0 };
    S.particles = []; S.floats = []; S.rings = []; S.result = null; S.rank = 1;
    S._objTxt = undefined; S._itemId = undefined; S._fxHtml = undefined; S._rank = undefined; S._spd = undefined; S._rankInit = false; S._rankTimer = 0;
    S.toastTimer = 0; el.toast.className = "dk-toast"; el.toast.textContent = "";
    el["dk-position-pop"].hidden = true;
    el["dk-countdown"].hidden = false;

    pickLayout();
    const sp = nodePos(S.startNode), pp = nodePos(S.pickNode), dp = nodePos(S.dropNode);

    // Player
    const p = makeEntity(sp.x, sp.y, 0);
    p.isPlayer = true; p.name = "YOU"; p.color = "#f64222"; p.helmet = "#ffc312"; p.baseMax = 332;
    p.item = null; p.itemTime = 0; p.boost = 0; p.immune = 0; p.drift = false; p.crashCd = 0; p.holdTime = 0; p.skid = 0; p.boostFx = 0; p.wrongWay = 0;
    S.player = p;

    // Bots
    S.bots = BOT_DEFS.map(function (d, i) {
      const b = makeEntity(sp.x, sp.y, 0);
      b.isPlayer = false; b.name = d.name; b.color = d.color; b.helmet = d.helmet; b.baseMax = d.base + rand(-4, 6);
      b.punchCd = rand(0.4, 1.2); b.holdTime = 0; b.path = []; b.pi = 0; b.pathTimer = 0; b.pathKey = ""; b.pathVer = -1; b.idx = i;
      b.seekX = pp.x; b.seekY = pp.y; b.wob = rand(0, TAU);
      return b;
    });
    // stagger bots around the start intersection
    const offs = [[-46, -26], [46, 26], [-48, 28], [44, -30]];
    S.bots.forEach(function (b, i) { b.x = clamp(sp.x + offs[i][0], 30, W - 30); b.y = clamp(sp.y + offs[i][1], 30, H - 30); });

    S.parcel = {
      x: pp.x, y: pp.y, free: true, holder: null, cooldown: 0.8, version: 1, noGrab: null, noGrabTimer: 0,
      dropX: dp.x, dropY: dp.y, bob: rand(0, TAU), sparkle: 0
    };
    S.dropX = dp.x; S.dropY = dp.y;
    S.traffic = spawnTraffic();
    S.crates = spawnCrates();
    S.routes = { yellow: null, green: null }; S.routeTimer = 0;

    // Face the first path point
    const firstIdx = astar(S.startNode, S.pickNode);
    if (firstIdx.length > 1) {
      const fp = nodePos(firstIdx[1]);
      p.angle = Math.atan2(fp.y - p.y, fp.x - p.x);
      S.bots.forEach(function (b) { b.angle = p.angle; });
    } else { p.angle = Math.atan2(pp.y - p.y, pp.x - p.x); S.bots.forEach(function (b) { b.angle = p.angle; }); }

    S.zoom = baseZoom(); S.menuZoom = baseZoom() * 0.62;
    S.camX = p.x; S.camY = p.y;
    rebuildRoutes(true);
    setMenuVisible(false);
    el["dk-pause"].hidden = true;
    updateObjective(true);
  }
  function baseZoom() {
    return clamp(Math.min(S.cw / 940, S.ch / 690), 0.56, 1.32);
  }

  /* ---------------- Routes ---------------- */
  function rebuildRoutes(force) {
    const P = S.parcel;
    if (!P || S.mode !== "race") { S.routes.yellow = null; S.routes.green = null; return; }
    const pl = S.player;
    const pNode = nearestNode(pl.x, pl.y);
    const dpts = nodePos(S.dropNode);
    if (P.free) {
      const parNode = nearestNode(P.x, P.y);
      S.routes.yellow = pathPoints(astar(pNode, parNode), P.x, P.y);
      S.routes.green = pathPoints(astar(parNode, S.dropNode), dpts.x, dpts.y);
    } else {
      const parNode = nearestNode(P.holder.x, P.holder.y);
      const green = pathPoints(astar(parNode, S.dropNode), dpts.x, dpts.y);
      if (P.holder === pl) {
        S.routes.yellow = null;
        // Re-anchor green at the player's nearest intersection so the arrow starts at the player.
        const gp = pathPoints(astar(pNode, S.dropNode), dpts.x, dpts.y);
        S.routes.green = gp.length > 1 ? gp : green;
      } else {
        S.routes.yellow = pathPoints(astar(pNode, parNode), P.holder.x, P.holder.y);
        S.routes.green = green;
      }
    }
  }

  /* ---------------- Toasts & HUD ---------------- */
  let toastTimeout = 0;
  function toast(html, cls) {
    el.toast.innerHTML = html;
    el.toast.className = "dk-toast show" + (cls ? " " + cls : "");
    clearTimeout(toastTimeout);
    toastTimeout = setTimeout(function () { el.toast.className = "dk-toast"; }, 1750);
  }
  function floatText(x, y, text, color, size) {
    S.floats.push({ x: x, y: y, text: text, color: color || "#fff9e7", size: size || 20, life: 1.0, max: 1.0, vy: -46 });
  }
  function burst(x, y, color, count, spd, kind) {
    for (let i = 0; i < count; i++) {
      const a = rand(0, TAU), v = rand(spd * 0.35, spd);
      S.particles.push({ x: x, y: y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, life: rand(0.25, 0.65), max: 0.65, size: rand(2.5, 6.5), color: Array.isArray(color) ? choice(color) : color, kind: kind || "dot", rot: rand(0, TAU), vr: rand(-8, 8) });
    }
  }
  function updateObjective(force) {
    const P = S.parcel, pl = S.player;
    let txt, cls = "dk-objective";
    if (S.mode === "deathmatch") {
      if (P.holder === pl) { txt = "HOLD IT! " + pl.holdTime.toFixed(1) + "s"; cls += " holding"; }
      else if (P.holder) { txt = "Punch " + P.holder.name + " — take the parcel!"; }
      else { txt = "Grab the parcel!"; }
    } else {
      if (P.holder === pl) { txt = "Deliver it — follow the green route!"; cls += " holding"; }
      else if (P.holder) { txt = P.holder.name + " has the parcel — chase & punch!"; }
      else { txt = "Grab the parcel — follow the yellow route!"; }
    }
    if (force || txt !== S._objTxt) {
      S._objTxt = txt;
      el.objective.textContent = txt;
      el.objective.className = cls;
    }
  }
  function showItemSlot() {
    const pl = S.player, it = pl && pl.item ? ITEM_BY_ID[pl.item] : null;
    el["dk-item-empty"].hidden = !!it;
    el["dk-item-filled"].hidden = !it;
  }
  function updateHud(force) {
    const pl = S.player;
    el["dk-timer"].textContent = A.fmtTime(S.timeLeft);
    el["dk-timer"].parentElement.classList.toggle("urgent", S.state === "play" && S.timeLeft <= 10);
    if (pl) {
      const kmh = Math.round(Math.abs(pl.speed) * 0.34 + (pl.boost > 0 ? 10 : 0));
      const sp = el["dk-speed"];
      if (S._spd !== kmh) { S._spd = kmh; sp.innerHTML = kmh + "<span> km/h</span>"; }
      if (S._rank !== S.rank) { S._rank = S.rank; el["dk-pos"].innerHTML = S.rank + "<span>/5</span>"; }
      // item ring + hint
      const it = pl.item ? ITEM_BY_ID[pl.item] : null;
      if (S._itemId !== (pl.item || "")) {
        S._itemId = pl.item || "";
        showItemSlot();
        if (it) {
          el["dk-item-icon"].textContent = it.icon;
          el["dk-item-name"].textContent = it.name;
          el["dk-item-hint"].textContent = it.hint;
        }
      }
      if (it) {
        const frac = clamp(pl.itemTime / S.itemMax, 0, 1);
        el["dk-item-ring"].setAttribute("stroke-dashoffset", String(94.2 * (1 - frac)));
        el["dk-item-ring"].setAttribute("stroke", frac < 0.3 ? "#f64222" : "#18a88f");
      }
      // effects badges
      let fx = "";
      if (pl.boost > 0) fx += '<span class="dk-effect boost">🫖 TURBO <b>' + pl.boost.toFixed(1) + "s</b></span>";
      if (pl.immune > 0) fx += '<span class="dk-effect immunity">🧿 IMMUNE <b>' + pl.immune.toFixed(1) + "s</b></span>";
      if (pl.stun > 0) fx += '<span class="dk-effect slow">💫 STUNNED <b>' + pl.stun.toFixed(1) + "s</b></span>";
      if (fx !== S._fxHtml) { S._fxHtml = fx; el.effects.innerHTML = fx; }
    }
    updateObjective(false);
    drawMinimap();
  }

  /* ---------------- Minimap ---------------- */
  function drawMinimap() {
    if (!miniCtx) return;
    const c = miniCtx, mw = mini.w, mh = mini.h;
    c.setTransform(2, 0, 0, 2, 0, 0);
    c.clearRect(0, 0, mw, mh);
    c.fillStyle = "#f0bf35"; c.fillRect(0, 0, mw, mh);
    const sx = (mw - 10) / W, sy = (mh - 10) / H;
    const X = function (x) { return 5 + x * sx; }, Y = function (y) { return 5 + y * sy; };
    // buildings as compact blocks
    c.fillStyle = "rgba(21,20,27,.22)";
    for (let k = 0; k < S.buildings.length; k++) {
      const b = S.buildings[k];
      c.fillRect(X(b.x), Y(b.y), Math.max(2, b.w * sx), Math.max(2, b.h * sy));
    }
    // roads
    c.strokeStyle = "#fff9e7"; c.lineWidth = Math.max(4, RH * 2 * sx); c.lineCap = "butt";
    c.beginPath();
    for (let i = 0; i < COLS; i++) { c.moveTo(X(XS[i]), Y(0)); c.lineTo(X(XS[i]), Y(H)); }
    for (let j = 0; j < ROWS; j++) { c.moveTo(X(0), Y(YS[j])); c.lineTo(X(W), Y(YS[j])); }
    c.stroke();
    // center dashes
    c.strokeStyle = "rgba(21,20,27,.35)"; c.lineWidth = 0.8; c.setLineDash([2, 2]);
    c.beginPath();
    for (let i = 0; i < COLS; i++) { c.moveTo(X(XS[i]), Y(0)); c.lineTo(X(XS[i]), Y(H)); }
    for (let j = 0; j < ROWS; j++) { c.moveTo(X(0), Y(YS[j])); c.lineTo(X(W), Y(YS[j])); }
    c.stroke(); c.setLineDash([]);
    function drawRoute(pts, color, w) {
      if (!pts || pts.length < 2) return;
      c.strokeStyle = "#15141b"; c.lineWidth = w + 2.5; c.lineJoin = "round"; c.lineCap = "round";
      c.beginPath(); pts.forEach(function (p, i) { if (i) c.lineTo(X(p.x), Y(p.y)); else c.moveTo(X(p.x), Y(p.y)); }); c.stroke();
      c.strokeStyle = color; c.lineWidth = w;
      c.beginPath(); pts.forEach(function (p, i) { if (i) c.lineTo(X(p.x), Y(p.y)); else c.moveTo(X(p.x), Y(p.y)); }); c.stroke();
    }
    if (S.mode === "race") {
      drawRoute(S.routes.green, "#22c58b", 3.2);
      drawRoute(S.routes.yellow, "#ffd23f", 3.2);
      // drop marker
      c.fillStyle = "#22c58b"; c.strokeStyle = "#15141b"; c.lineWidth = 1.5;
      c.beginPath(); c.arc(X(S.dropX), Y(S.dropY), 4.6, 0, TAU); c.fill(); c.stroke();
      c.fillStyle = "#15141b"; c.fillRect(X(S.dropX) - 1, Y(S.dropY) - 1, 2, 2);
    }
    // parcel icon if free
    const P = S.parcel;
    if (P && P.free) {
      const px = X(P.x), py = Y(P.y), pr = 5.4 + Math.sin(performance.now() / 180) * 1.0;
      c.save(); c.translate(px, py); c.rotate(Math.PI / 4);
      c.fillStyle = "#ffc312"; c.strokeStyle = "#15141b"; c.lineWidth = 1.8;
      c.fillRect(-pr, -pr, pr * 2, pr * 2); c.strokeRect(-pr, -pr, pr * 2, pr * 2);
      c.restore();
    }
    // bots
    for (let i = 0; i < S.bots.length; i++) {
      const b = S.bots[i];
      c.fillStyle = b.color; c.strokeStyle = "#15141b"; c.lineWidth = 1.2;
      c.beginPath(); c.arc(X(b.x), Y(b.y), 3.4, 0, TAU); c.fill(); c.stroke();
      if (P && P.holder === b) { c.fillStyle = "#ffc312"; c.fillRect(X(b.x) - 2.3, Y(b.y) - 2.3, 4.6, 4.6); c.strokeRect(X(b.x) - 2.3, Y(b.y) - 2.3, 4.6, 4.6); }
    }
    // player arrow
    if (S.player) {
      const pl = S.player, x = X(pl.x), y = Y(pl.y);
      c.save(); c.translate(x, y); c.rotate(pl.angle + Math.PI / 2);
      c.fillStyle = "#f64222"; c.strokeStyle = "#15141b"; c.lineWidth = 1.6;
      c.beginPath(); c.moveTo(0, -7.4); c.lineTo(5.4, 5.6); c.lineTo(0, 2.6); c.lineTo(-5.4, 5.6); c.closePath(); c.fill(); c.stroke();
      c.restore();
    }
    // frame
    c.strokeStyle = "#15141b"; c.lineWidth = 2; c.strokeRect(1, 1, mw - 2, mh - 2);
  }

  /* ---------------- Menu rendering ---------------- */
  function setMenuVisible(v) { el.overlay.hidden = !v; }
  function itemHtml() {
    return ITEMS.map(function (it) {
      return '<div class="dk-item-row"><i>' + it.icon + '</i><span><b>' + it.name + '</b> — ' + it.hint.replace("Use: ", "") + '.</span></div>';
    }).join("");
  }
  function renderMenu() {
    const race = S.mode === "race";
    el["dk-mode-badge"].textContent = (race ? "RACE" : "DEATHMATCH") + " · 01";
    el["dk-menu-body"].innerHTML =
      '<div class="dk-menu-head"><div>' +
        '<span class="dk-kicker">GAME 01 · PARCEL CHAOS</span>' +
        '<h2>DELIVERY <em>KALESH</em></h2>' +
        '<p class="dk-menu-sub">One parcel. Mad riders. Full chaos. A whole city of traffic, four notorious riders and exactly zero chill. Grab the parcel, dodge everything, and become the reason the street is jammed.</p>' +
      '</div></div>' +
      '<div class="dk-mode-tabs" role="tablist" aria-label="Game mode">' +
        '<button class="dk-mode-tab' + (race ? " on" : "") + '" type="button" role="tab" aria-selected="' + race + '" data-dk-mode="race"><span>RACE</span><small>Grab the parcel &amp; deliver it first · 90s</small></button>' +
        '<button class="dk-mode-tab' + (!race ? " on" : "") + '" type="button" role="tab" aria-selected="' + !race + '" data-dk-mode="deathmatch"><span>DEATHMATCH</span><small>Hold the parcel the longest · 60s</small></button>' +
      '</div>' +
      (race
        ? '<div class="dk-brief">' +
            '<div class="dk-brief-item"><span>①</span><b>Follow yellow</b><small>Yellow route on the road and minimap leads to the parcel.</small></div>' +
            '<div class="dk-brief-item"><span>②</span><b>Follow green</b><small>Once you grab it, the green route leads to the drop point.</small></div>' +
            '<div class="dk-brief-item"><span>③</span><b>Punch first</b><small>Tap SPACE or F to knock a rival off and make them drop the parcel.</small></div>' +
          '</div>'
        : '<div class="dk-brief">' +
            '<div class="dk-brief-item"><span>①</span><b>Grab it</b><small>The parcel spawns somewhere in the city. Be the first to reach it.</small></div>' +
            '<div class="dk-brief-item"><span>②</span><b>Hold it</b><small>Every second with the parcel adds to your hold time. 60 seconds on the clock.</small></div>' +
            '<div class="dk-brief-item"><span>③</span><b>Survive</b><small>Rivals will chase and punch you. Use items and don\'t get cornered.</small></div>' +
          '</div>') +
      '<div class="dk-cta-row">' +
        '<button class="btn-poster red" type="button" data-dk-start>' + (race ? "Start the race →" : "Start deathmatch →") + '</button>' +
        '<button class="btn-poster" type="button" data-dk-home>Back to home</button>' +
      '</div>' +
      '<div class="dk-best-row">' +
        '<span>🏆 Race wins <b>' + stats.winsRace + '</b></span>' +
        '<span>⚡ Best delivery <b>' + (stats.bestTime ? A.fmtTime(stats.bestTime) : "—") + '</b></span>' +
        '<span>💣 DM wins <b>' + stats.winsDm + '</b></span>' +
        '<span>⏱ Longest hold <b>' + (stats.bestDm ? stats.bestDm.toFixed(1) + "s" : "—") + '</b></span>' +
        '<span>⭐ Best score <b>' + A.pad(stats.bestScore, 5) + '</b></span>' +
      '</div>' +
      '<details class="dk-how"><summary>Controls &amp; powerups</summary>' +
        '<div class="dk-key-grid">' +
          '<div class="dk-key-row"><kbd>W</kbd><kbd>↑</kbd> accelerate</div>' +
          '<div class="dk-key-row"><kbd>S</kbd><kbd>↓</kbd> brake / reverse</div>' +
          '<div class="dk-key-row"><kbd>A</kbd><kbd>D</kbd> / <kbd>←</kbd><kbd>→</kbd> steer</div>' +
          '<div class="dk-key-row"><kbd>SHIFT</kbd> drift (slide around corners)</div>' +
          '<div class="dk-key-row"><kbd>SPACE</kbd> use item, or punch if hands are empty</div>' +
          '<div class="dk-key-row"><kbd>F</kbd> always punch</div>' +
          '<div class="dk-key-row"><kbd>M</kbd> mute audio</div>' +
          '<div class="dk-key-row"><kbd>ESC</kbd> / <kbd>P</kbd> pause</div>' +
        '</div>' +
        '<div class="dk-item-list">' + itemHtml() + '</div>' +
        '<p class="dk-menu-sub" style="margin-top:10px;font-size:13px">On touch screens: left joystick to ride, 👊 to punch and 🎒 to use the item. Items expire if unused — ' + (race ? "5" : "3") + ' seconds in this mode. Boost and immunity also last ' + (race ? "5" : "3") + ' seconds. Traffic and hard wall crashes make you drop the parcel.</p>' +
      '</details>';
    setMenuVisible(true);
    el["dk-pause"].hidden = true;
  }
  function renderResults() {
    const r = S.result, pl = S.player;
    const place = r.place, win = place === 1;
    const isRace = S.mode === "race";
    const kicker = isRace ? (win ? "PARCEL DELIVERED" : "DELIVERY FAILED") : (win ? "PARCEL HELD LONGEST" : "PARCEL ROBBED");
    const titles = isRace
      ? (win ? 'KALESH <em>CHAMPION!</em>' : 'DELIVERY <em>DHOKA!</em>')
      : (win ? 'PARCEL <em>KING!</em>' : 'ROBBED <em>AGAIN!</em>');
    let sub;
    if (isRace) {
      sub = win ? "You punched, drifted and delivered like a certified gully legend. The parcel is safe. The street is not." :
        (r.reason === "timeout" ? "Time up! The parcel was still out there and the closest rider took the glory." : r.winnerName + " reached the drop point first. File a complaint with the local chaiwala.");
    } else {
      sub = win ? "You held that parcel like it was the last cutting chai in Mumbai. Nobody could pry it loose." :
        r.winnerName + " held the parcel longer. Shake it off, stretch those knuckles and go again.";
    }
    const stat = function (label, val, span) {
      return '<div class="dk-result-stat"><small>' + label + '</small><b>' + val + (span ? '<span>' + span + '</span>' : '') + '</b></div>';
    };
    let statsHtml;
    if (isRace) {
      statsHtml = stat("Time", r.time.toFixed(1), "s") + stat("Position", PLACE_NAMES[place - 1], "") + stat("Punches", S.stats.punches, "") + stat("Score", A.pad(r.score, 4), "");
    } else {
      statsHtml = stat("Hold time", r.hold.toFixed(1), "s") + stat("Position", PLACE_NAMES[place - 1], "") + stat("Punches", S.stats.punches, "") + stat("Score", A.pad(r.score, 4), "");
    }
    el["dk-menu-body"].innerHTML =
      '<div class="dk-result-head">' +
        '<div class="dk-result-place ' + (win ? "win" : "lose") + '">' + place + '</div>' +
        '<span class="dk-kicker">' + kicker + '</span>' +
        '<h2>' + titles + '</h2>' +
        '<p>' + sub + '</p>' +
      '</div>' +
      '<div class="dk-result-stats">' + statsHtml + '</div>' +
      (r.newBest ? '<div class="dk-result-line">🎉 <b>New personal best!</b> ' + (isRace && win ? "Fastest delivery: " + r.time.toFixed(1) + "s." : !isRace ? "Longest hold: " + r.hold.toFixed(1) + "s." : "Highest score: " + A.pad(r.score, 4) + ".") + '</div>' : '') +
      (isRace && r.prize ? '<div class="dk-result-line">' + r.prize + '</div>' : '') +
      '<div class="dk-cta-row">' +
        '<button class="btn-poster red" type="button" data-dk-again>Run it back →</button>' +
        (isRace ? '<button class="btn-poster" type="button" data-dk-mode="deathmatch">Try deathmatch</button>' : '<button class="btn-poster" type="button" data-dk-mode="race">Try race mode</button>') +
        '<button class="btn-poster ink" type="button" data-dk-home>Home</button>' +
      '</div>';
    setMenuVisible(true);
  }

  /* ---------------- Countdown / flow ---------------- */
  function startRun(mode) {
    if (window.ArcadeAudio) { window.ArcadeAudio.unlock(); window.ArcadeAudio.sfx("go"); }
    resetRun(mode || S.mode);
    S.state = "countdown"; S.countdown = 3.6; S.lastCount = 4;
    el["dk-countdown"].hidden = false;
    const cEl = el["dk-countdown"].querySelector("span") || el["dk-countdown"];
    cEl.textContent = "3";
    el["dk-menu-body"].innerHTML = "";
    setMenuVisible(false);
    showItemSlot(); el.effects.innerHTML = "";
    S._itemId = undefined; S._fxHtml = undefined;
    updateHud(true);
  }
  function pauseGame(reason) {
    if (S.state !== "play" && S.state !== "countdown") return;
    S.pauseReason = reason || "user";
    S._prevState = S.state;
    S.state = "paused";
    el["dk-pause"].hidden = false;
    if (window.ArcadeAudio) { window.ArcadeAudio.setEngine(false); window.ArcadeAudio.stopMusic(); window.ArcadeAudio.sfx("back"); }
    clearKeys();
  }
  function resumeGame() {
    if (S.state !== "paused") return;
    S.state = S._prevState || "play";
    el["dk-pause"].hidden = true;
    if (window.ArcadeAudio) {
      window.ArcadeAudio.sfx("click");
      if (S.state === "play") window.ArcadeAudio.startMusic("delivery");
    }
    S.last = performance.now();
  }
  function close() {
    S.state = "closed"; S.running = false;
    if (S.raf) cancelAnimationFrame(S.raf); S.raf = 0;
    el["dk-pause"].hidden = true;
    setMenuVisible(false);
    clearKeys();
    if (window.ArcadeAudio) window.ArcadeAudio.stopAll();
  }
  function setupMenuScene() {
    // Fresh background city every time the game is opened from the home screen.
    S.mode = "race"; S.itemMax = 5; S.effectMax = 5;
    S.state = "menu"; S.result = null; S.elapsed = 0; S.timeLeft = 90;
    pickLayout();
    const p = nodePos(S.startNode), pp = nodePos(S.pickNode);
    const pl = makeEntity(p.x, p.y, Math.atan2(pp.y - p.y, pp.x - p.x)); pl.isPlayer = true; pl.color = "#f64222"; pl.helmet = "#ffc312"; pl.item = null; pl.itemTime = 0; pl.boost = 0; pl.immune = 0; pl.holdTime = 0; pl.isMenuIdle = true;
    S.player = pl; S.bots = []; S.parcel = { x: pp.x, y: pp.y, free: true, holder: null, cooldown: 0, version: 1, noGrab: null, noGrabTimer: 0, bob: 0 };
    S.dropX = S.dropNode ? nodePos(S.dropNode).x : pp.x; S.dropY = S.dropNode ? nodePos(S.dropNode).y : pp.y;
    S.traffic = spawnTraffic(); S.crates = spawnCrates(); S.routes = { yellow: null, green: null };
    S.particles = []; S.floats = []; S.rings = [];
    S.shake = 0; S.flash = 0; S.stats = { punches: 0, hits: 0, items: 0, crashes: 0 };
    S.zoom = S.menuZoom; S.camX = W / 2; S.camY = H / 2;
    S._itemId = undefined; S._fxHtml = undefined; S._rank = undefined; S._spd = undefined;
    if (el["dk-countdown"]) el["dk-countdown"].hidden = true;
    if (el["dk-position-pop"]) el["dk-position-pop"].hidden = true;
    if (el.toast) { el.toast.className = "dk-toast"; el.toast.textContent = ""; }
  }
  function open() {
    if (!S.built) buildWorld();
    resize();
    S.running = true; S.last = performance.now();
    setupMenuScene();
    showItemSlot(); el.effects.innerHTML = "";
    renderMenu();
    if (window.ArcadeAudio) window.ArcadeAudio.sfx("click");
    if (S.raf) cancelAnimationFrame(S.raf);
    loop(performance.now());
  }
  function autoPause() { if (S.state === "play" || S.state === "countdown") pauseGame("auto"); }

  /* ---------------- Input ---------------- */
  function clearKeys() { S.keys = {}; S.joy.active = false; S.joy.x = 0; S.joy.y = 0; if (el["dk-joy-knob"]) el["dk-joy-knob"].style.transform = ""; }
  const KEYMAP = {
    ArrowUp: "up", KeyW: "up", ArrowDown: "down", KeyS: "down", ArrowLeft: "left", KeyA: "left", ArrowRight: "right", KeyD: "right",
    ShiftLeft: "drift", ShiftRight: "drift"
  };
  function onKeyDown(e) {
    if (!document.getElementById("delivery").classList.contains("active")) return;
    const tag = (e.target && e.target.tagName) || "";
    if (tag === "INPUT" || tag === "TEXTAREA") return;
    if (e.code === "Escape" || e.code === "KeyP") {
      e.preventDefault();
      if (S.state === "play" || S.state === "countdown") pauseGame("user");
      else if (S.state === "paused") resumeGame();
      else if (S.state === "menu" || S.state === "over") { if (window.ArcadeNav) window.ArcadeNav.show("home"); }
      return;
    }
    if (e.code === "KeyM") { if (window.ArcadeAudio) { window.ArcadeAudio.toggleMuted(); A.muteIcons(); } return; }
    if (S.state === "menu") {
      if (e.code === "Enter" && !e.repeat) { e.preventDefault(); startRun(S.mode); }
      return;
    }
    if (S.state === "over") {
      if ((e.code === "Enter" || e.code === "KeyR") && !e.repeat) { e.preventDefault(); startRun(S.mode); }
      return;
    }
    if (S.state === "paused") return;
    const k = KEYMAP[e.code];
    if (k) { S.keys[k] = true; e.preventDefault(); }
    if (e.repeat) return;
    if (e.code === "Space") { e.preventDefault(); if (S.state === "play") useItemOrPunch(); }
    else if (e.code === "KeyF") { e.preventDefault(); if (S.state === "play") { punch(); } }
    else if (e.code === "KeyC") { /* camera cycle is a no-op here; zoom adapts automatically */ }
  }
  function onKeyUp(e) {
    const k = KEYMAP[e.code];
    if (k) S.keys[k] = false;
  }
  window.addEventListener("keydown", onKeyDown);
  window.addEventListener("keyup", onKeyUp);
  window.addEventListener("blur", function () { clearKeys(); });

  function setupTouch() {
    const joy = el["dk-joystick"], knob = el["dk-joy-knob"];
    if (!joy) return;
    const R = 40;
    function move(e) {
      if (!S.joy.active || e.pointerId !== S.joy.id) return;
      const r = joy.getBoundingClientRect();
      let dx = e.clientX - (r.left + r.width / 2), dy = e.clientY - (r.top + r.height / 2);
      const len = Math.hypot(dx, dy);
      if (len > R) { dx = dx / len * R; dy = dy / len * R; }
      S.joy.x = dx / R; S.joy.y = dy / R;
      knob.style.transform = "translate(" + dx + "px," + dy + "px)";
    }
    joy.addEventListener("pointerdown", function (e) {
      e.preventDefault(); S.joy.active = true; S.joy.id = e.pointerId;
      try { joy.setPointerCapture(e.pointerId); } catch (err) { /* ignore */ }
      move(e);
    });
    joy.addEventListener("pointermove", move);
    const end = function (e) {
      if (e.pointerId !== S.joy.id) return;
      S.joy.active = false; S.joy.id = null; S.joy.x = 0; S.joy.y = 0; knob.style.transform = "";
    };
    joy.addEventListener("pointerup", end);
    joy.addEventListener("pointercancel", end);
    const tap = function (id, fn) {
      const b = el[id]; if (!b) return;
      b.addEventListener("pointerdown", function (e) { e.preventDefault(); if (S.state === "play") fn(); });
    };
    tap("dk-touch-punch", function () { punch(); });
    tap("dk-touch-item", function () { useItemOrPunch(true); });
  }

  // Buttons
  el["dk-back"].addEventListener("click", function () { if (window.ArcadeAudio) window.ArcadeAudio.sfx("back"); if (window.ArcadeNav) window.ArcadeNav.show("home"); });
  el["dk-mute"].addEventListener("click", function () { if (window.ArcadeAudio) { window.ArcadeAudio.unlock(); window.ArcadeAudio.toggleMuted(); A.muteIcons(); } });
  el.pauseBtn.addEventListener("click", function () { if (S.state === "play" || S.state === "countdown") pauseGame("user"); else if (S.state === "paused") resumeGame(); });
  el["dk-resume"].addEventListener("click", resumeGame);
  el["dk-restart"].addEventListener("click", function () { startRun(S.mode); });
  el["dk-quit"].addEventListener("click", function () { if (window.ArcadeNav) window.ArcadeNav.show("home"); });
  el["dk-menu-body"].addEventListener("click", function (e) {
    const t = e.target.closest("[data-dk-mode],[data-dk-start],[data-dk-home],[data-dk-again]");
    if (!t) return;
    if (window.ArcadeAudio) window.ArcadeAudio.sfx("click");
    if (t.dataset.dkMode) {
      S.mode = t.dataset.dkMode;
      if (S.state === "over" || S.state === "menu") { renderMenu(); }
      else { startRun(S.mode); }
    } else if (t.hasAttribute("data-dk-start")) startRun(S.mode);
    else if (t.hasAttribute("data-dk-again")) startRun(S.mode);
    else if (t.hasAttribute("data-dk-home")) { if (window.ArcadeNav) window.ArcadeNav.show("home"); }
  });

  /* ---------------- Resize ---------------- */
  function resize() {
    const cv = el["dk-canvas"]; if (!cv) return;
    const cw = cv.clientWidth || window.innerWidth, ch = cv.clientHeight || window.innerHeight;
    dpr = Math.min(2, window.devicePixelRatio || 1);
    S.cw = cw; S.ch = ch; S.dpr = dpr;
    cv.width = Math.round(cw * dpr); cv.height = Math.round(ch * dpr);
    ctx = cv.getContext("2d");
    S.zoom = baseZoom(); S.menuZoom = baseZoom() * 0.62;
    const mc = el["dk-minimap"];
    if (mc) { mc.width = mini.w * 2; mc.height = mini.h * 2; miniCtx = mc.getContext("2d"); }
    makeDotPattern();
  }
  window.addEventListener("resize", function () { if (document.getElementById("delivery").classList.contains("active")) resize(); });

  /* ============================================================
     GAMEPLAY — parcel, combat, items, results
     ============================================================ */
  function dropParcel(victim, byCrash, cause) {
    const P = S.parcel;
    if (!P || P.holder !== victim) return;
    P.holder = null; P.free = true; P.cooldown = 0.7; P.noGrab = victim; P.noGrabTimer = 1.25; P.version++;
    const np = nodePos(nearestNode(victim.x, victim.y));
    P.x = np.x; P.y = np.y; P.bob = 0;
    S.routeTimer = 0; rebuildRoutes(true);
    if (window.ArcadeAudio) window.ArcadeAudio.sfx("drop");
    if (victim === S.player) { toast("PARCEL DROPPED!", "red"); A.vibrate(55); }
    else if (cause === "player") toast("PARCEL LOOSE — GRAB IT!", "green");
    updateObjective(true);
  }
  function pickupParcel(ent) {
    const P = S.parcel;
    P.free = false; P.holder = ent; P.cooldown = 0; P.version++; P.noGrab = null; P.noGrabTimer = 0;
    if (window.ArcadeAudio) window.ArcadeAudio.sfx("pickup");
    burst(ent.x, ent.y, ["#ffc312", "#fff9e7", "#f64222"], 12, 190);
    if (ent === S.player) {
      toast("PARCEL ON BOARD — RUN!", "green"); floatText(ent.x, ent.y - 26, "+25", "#ffc312", 22); A.vibrate(20);
    } else {
      toast(ent.name.toUpperCase() + " HAS THE PARCEL!", "red");
    }
    S.routeTimer = 0; rebuildRoutes(true); updateObjective(true);
  }
  function computeStandings() {
    const P = S.parcel, list = [S.player].concat(S.bots).filter(Boolean);
    if (S.mode === "deathmatch") {
      return list.slice().sort(function (a, b) { return (b.holdTime - a.holdTime) || (a === S.player ? -1 : 1); });
    }
    if (P.holder) {
      const h = P.holder;
      const rest = list.filter(function (e) { return e !== h; }).sort(function (a, b) {
        return dist(a.x, a.y, P.x, P.y) - dist(b.x, b.y, P.x, P.y);
      });
      return [h].concat(rest);
    }
    return list.slice().sort(function (a, b) { return dist(a.x, a.y, P.x, P.y) - dist(b.x, b.y, P.x, P.y); });
  }
  function hardCrash(pl, sx, sy) {
    pl.crashCd = 1.0; pl.stun = Math.max(pl.stun, 0.32);
    S.stats.crashes++;
    S.shake = Math.max(S.shake, 11); S.flash = 0.34; S.flashColor = "246,66,34"; S.flashX = sx != null ? sx : pl.x; S.flashY = sy != null ? sy : pl.y;
    if (window.ArcadeAudio) window.ArcadeAudio.sfx("crash");
    A.vibrate(50);
    burst(pl.x, pl.y, ["#ffc312", "#fff9e7", "#f64222", "#15141b"], 12, 260);
    floatText(pl.x, pl.y - 26, "DHADAAM!", "#fff9e7", 24);
    if (S.parcel.holder === pl) dropParcel(pl, true);
  }
  function hitBot(b) {
    const pl = S.player, ang = Math.atan2(b.y - pl.y, b.x - pl.x);
    b.stun = 1.45; b.kvx = Math.cos(ang) * 270; b.kvy = Math.sin(ang) * 270; b.hitFlash = 0.3; b.speed *= 0.2; b.punchCd = Math.max(b.punchCd, 0.7);
    pl.punchCd = 0.46; pl.punchAnim = 0.22;
    S.stats.punches++;
    S.shake = Math.max(S.shake, 7);
    if (window.ArcadeAudio) window.ArcadeAudio.sfx("punch");
    A.vibrate(25);
    burst(b.x, b.y, ["#ffc312", "#fff9e7", "#f64222", "#15141b"], 11, 250);
    floatText(b.x, b.y - 26, "+100 PUNCH!", "#ffc312", 22);
    if (S.parcel.holder === b) dropParcel(b, false, "player");
  }
  function punch() {
    const pl = S.player;
    if (S.state !== "play" || !pl || pl.stun > 0 || pl.punchCd > 0) return;
    pl.punchCd = 0.42; pl.punchAnim = 0.22;
    let best = null, bd = 1e9;
    for (let i = 0; i < S.bots.length; i++) {
      const b = S.bots[i];
      const d = dist(pl.x, pl.y, b.x, b.y);
      if (d > 76) continue;
      const diff = Math.abs(A.angleDiff(pl.angle, Math.atan2(b.y - pl.y, b.x - pl.x)));
      if (diff < 1.1 || d < 44) { if (d < bd) { bd = d; best = b; } }
    }
    if (best) hitBot(best);
    else if (window.ArcadeAudio) window.ArcadeAudio.sfx("hover");
  }
  function useItemOrPunch(itemBtn) {
    const pl = S.player;
    if (S.state !== "play" || !pl) return;
    if (pl.item) { if (pl.stun <= 0) useItem(); return; }
    if (!itemBtn) punch();
    else punch();
  }
  function stunBotFromItem(b, fx, fy, dur, mult) {
    const ang = Math.atan2(b.y - fy, b.x - fx);
    b.stun = dur; b.kvx = Math.cos(ang) * 420 * mult; b.kvy = Math.sin(ang) * 420 * mult; b.hitFlash = 0.32; b.speed = 0; b.punchCd = Math.max(b.punchCd, 0.9);
    if (S.parcel.holder === b) dropParcel(b, false, "item");
  }
  function useItem() {
    const pl = S.player, it = pl.item;
    if (!it) { punch(); return; }
    pl.item = null; pl.itemTime = 0; S._itemId = undefined; showItemSlot();
    S.stats.items++;
    const fx = S.effectMax;
    if (window.ArcadeAudio) window.ArcadeAudio.unlock();
    if (it === "chai") {
      pl.boost = fx; pl.speed = Math.max(pl.speed, pl.baseMax * 0.8);
      if (window.ArcadeAudio) window.ArcadeAudio.sfx("boost");
      S.shake = Math.max(S.shake, 5);
      toast("🫖 CUTTING CHAI — TURBO!", "green"); floatText(pl.x, pl.y - 30, "TURBO!", "#ffc312", 26);
      burst(pl.x, pl.y, ["#ffc312", "#ff7a2f", "#fff9e7"], 14, 220, "flame"); A.vibrate(20);
    } else if (it === "baba") {
      pl.immune = fx;
      if (window.ArcadeAudio) window.ArcadeAudio.sfx("shield");
      toast("🧿 TRAFFIC BABA — IMMUNE!", ""); floatText(pl.x, pl.y - 30, "IMMUNE!", "#8ad8ff", 25);
      burst(pl.x, pl.y, ["#8ad8ff", "#2449d8", "#fff9e7"], 16, 200);
    } else if (it === "pichkari") {
      if (window.ArcadeAudio) { window.ArcadeAudio.sfx("power"); }
      S.shake = Math.max(S.shake, 7);
      toast("💦 PICHKARI BLAST!", "green"); floatText(pl.x, pl.y - 30, "SPLASH!", "#8ad8ff", 26);
      let hit = 0;
      for (let i = 0; i < S.bots.length; i++) {
        const b = S.bots[i], d = dist(pl.x, pl.y, b.x, b.y);
        if (d > 360) continue;
        const diff = Math.abs(A.angleDiff(pl.angle, Math.atan2(b.y - pl.y, b.x - pl.x)));
        if (diff < 1.05 || d < 80) { stunBotFromItem(b, pl.x, pl.y, 1.9, 1.05); hit++; burst(b.x, b.y, ["#8ad8ff", "#d8f3ff", "#3fa9f5"], 14, 240); }
      }
      // water jet particles in front
      for (let k = 0; k < 26; k++) {
        const a = pl.angle + rand(-0.34, 0.34), v = rand(260, 620);
        S.particles.push({ x: pl.x + Math.cos(pl.angle) * 20, y: pl.y + Math.sin(pl.angle) * 20, vx: Math.cos(a) * v, vy: Math.sin(a) * v, life: rand(0.22, 0.5), max: 0.5, size: rand(3, 7), color: choice(["#8ad8ff", "#d8f3ff", "#3fa9f5", "#ffffff"]), kind: "dot", rot: 0, vr: 0 });
      }
      floatText(pl.x + Math.cos(pl.angle) * 120, pl.y + Math.sin(pl.angle) * 120 - 20, hit ? hit + " SOAKED!" : "SPLASH!", "#8ad8ff", 22);
    } else if (it === "sutli") {
      if (window.ArcadeAudio) window.ArcadeAudio.sfx("explode");
      S.shake = Math.max(S.shake, 16); S.flash = 0.3; S.flashColor = "255,195,18";
      toast("💣 SUTLI BOMB — DHAMAAL!", "red"); floatText(pl.x, pl.y - 34, "DHAMAAL!", "#ffc312", 30);
      burst(pl.x, pl.y, ["#ffc312", "#f64222", "#fff9e7", "#ff7a2f", "#15141b"], 34, 420, "flame");
      let hit = 0;
      for (let i = 0; i < S.bots.length; i++) {
        const b = S.bots[i], d = dist(pl.x, pl.y, b.x, b.y);
        if (d < 290) { stunBotFromItem(b, pl.x, pl.y, 2.25, 1.2); hit++; burst(b.x, b.y, ["#ffc312", "#f64222", "#fff9e7"], 12, 260); }
      }
      // shock ring
      S.rings.push({ x: pl.x, y: pl.y, r: 12, maxR: 290, life: 0.45, max: 0.45, color: "#ffc312" });
      A.vibrate(70);
    }
    updateObjective(true);
  }
  function recordResult(r) {
    S.result = r;
    S.state = "over";
    const isRace = S.mode === "race";
    let newBest = false;
    stats.punches += S.stats.punches; stats.items += S.stats.items;
    if (isRace) {
      stats.races++;
      if (r.place === 1) stats.winsRace++;
      if (r.place === 1 && (stats.bestTime == null || r.time < stats.bestTime)) { stats.bestTime = Math.round(r.time * 10) / 10; newBest = true; }
    } else {
      stats.dms++;
      if (r.place === 1) stats.winsDm++;
      if (r.hold > (stats.bestDm || 0)) { stats.bestDm = Math.round(r.hold * 10) / 10; newBest = true; }
    }
    if (r.score > (stats.bestScore || 0)) { stats.bestScore = r.score; if (!newBest) r.scoreBest = true; else r.scoreBest = true; }
    r.newBest = newBest;
    saveStats();
    if (window.ArcadeAudio) { window.ArcadeAudio.setEngine(false); window.ArcadeAudio.stopMusic(); window.ArcadeAudio.sfx(r.place === 1 ? "win" : "lose"); }
    renderResults();
    clearKeys();
    updateHud(true);
  }
  function finishRace(winner, reason) {
    if (S.state !== "play") return;
    const pl = S.player, isWin = winner === pl;
    let place;
    if (isWin) place = 1;
    else {
      // winner (bot) is 1st; everyone else ranked by closeness to the parcel
      const others = S.bots.filter(function (b) { return b !== winner; }).concat([pl]);
      others.sort(function (a, b) { return dist(a.x, a.y, S.parcel.x, S.parcel.y) - dist(b.x, b.y, S.parcel.x, S.parcel.y); });
      place = others.indexOf(pl) + 2;
    }
    const time = Math.min(S.elapsed, S.mode === "race" ? 90 : S.elapsed);
    let score = S.stats.punches * 90 + S.stats.items * 50;
    if (isWin) score += 1200 + Math.round(S.timeLeft * 18);
    if (reason === "timeout") score = Math.round(score * 0.6);
    const r = {
      place: place, time: time, score: score, reason: reason || "delivered",
      winnerName: winner ? (isWin ? "You" : winner.name) : "Nobody", hold: 0
    };
    if (isWin) r.prize = "Delivery bonus: <b>+1,200</b> · time bonus: <b>+" + Math.round(S.timeLeft * 18) + "</b> · punches: <b>+" + (S.stats.punches * 90) + "</b>";
    updateObjective(true);
    recordResult(r);
  }
  function finishTimeout() {
    if (S.state !== "play") return;
    if (S.mode === "race") {
      const P = S.parcel;
      let winner = P.holder;
      if (!winner) {
        const list = [S.player].concat(S.bots);
        list.sort(function (a, b) { return dist(a.x, a.y, P.x, P.y) - dist(b.x, b.y, P.x, P.y); });
        winner = list[0];
      }
      // if the closest is a bot while nobody holds, mark as timeout; if player is closest, player wins on time.
      finishRace(winner, "timeout");
    } else {
      const pl = S.player;
      const order = computeStandings();
      const place = order.indexOf(pl) + 1;
      const win = place === 1;
      const winner = order[0];
      const hold = pl.holdTime;
      const score = Math.round(hold * 12) + S.stats.punches * 80 + S.stats.items * 40 + (win ? 500 : 0);
      recordResult({ place: place, time: S.elapsed, score: score, reason: "timeout", winnerName: winner === pl ? "You" : winner.name, hold: hold, prize: "" });
    }
  }

  /* ============================================================
     GAMEPLAY — AI, physics, traffic, pickups
     ============================================================ */
  function botPunch(attacker, victim) {
    const P = S.parcel;
    attacker.punchCd = rand(1.5, 2.25); attacker.punchAnim = 0.22;
    const ang = Math.atan2(victim.y - attacker.y, victim.x - attacker.x);
    if (victim.isPlayer) {
      const pl = victim;
      if (pl.immune > 0) {
        if (window.ArcadeAudio) window.ArcadeAudio.sfx("hit");
        burst(pl.x + Math.cos(ang + Math.PI) * 20, pl.y + Math.sin(ang + Math.PI) * 20, ["#8ad8ff", "#ffffff"], 7, 160);
        floatText(pl.x, pl.y - 28, "BLOCKED!", "#8ad8ff", 20);
        return;
      }
      pl.stun = Math.max(pl.stun, 0.82);
      pl.kvx = Math.cos(ang) * 320; pl.kvy = Math.sin(ang) * 320;
      pl.speed *= 0.25; pl.hitFlash = 0.3;
      S.stats.hits++;
      S.shake = Math.max(S.shake, 11); S.flash = 0.36; S.flashColor = "246,66,34"; S.flashX = pl.x; S.flashY = pl.y;
      if (window.ArcadeAudio) window.ArcadeAudio.sfx("hit");
      A.vibrate(70);
      burst(pl.x, pl.y, ["#ffc312", "#f64222", "#fff9e7"], 12, 280);
      floatText(pl.x, pl.y - 28, "PUNCHED!", "#ff8a7a", 24);
      if (P.holder === pl) dropParcel(pl, false, "bot");
      else toast("PUNCHED BY " + attacker.name.toUpperCase() + "!", "red");
    } else {
      victim.stun = 1.3; victim.kvx = Math.cos(ang) * 250; victim.kvy = Math.sin(ang) * 250; victim.hitFlash = 0.3; victim.speed *= 0.2;
      burst(victim.x, victim.y, ["#ffc312", "#fff9e7", "#f64222"], 8, 210);
      if (window.ArcadeAudio) window.ArcadeAudio.sfx("punch");
      if (P.holder === victim) dropParcel(victim, false, "bot");
    }
  }
  function updateBot(b, dt) {
    const P = S.parcel, holder = P.holder, pl = S.player;
    if (b.punchCd > 0) b.punchCd -= dt;
    if (b.punchAnim > 0) b.punchAnim -= dt;
    if (b.hitFlash > 0) b.hitFlash -= dt;
    if (b.stun > 0) {
      b.stun -= dt;
      b.x += b.kvx * dt; b.y += b.kvy * dt;
      const k = Math.exp(-4.5 * dt); b.kvx *= k; b.kvy *= k;
      b.x = clamp(b.x, 26, W - 26); b.y = clamp(b.y, 26, H - 26);
      b.speed = 0; b.vx = 0; b.vy = 0;
      b.angle += Math.sin(b.stun * 18) * 0.06;
      if (b.stun <= 0) { b.kvx = 0; b.kvy = 0; }
      return;
    }
    let mode, dynamic = false;
    if (holder === b) mode = "deliver";
    else if (P.free) mode = "fetch";
    else { mode = "chase"; dynamic = true; }

    if (mode === "deliver") {
      if (b.pathKey !== "deliver") {
        b.path = pathPoints(astar(nearestNode(b.x, b.y), S.dropNode), S.dropX, S.dropY);
        b.pi = 0; b.pathKey = "deliver"; b.pathTimer = 999;
      }
    } else if (mode === "fetch") {
      b.pathTimer -= dt;
      const key = "fetch" + P.version;
      if (b.pathKey !== key || b.pathTimer <= 0) {
        b.path = pathPoints(astar(nearestNode(b.x, b.y), nearestNode(P.x, P.y)), P.x, P.y);
        b.pi = 0; b.pathKey = key; b.pathTimer = 2.2;
      }
    } else {
      b.pathTimer -= dt;
      const hkey = holder.isPlayer ? "p" : "b" + holder.idx;
      if (b.pathKey !== "chase" || b.chaseId !== hkey || b.pathTimer <= 0 || !b.path.length) {
        b.path = pathPoints(astar(nearestNode(b.x, b.y), nearestNode(holder.x, holder.y)), holder.x, holder.y);
        b.pi = 0; b.pathKey = "chase"; b.chaseId = hkey; b.pathTimer = 0.42;
      } else {
        // keep the last point glued to the moving holder
        b.path[b.path.length - 1].x = holder.x; b.path[b.path.length - 1].y = holder.y;
      }
    }
    // Advance along the path
    if (!b.path || !b.path.length) { const p = nodePos(nearestNode(b.x, b.y)); b.path = [{ x: p.x, y: p.y }]; b.pi = 0; }
    while (b.pi < b.path.length - 1 && dist(b.x, b.y, b.path[b.pi].x, b.path[b.pi].y) < 17) b.pi++;
    let tx = b.path[b.pi].x, ty = b.path[b.pi].y;
    if (mode === "chase" && b.pi >= b.path.length - 1) { tx = holder.x; ty = holder.y; }
    if (mode === "fetch") { tx = P.x; ty = P.y; }
    if (mode === "deliver") { tx = S.dropX; ty = S.dropY; }
    const dx = tx - b.x, dy = ty - b.y, dd = Math.hypot(dx, dy);
    if (dd > 0.01) {
      const desired = Math.atan2(dy, dx), diff = A.angleDiff(b.angle, desired);
      b.angle += clamp(diff, -7.4 * dt, 7.4 * dt);
    }
    let targetSpeed = b.baseMax;
    if (mode === "deliver") targetSpeed *= 0.985;
    else if (mode === "chase") {
      const dh = dist(b.x, b.y, holder.x, holder.y);
      targetSpeed *= clamp(1 + (dh - 250) / 1500, 0.95, 1.15);
    }
    if (S.mode === "race") {
      // Gentle rubber-band so races stay spicy but fair.
      let toObjB, toObjP;
      if (mode === "deliver") toObjB = dist(b.x, b.y, S.dropX, S.dropY);
      else if (mode === "fetch") toObjB = dist(b.x, b.y, P.x, P.y);
      else toObjB = dist(b.x, b.y, holder.x, holder.y);
      if (holder === pl) toObjP = dist(pl.x, pl.y, S.dropX, S.dropY);
      else if (P.free) toObjP = dist(pl.x, pl.y, P.x, P.y);
      else toObjP = dist(pl.x, pl.y, holder.x, holder.y);
      if (mode === "deliver") targetSpeed *= clamp(1 + (toObjP - toObjB) / 2600, 0.93, 1.07);
      else if (mode === "fetch") targetSpeed *= clamp(1 + (toObjP - toObjB) / 2400, 0.95, 1.09);
      else targetSpeed *= clamp(1 + (toObjB - 180) / 520, 0.98, 1.14);
    }
    b.speed = lerp(b.speed, targetSpeed, 1 - Math.exp(-5.5 * dt));
    b.vx = Math.cos(b.angle) * b.speed; b.vy = Math.sin(b.angle) * b.speed;
    b.x += b.vx * dt; b.y += b.vy * dt;
    b.x = clamp(b.x, 26, W - 26); b.y = clamp(b.y, 26, H - 26);
    b.wob += dt * 9;
    // Punch the holder when close enough
    if (mode === "chase" && b.punchCd <= 0 && holder && holder !== b) {
      const d = dist(b.x, b.y, holder.x, holder.y);
      if (d < 52) botPunch(b, holder);
    }
  }
  function collidePlayerWorld(pl) {
    let collided = false, impact = 0;
    const r = 15;
    for (let i = 0; i < S.buildings.length; i++) {
      const b = S.buildings[i];
      if (pl.x + r < b.x || pl.x - r > b.x + b.w || pl.y + r < b.y || pl.y - r > b.y + b.h) continue;
      const cx = clamp(pl.x, b.x, b.x + b.w), cy = clamp(pl.y, b.y, b.y + b.h);
      let dx = pl.x - cx, dy = pl.y - cy, d2 = dx * dx + dy * dy, ux, uy, pen;
      if (d2 > 0.0001) {
        const d = Math.sqrt(d2); ux = dx / d; uy = dy / d; pen = r - d;
      } else {
        const left = pl.x - b.x, right = b.x + b.w - pl.x, top = pl.y - b.y, bottom = b.y + b.h - pl.y;
        const m = Math.min(left, right, top, bottom);
        if (m === left) { ux = -1; uy = 0; pen = left + r; }
        else if (m === right) { ux = 1; uy = 0; pen = right + r; }
        else if (m === top) { ux = 0; uy = -1; pen = top + r; }
        else { ux = 0; uy = 1; pen = bottom + r; }
      }
      pl.x += ux * pen; pl.y += uy * pen;
      const vn = pl.vx * ux + pl.vy * uy;
      if (vn < 0) {
        const imp = -vn;
        if (imp > impact) impact = imp;
        pl.vx -= 1.16 * vn * ux; pl.vy -= 1.16 * vn * uy;
        collided = true;
      }
    }
    const pad = 25;
    if (pl.x < pad) { pl.x = pad; if (pl.vx < 0) pl.vx = 0; }
    if (pl.x > W - pad) { pl.x = W - pad; if (pl.vx > 0) pl.vx = 0; }
    if (pl.y < pad) { pl.y = pad; if (pl.vy < 0) pl.vy = 0; }
    if (pl.y > H - pad) { pl.y = H - pad; if (pl.vy > 0) pl.vy = 0; }
    if (collided) {
      if (impact > 135 && pl.crashCd <= 0) { hardCrash(pl); pl.vx = 0; pl.vy = 0; pl.speed = 0; }
      else {
        pl.speed *= 0.88;
        if (impact > 45) {
          S.shake = Math.max(S.shake, 4);
          if (pl.crashCd <= 0) { if (window.ArcadeAudio) window.ArcadeAudio.sfx("hit"); pl.crashCd = 0.28; }
        }
      }
    }
  }
  function updatePlayer(dt) {
    const pl = S.player, P = S.parcel;
    if (pl.boost > 0) pl.boost = Math.max(0, pl.boost - dt);
    if (pl.immune > 0) pl.immune = Math.max(0, pl.immune - dt);
    if (pl.punchCd > 0) pl.punchCd -= dt;
    if (pl.punchAnim > 0) pl.punchAnim -= dt;
    if (pl.crashCd > 0) pl.crashCd -= dt;
    if (pl.hitFlash > 0) pl.hitFlash -= dt;
    if (pl.item) {
      pl.itemTime -= dt;
      if (pl.itemTime <= 0) {
        pl.item = null; pl.itemTime = 0; S._itemId = undefined; showItemSlot();
        toast("ITEM EXPIRED — SHOULD'VE USED IT!", "red");
        updateObjective(true);
      }
    }
    if (pl.stun > 0) {
      pl.stun -= dt;
      pl.x += pl.kvx * dt; pl.y += pl.kvy * dt;
      const k = Math.exp(-4.5 * dt); pl.kvx *= k; pl.kvy *= k;
      pl.vx *= Math.exp(-6 * dt); pl.vy *= Math.exp(-6 * dt);
      pl.speed *= Math.exp(-5 * dt);
      collidePlayerWorld(pl);
      if (pl.stun <= 0) { pl.kvx = 0; pl.kvy = 0; }
      return;
    }
    const k = S.keys;
    let throttle = (k.up ? 1 : 0) - (k.down ? 1 : 0);
    let steer = (k.right ? 1 : 0) - (k.left ? 1 : 0);
    if (S.joy.active) {
      const jy = -S.joy.y;
      if (Math.abs(jy) > 0.14) throttle += jy * Math.min(1, Math.abs(jy) * 1.4);
      if (Math.abs(S.joy.x) > 0.14) steer += S.joy.x;
    }
    throttle = clamp(throttle, -1, 1); steer = clamp(steer, -1, 1);
    const drifting = !!k.drift && Math.abs(pl.speed) > 95;
    pl.drift = drifting;
    const maxSpeed = pl.baseMax * (pl.boost > 0 ? 1.34 : 1);
    if (throttle > 0.04) {
      pl.speed += 490 * throttle * dt * (pl.boost > 0 ? 1.25 : 1);
      if (pl.speed > maxSpeed) pl.speed = Math.max(maxSpeed, pl.speed - 560 * dt);
    } else if (throttle < -0.04) {
      pl.speed += 580 * throttle * dt;
      if (pl.speed < -128) pl.speed = -128;
    } else {
      const dec = 260 * dt;
      if (pl.speed > 0) pl.speed = Math.max(0, pl.speed - dec); else pl.speed = Math.min(0, pl.speed + dec);
    }
    if (drifting) pl.speed -= 42 * dt;
    pl.speed = clamp(pl.speed, -135, maxSpeed * 1.06);
    const turn = (2.75 + (drifting ? 0.9 : 0)) * (0.38 + 0.62 * clamp(Math.abs(pl.speed) / 150, 0, 1));
    pl.angle += steer * turn * (pl.speed < -8 ? -1 : 1) * dt;
    if (pl.angle > Math.PI) pl.angle -= TAU; else if (pl.angle < -Math.PI) pl.angle += TAU;
    const tvx = Math.cos(pl.angle) * pl.speed, tvy = Math.sin(pl.angle) * pl.speed;
    const grip = drifting ? 2.0 : 13.5;
    const g = 1 - Math.exp(-grip * dt);
    pl.vx += (tvx - pl.vx) * g; pl.vy += (tvy - pl.vy) * g;
    pl.x += pl.vx * dt; pl.y += pl.vy * dt;
    pl.lean = lerp(pl.lean, -steer * (drifting ? 0.24 : 0.11) * clamp(Math.abs(pl.speed) / 200, 0, 1), 1 - Math.exp(-8 * dt));
    if (drifting && Math.abs(pl.speed) > 120) {
      pl.skid = (pl.skid || 0) - dt;
      if (pl.skid <= 0) {
        pl.skid = 0.05;
        const rx = pl.x - Math.cos(pl.angle) * 20, ry = pl.y - Math.sin(pl.angle) * 20;
        const c = Math.random() < 0.5 ? "#ffc312" : "#fff9e7";
        burst(rx + rand(-5, 5), ry + rand(-5, 5), c, 1, 55, "smoke");
        spawnDust(rx, ry);
      }
    }
    collidePlayerWorld(pl);
    if (P.holder === pl) pl.holdTime = pl.holdTime;
  }
  function spawnDust(x, y) {
    S.particles.push({ x: x + rand(-3, 3), y: y + rand(-3, 3), vx: rand(-14, 14), vy: rand(-14, 14), life: 0.42, max: 0.42, size: rand(2.5, 5), color: "rgba(255,249,231,.75)", kind: "smoke", rot: 0, vr: 0 });
  }
  function updateTraffic(dt) {
    for (let i = 0; i < S.traffic.length; i++) {
      const t = S.traffic[i];
      t.wob += dt;
      if (t.horiz) {
        t.x += t.dir * t.spd * dt;
        const m = t.len / 2 + 50;
        if (t.dir > 0 && t.x > W + m) t.x = -m;
        else if (t.dir < 0 && t.x < -m) t.x = W + m;
      } else {
        t.y += t.dir * t.spd * dt;
        const m = t.len / 2 + 50;
        if (t.dir > 0 && t.y > H + m) t.y = -m;
        else if (t.dir < 0 && t.y < -m) t.y = H + m;
      }
    }
  }
  function checkTraffic(pl) {
    for (let i = 0; i < S.traffic.length; i++) {
      const t = S.traffic[i];
      const dx = pl.x - t.x, dy = pl.y - t.y, d = Math.hypot(dx, dy);
      if (d < t.r + 12) {
        if (pl.immune > 0) {
          t._blk = (t._blk || 0) - 16;
          if (!t._blk || t._blk <= 0) {
            t._blk = 600;
            if (window.ArcadeAudio) window.ArcadeAudio.sfx("hit");
            burst(pl.x + (d > 0 ? dx / d : 1) * 16, pl.y + (d > 0 ? dy / d : 0) * 16, ["#8ad8ff", "#ffffff", "#ffc312"], 7, 170);
            floatText(pl.x, pl.y - 30, "BLOCKED!", "#8ad8ff", 19);
          }
          t._blk = Math.max(0, (t._blk || 0));
          continue;
        }
        if (pl.crashCd > 0) continue;
        const nx = d > 0.01 ? dx / d : 1, ny = d > 0.01 ? dy / d : 0;
        pl.x += nx * 16; pl.y += ny * 16;
        pl.vx = nx * 190; pl.vy = ny * 190;
        pl.speed *= t.kind === "bus" ? 0.1 : 0.3;
        hardCrash(pl);
        floatText(t.x, t.y - 24, t.kind === "bus" ? "BUS! DHADAAM!" : "DHADAAM!", "#fff9e7", 21);
        break;
      } else if (t._blk) {
        t._blk = Math.max(0, t._blk - 16);
      }
    }
  }
  function respawnCrate(c) {
    let idx, guard = 0;
    do { idx = A.randInt(0, NN - 1); guard++; } while ((idx === S.startNode || idx === S.dropNode || (S.parcel && !S.parcel.free && idx === nearestNode(S.parcel.holder.x, S.parcel.holder.y))) && guard < 50);
    const p = nodePos(idx), horiz = Math.random() < 0.5, off = (Math.random() < 0.5 ? -1 : 1) * rand(18, 46);
    c.x = p.x + (horiz ? off : 0); c.y = p.y + (horiz ? 0 : off);
    c.type = choice(ITEMS).id; c.active = true; c.phase = rand(0, TAU);
  }
  function updateCrates(dt) {
    const pl = S.player;
    for (let i = 0; i < S.crates.length; i++) {
      const c = S.crates[i];
      if (!c.active) {
        c.respawn -= dt;
        if (c.respawn <= 0) respawnCrate(c);
        continue;
      }
      if (dist(pl.x, pl.y, c.x, c.y) < 31 && pl.stun <= 0) {
        if (!pl.item) {
          pl.item = c.type; pl.itemTime = S.itemMax; S._itemId = undefined; showItemSlot();
          c.active = false; c.respawn = rand(7, 11);
          const it = ITEM_BY_ID[c.type];
          if (window.ArcadeAudio) window.ArcadeAudio.sfx("coin");
          burst(c.x, c.y, ["#ffc312", "#fff9e7", "#18a88f"], 9, 180);
          floatText(pl.x, pl.y - 30, it.icon + " " + it.name.toUpperCase(), "#ffc312", 20);
          toast(it.icon + " " + it.name.toUpperCase() + " — " + (A.isTouch ? "TAP 🎒 TO USE" : "SPACE TO USE"), "green");
          updateObjective(true);
        }
      }
    }
  }
  function updateParcel(dt) {
    const P = S.parcel, pl = S.player;
    if (P.cooldown > 0) P.cooldown -= dt;
    if (P.noGrabTimer > 0) { P.noGrabTimer -= dt; if (P.noGrabTimer <= 0) P.noGrab = null; }
    P.bob = (P.bob || 0) + dt * 3;
    if (P.free && P.cooldown <= 0) {
      const cands = [pl].concat(S.bots);
      let best = null, bd = 34;
      for (let i = 0; i < cands.length; i++) {
        const e = cands[i];
        if (!e || e.stun > 0.15) continue;
        if (P.noGrab && e === P.noGrab && P.noGrabTimer > 0) continue;
        const d = dist(e.x, e.y, P.x, P.y);
        if (d < bd) { bd = d; best = e; }
      }
      if (best) pickupParcel(best);
    }
    if (P.holder) {
      if (S.mode === "deathmatch") P.holder.holdTime += dt;
    }
  }
  function updateRings(dt) {
    for (let i = S.rings.length - 1; i >= 0; i--) {
      const r = S.rings[i];
      r.life -= dt;
      const t = 1 - clamp(r.life / r.max, 0, 1);
      r.r = r.maxR * A.easeOut(t);
      if (r.life <= 0) S.rings.splice(i, 1);
    }
  }
  function updateParticles(dt) {
    for (let i = S.particles.length - 1; i >= 0; i--) {
      const p = S.particles[i];
      p.life -= dt;
      if (p.life <= 0) { S.particles.splice(i, 1); continue; }
      p.x += p.vx * dt; p.y += p.vy * dt;
      const drag = p.kind === "smoke" ? 1.2 : 2.6;
      p.vx *= Math.exp(-drag * dt); p.vy *= Math.exp(-drag * dt);
      p.rot += (p.vr || 0) * dt;
    }
    for (let i = S.floats.length - 1; i >= 0; i--) {
      const f = S.floats[i];
      f.life -= dt; if (f.life <= 0) { S.floats.splice(i, 1); continue; }
      f.y += f.vy * dt; f.vy *= Math.exp(-1.8 * dt);
    }
    updateRings(dt);
    S.shake *= Math.exp(-8 * dt);
    if (S.shake < 0.05) S.shake = 0;
    if (S.flash > 0) S.flash = Math.max(0, S.flash - dt * 1.9);
  }
  function updateCountdown(dt) {
    const span = el["dk-countdown"].querySelector("span");
    if (S.countdown > 0.6) {
      S.countdown -= dt;
      const n = Math.max(1, Math.ceil(S.countdown - 0.6));
      if (n !== S.lastCount) {
        S.lastCount = n; span.textContent = String(n);
        span.style.animation = "none"; void span.offsetWidth; span.style.animation = "";
        if (window.ArcadeAudio) window.ArcadeAudio.sfx("count");
      }
    } else {
      S.countdown = 0;
      if (S.state === "countdown") {
        S.state = "play";
        span.textContent = "GO!";
        span.style.animation = "none"; void span.offsetWidth; span.style.animation = "";
        S.goTimer = 0.62;
        if (window.ArcadeAudio) { window.ArcadeAudio.sfx("go"); window.ArcadeAudio.startMusic("delivery"); }
      }
    }
  }
  function updateCamera(dt) {
    let tz;
    if (S.state === "menu") tz = S.menuZoom;
    else if (S.state === "over") tz = baseZoom() * 0.9;
    else tz = baseZoom() * (S.player && S.player.boost > 0 ? 0.94 : 1);
    S.zoom += (tz - S.zoom) * (1 - Math.exp(-3.2 * dt));
    let tx, ty;
    if (S.state === "menu" || !S.player || S.player.isMenuIdle) { tx = W / 2; ty = H / 2; }
    else { tx = S.player.x + S.player.vx * 0.22; ty = S.player.y + S.player.vy * 0.22; }
    const halfW = S.cw / (2 * S.zoom), halfH = S.ch / (2 * S.zoom);
    tx = halfW * 2 >= W ? W / 2 : clamp(tx, halfW, W - halfW);
    ty = halfH * 2 >= H ? H / 2 : clamp(ty, halfH, H - halfH);
    const k = 1 - Math.exp(-6.5 * dt);
    S.camX += (tx - S.camX) * k; S.camY += (ty - S.camY) * k;
  }
  function updatePlay(dt) {
    const pl = S.player, P = S.parcel;
    if (S.goTimer > 0) {
      S.goTimer -= dt;
      if (S.goTimer <= 0) el["dk-countdown"].hidden = true;
    }
    S.elapsed += dt;
    updatePlayer(dt);
    updateTraffic(dt);
    checkTraffic(pl);
    updateCrates(dt);
    for (let i = 0; i < S.bots.length; i++) updateBot(S.bots[i], dt);
    updateParcel(dt);
    if (S.state !== "play") return;
    if (S.mode === "race") {
      const dropD = Math.hypot(S.dropX - (P.holder ? P.holder.x : pl.x), S.dropY - (P.holder ? P.holder.y : pl.y));
      if (P.holder === pl && dropD < 36) { finishRace(pl, "delivered"); return; }
      if (P.holder && !P.holder.isPlayer && Math.hypot(S.dropX - P.holder.x, S.dropY - P.holder.y) < 30) { finishRace(P.holder, "delivered"); return; }
    }
    S.routeTimer -= dt;
    if (S.routeTimer <= 0) { S.routeTimer = 0.32; if (S.mode === "race") rebuildRoutes(); }
    // timer
    const before = Math.ceil(S.timeLeft);
    S.timeLeft -= dt;
    const after = Math.ceil(S.timeLeft);
    if (after !== before && after <= 10 && after > 0 && window.ArcadeAudio) window.ArcadeAudio.sfx("count");
    if (S.timeLeft <= 10.05 && S.timeLeft > 0 && Math.abs(S.timeLeft - Math.round(S.timeLeft)) < dt * 0.55 && after <= 10 && window.ArcadeAudio) {
      // (countdown tick handled by `after !== before` above)
    }
    if (S.timeLeft <= 0) { S.timeLeft = 0; updateHud(true); finishTimeout(); return; }
    // rank
    S._rankTimer = (S._rankTimer || 0) - dt;
    if (S._rankTimer <= 0) {
      S._rankTimer = 0.2;
      const order = computeStandings();
      const nr = order.indexOf(pl) + 1;
      if (nr !== S.rank) {
        const improved = nr < S.rank;
        S.rank = nr;
        if (improved && S._rankInit) {
          const pop = el["dk-position-pop"];
          pop.hidden = false; pop.textContent = PLACE_NAMES[nr - 1].toUpperCase() + " PLACE!";
          pop.style.animation = "none"; void pop.offsetWidth; pop.style.animation = "";
          setTimeout(function () { pop.hidden = true; }, 1100);
        }
      }
      S._rankInit = true;
    }
    if (window.ArcadeAudio) window.ArcadeAudio.setEngine(true, clamp(Math.abs(pl.speed) / (pl.baseMax * 1.34), 0, 1), pl.boost > 0 || pl.drift);
    updateObjective(false);
  }

  /* ============================================================
     RENDERING — comic-book top-down city
     ============================================================ */
  let dotPattern = null;
  function makeDotPattern() {
    if (!ctx) return;
    const o = document.createElement("canvas"); o.width = 16; o.height = 16;
    const c = o.getContext("2d");
    c.fillStyle = "rgba(21,20,27,.13)";
    c.beginPath(); c.arc(4, 4, 1.6, 0, TAU); c.arc(12, 12, 1.6, 0, TAU); c.fill();
    dotPattern = ctx.createPattern(o, "repeat");
  }
  function rr(c, x, y, w, h, r) { A.roundRect(c, x, y, w, h, r); }
  function circ(c, x, y, r) { c.beginPath(); c.arc(x, y, r, 0, TAU); }
  function drawRoads(c, vx0, vx1, vy0, vy1) {
    c.save();
    c.lineCap = "butt"; c.lineJoin = "round";
    const lineAll = function () {
      c.beginPath();
      for (let i = 0; i < COLS; i++) { c.moveTo(XS[i], 0); c.lineTo(XS[i], H); }
      for (let j = 0; j < ROWS; j++) { c.moveTo(0, YS[j]); c.lineTo(W, YS[j]); }
    };
    c.strokeStyle = "#15141b"; c.lineWidth = 123; lineAll(); c.stroke();
    c.strokeStyle = "#fff6df"; c.lineWidth = 107; lineAll(); c.stroke();
    // lane edge lines
    c.strokeStyle = "rgba(21,20,27,.16)"; c.lineWidth = 2.5;
    c.beginPath();
    for (let i = 0; i < COLS; i++) { c.moveTo(XS[i] - 42, 0); c.lineTo(XS[i] - 42, H); c.moveTo(XS[i] + 42, 0); c.lineTo(XS[i] + 42, H); }
    for (let j = 0; j < ROWS; j++) { c.moveTo(0, YS[j] - 42); c.lineTo(W, YS[j] - 42); c.moveTo(0, YS[j] + 42); c.lineTo(W, YS[j] + 42); }
    c.stroke();
    // dashed centre lines, broken at intersections
    c.strokeStyle = "rgba(21,20,27,.62)"; c.lineWidth = 3.2; c.setLineDash([22, 20]);
    c.beginPath();
    for (let i = 0; i < COLS; i++) {
      let start = 0;
      for (let j = 0; j < ROWS; j++) {
        if (YS[j] - RH > start) { c.moveTo(XS[i], start); c.lineTo(XS[i], YS[j] - RH); }
        start = YS[j] + RH;
      }
      if (start < H) { c.moveTo(XS[i], start); c.lineTo(XS[i], H); }
    }
    for (let j = 0; j < ROWS; j++) {
      let start = 0;
      for (let i = 0; i < COLS; i++) {
        if (XS[i] - RH > start) { c.moveTo(start, YS[j]); c.lineTo(XS[i] - RH, YS[j]); }
        start = XS[i] + RH;
      }
      if (start < W) { c.moveTo(start, YS[j]); c.lineTo(W, YS[j]); }
    }
    c.stroke(); c.setLineDash([]);
    // zebra crossings on the arms of visible intersections
    c.fillStyle = "rgba(21,20,27,.34)";
    for (let j = 0; j < ROWS; j++) for (let i = 0; i < COLS; i++) {
      const x = XS[i], y = YS[j];
      if (x < vx0 - 120 || x > vx1 + 120 || y < vy0 - 120 || y > vy1 + 120) continue;
      for (let s = -42; s <= 42; s += 14) {
        rr(c, x - RH - 25, y + s - 3, 22, 6, 2); c.fill();
        rr(c, x + RH + 3, y + s - 3, 22, 6, 2); c.fill();
        rr(c, x + s - 3, y - RH - 25, 6, 22, 2); c.fill();
        rr(c, x + s - 3, y + RH + 3, 6, 22, 2); c.fill();
      }
    }
    // puddl-ish tiny road details (deterministic, subtle)
    c.fillStyle = "rgba(21,20,27,.07)";
    for (let k = 0; k < 26; k++) {
      const px = ((k * 733 + 137) % (W - 80)) + 40, py = ((k * 941 + 61) % (H - 80)) + 40;
      if (px < vx0 - 40 || px > vx1 + 40 || py < vy0 - 40 || py > vy1 + 40) continue;
      c.beginPath(); c.ellipse(px, py, 20 + (k % 4) * 8, 6 + (k % 3) * 3, (k % 5) * 0.5, 0, TAU); c.fill();
    }
    c.restore();
  }
  function drawBuilding(c, b) {
    const r = 18;
    c.save();
    c.fillStyle = "rgba(21,20,27,.3)";
    rr(c, b.x + 7, b.y + 9, b.w, b.h, r); c.fill();
    c.fillStyle = b.color;
    rr(c, b.x, b.y, b.w, b.h, r); c.fill();
    // roof shading and texture
    c.save(); rr(c, b.x, b.y, b.w, b.h, r); c.clip();
    c.fillStyle = "rgba(255,255,255,.1)"; c.fillRect(b.x, b.y, b.w, b.h * 0.4);
    c.fillStyle = "rgba(21,20,27,.14)"; c.fillRect(b.x, b.y + b.h * 0.86, b.w, b.h * 0.14);
    if (b.tone === 0) {
      c.fillStyle = "rgba(255,255,255,.07)";
      for (let x = b.x + 14; x < b.x + b.w; x += 34) c.fillRect(x, b.y, 12, b.h);
    } else if (b.tone === 1) {
      c.fillStyle = "rgba(21,20,27,.09)";
      c.beginPath(); c.moveTo(b.x, b.y + b.h); c.lineTo(b.x + b.w * 0.45, b.y); c.lineTo(b.x + b.w * 0.68, b.y); c.lineTo(b.x + b.w * 0.23, b.y + b.h); c.closePath(); c.fill();
    }
    c.restore();
    c.lineWidth = 5; c.strokeStyle = "#15141b"; rr(c, b.x, b.y, b.w, b.h, r); c.stroke();
    c.lineWidth = 2; c.strokeStyle = "rgba(255,249,231,.36)"; rr(c, b.x + 8, b.y + 8, b.w - 16, b.h - 16, r - 8); c.stroke();
    // deterministic pseudo-random roof furniture
    let s = b.seed;
    const fr = function () { s = (s * 9301 + 49297) % 233280; return s / 233280; };
    const small = b.w < 160 || b.h < 120;
    // halftone corner dots
    c.fillStyle = "rgba(255,249,231,.34)";
    for (let row = 0; row < 2; row++) for (let col = 0; col < 3; col++) {
      circ(c, b.x + b.w - 26 - col * 8, b.y + 16 + row * 8, 1.7); c.fill();
    }
    // HVAC boxes
    const count = b.w > 230 && b.h > 150 ? 3 : (small ? 1 : 2);
    for (let i = 0; i < count; i++) {
      const uw = clamp(b.w * 0.16, 22, 38), uh = uw * 0.74;
      const ux = b.x + 14 + fr() * Math.max(1, b.w - uw - 28);
      const uy = b.y + 14 + fr() * Math.max(1, b.h - uh - 28);
      c.fillStyle = "rgba(255,249,231,.86)"; rr(c, ux, uy, uw, uh, 5); c.fill();
      c.lineWidth = 2.4; c.strokeStyle = "#15141b"; rr(c, ux, uy, uw, uh, 5); c.stroke();
      c.fillStyle = "#9aa7b5"; circ(c, ux + uw * 0.5, uy + uh * 0.5, uw * 0.22); c.fill();
      c.strokeStyle = "#15141b"; c.lineWidth = 1.5; circ(c, ux + uw * 0.5, uy + uh * 0.5, uw * 0.22); c.stroke();
      c.beginPath(); c.moveTo(ux + uw * 0.33, uy + uh * 0.5); c.lineTo(ux + uw * 0.67, uy + uh * 0.5);
      c.moveTo(ux + uw * 0.5, uy + uh * 0.33); c.lineTo(ux + uw * 0.5, uy + uh * 0.67); c.stroke();
    }
    // water tank on larger roofs
    if (!small) {
      const tx = b.x + b.w - 36, ty = b.y + 36;
      c.fillStyle = "#ddd6c4"; circ(c, tx, ty, 14); c.fill();
      c.lineWidth = 2.8; c.strokeStyle = "#15141b"; circ(c, tx, ty, 14); c.stroke();
      c.fillStyle = "#b8ad97"; circ(c, tx, ty, 7); c.fill();
      c.strokeStyle = "#15141b"; c.lineWidth = 1.6; circ(c, tx, ty, 7); c.stroke();
    }
    // shop signboard
    if (b.w > 126 && b.h > 84) {
      const sw = Math.min(108, b.w * 0.56), sh = 31;
      const sx = b.x + b.w / 2 - sw / 2 + (fr() - 0.5) * 8, sy = b.y + b.h / 2 - sh / 2 + (fr() - 0.5) * 8;
      c.save();
      c.translate(sx + sw / 2, sy + sh / 2); c.rotate((fr() - 0.5) * 0.12);
      c.fillStyle = "#15141b"; rr(c, -sw / 2 + 3, -sh / 2 + 3, sw, sh, 7); c.fill();
      c.fillStyle = "#fff9e7"; rr(c, -sw / 2, -sh / 2, sw, sh, 7); c.fill();
      c.lineWidth = 2.4; c.strokeStyle = "#15141b"; rr(c, -sw / 2, -sh / 2, sw, sh, 7); c.stroke();
      c.fillStyle = "#15141b"; c.font = "20px Bangers, cursive"; c.textAlign = "center"; c.textBaseline = "middle";
      c.fillText(b.name, 0, 1);
      c.restore();
    }
    c.restore();
  }
  function tracePath(c, pts) {
    c.beginPath(); c.moveTo(pts[0].x, pts[0].y);
    for (let i = 1; i < pts.length; i++) c.lineTo(pts[i].x, pts[i].y);
  }
  function drawRoutesWorld(c, now) {
    if (S.mode !== "race" || !S.routes) return;
    const phase = ((now / 1000) * 58) % 92;
    const drawOne = function (pts, color) {
      if (!pts || pts.length < 2) return;
      c.save(); c.lineJoin = "round"; c.lineCap = "round";
      c.strokeStyle = "rgba(21,20,27,.82)"; c.lineWidth = 27; tracePath(c, pts); c.stroke();
      c.strokeStyle = color; c.lineWidth = 18; tracePath(c, pts); c.stroke();
      c.strokeStyle = "rgba(255,255,255,.5)"; c.lineWidth = 3; c.setLineDash([9, 17]); c.lineDashOffset = -phase; tracePath(c, pts); c.stroke();
      c.setLineDash([]);
      // chevrons marching along the route
      let carry = phase;
      for (let i = 0; i < pts.length - 1; i++) {
        const ax = pts[i].x, ay = pts[i].y, bx = pts[i + 1].x, by = pts[i + 1].y;
        const len = Math.hypot(bx - ax, by - ay); if (len < 1) continue;
        const ang = Math.atan2(by - ay, bx - ax);
        let d = carry;
        while (d < len) {
          const px = ax + (bx - ax) * (d / len), py = ay + (by - ay) * (d / len);
          c.save(); c.translate(px, py); c.rotate(ang);
          c.strokeStyle = "#15141b"; c.lineWidth = 4.5; c.lineCap = "round"; c.lineJoin = "round";
          c.beginPath(); c.moveTo(-6, -8); c.lineTo(5, 0); c.lineTo(-6, 8); c.stroke();
          c.strokeStyle = "rgba(255,249,231,.9)"; c.lineWidth = 1.7;
          c.beginPath(); c.moveTo(-6, -6); c.lineTo(2.5, 0); c.lineTo(-6, 6); c.stroke();
          c.restore();
          d += 92;
        }
        carry = d - len;
      }
      c.restore();
    };
    drawOne(S.routes.green, "#1fc98f");
    drawOne(S.routes.yellow, "#ffc312");
  }
  function drawDropMarker(c, now) {
    const x = S.dropX, y = S.dropY; if (x == null) return;
    const pulse = 0.5 + 0.5 * Math.sin(now / 230);
    c.save(); c.translate(x, y);
    c.fillStyle = "rgba(31,201,143," + (0.16 + 0.12 * pulse) + ")"; circ(c, 0, 0, 40 + 8 * pulse); c.fill();
    c.lineWidth = 4.5; c.strokeStyle = "#15141b"; circ(c, 0, 0, 34); c.stroke();
    c.lineWidth = 2.5; c.strokeStyle = "#1fc98f"; circ(c, 0, 0, 34); c.stroke();
    c.save(); c.rotate(now / 900); c.setLineDash([9, 7]); c.strokeStyle = "#fff9e7"; c.lineWidth = 4.5; circ(c, 0, 0, 25); c.stroke(); c.restore();
    // flag
    c.strokeStyle = "#15141b"; c.lineWidth = 5; c.lineCap = "round";
    c.beginPath(); c.moveTo(-4, 15); c.lineTo(-4, -17); c.stroke();
    c.fillStyle = "#fff9e7"; c.lineWidth = 3.2;
    c.beginPath(); c.moveTo(-4, -17); c.lineTo(17, -11); c.lineTo(-4, -3); c.closePath(); c.fill(); c.stroke();
    c.fillStyle = "#1fc98f"; c.beginPath(); c.moveTo(2, -13); c.lineTo(10, -10.5); c.lineTo(2, -7.5); c.closePath(); c.fill();
    // label
    c.save(); c.translate(0, -43);
    c.fillStyle = "#15141b"; rr(c, -31 + 2.5, -11 + 3, 62, 23, 7); c.fill();
    c.fillStyle = "#1fc98f"; rr(c, -31, -11, 62, 23, 7); c.fill();
    c.lineWidth = 2.5; c.strokeStyle = "#15141b"; rr(c, -31, -11, 62, 23, 7); c.stroke();
    c.fillStyle = "#15141b"; c.font = "16px Bangers, cursive"; c.textAlign = "center"; c.textBaseline = "middle";
    c.fillText("DROP", 0, 1.5);
    c.restore();
    c.restore();
  }
  function drawParcelBox(c, x, y, tilt) {
    c.save(); c.translate(x, y); c.rotate(tilt || 0);
    c.fillStyle = "rgba(21,20,27,.25)"; rr(c, -13, -12, 30, 30, 4); c.fill();
    c.fillStyle = "#fff9e7"; rr(c, -16, -16, 32, 32, 4); c.fill();
    c.lineWidth = 3.5; c.strokeStyle = "#15141b"; rr(c, -16, -16, 32, 32, 4); c.stroke();
    c.fillStyle = "#f64222"; c.fillRect(-4, -16, 8, 32); c.fillRect(-16, -4, 32, 8);
    c.strokeStyle = "rgba(21,20,27,.55)"; c.lineWidth = 1.6;
    c.beginPath(); c.moveTo(-4, -16); c.lineTo(-4, 16); c.moveTo(4, -16); c.lineTo(4, 16); c.moveTo(-16, -4); c.lineTo(16, -4); c.moveTo(-16, 4); c.lineTo(16, 4); c.stroke();
    c.fillStyle = "#ffc312"; rr(c, -13, 8, 11, 6, 2); c.fill(); c.lineWidth = 1.5; c.strokeStyle = "#15141b"; rr(c, -13, 8, 11, 6, 2); c.stroke();
    c.restore();
  }
  function drawParcelFree(c, now) {
    const P = S.parcel; if (!P || !P.free) return;
    const bob = Math.sin(now / 260 + P.bob) * 4;
    const pulse = 0.5 + 0.5 * Math.sin(now / 190);
    c.save(); c.translate(P.x, P.y);
    c.fillStyle = "rgba(255,195,18," + (0.2 + 0.16 * pulse) + ")"; circ(c, 0, 0, 42 + 10 * pulse); c.fill();
    c.strokeStyle = "rgba(255,249,231,.9)"; c.lineWidth = 3.5; c.setLineDash([7, 6]); c.lineDashOffset = now / 80; circ(c, 0, 0, 28 + 3 * pulse); c.stroke(); c.setLineDash([]);
    c.strokeStyle = "#15141b"; c.lineWidth = 3; circ(c, 0, 0, 36); c.stroke();
    drawParcelBox(c, 0, -4 + bob, -0.12 + Math.sin(now / 400) * 0.08);
    // label
    c.translate(0, -46 + bob * 0.4);
    c.fillStyle = "#15141b"; rr(c, -35 + 2.5, -11 + 3, 70, 23, 7); c.fill();
    c.fillStyle = "#ffc312"; rr(c, -35, -11, 70, 23, 7); c.fill();
    c.lineWidth = 2.5; c.strokeStyle = "#15141b"; rr(c, -35, -11, 70, 23, 7); c.stroke();
    c.fillStyle = "#15141b"; c.font = "16px Bangers, cursive"; c.textAlign = "center"; c.textBaseline = "middle";
    c.fillText("PARCEL", 0, 1.5);
    c.restore();
  }
  function drawCrate(c, cr, now) {
    if (!cr.active) return;
    const bob = Math.sin(now / 320 + cr.phase) * 3;
    c.save(); c.translate(cr.x, cr.y + bob);
    c.fillStyle = "rgba(255,249,231," + (0.18 + 0.14 * Math.sin(now / 200 + cr.phase)) + ")"; circ(c, 0, 0, 28); c.fill();
    c.strokeStyle = "rgba(255,249,231,.85)"; c.lineWidth = 2.5; c.setLineDash([5, 5]); c.lineDashOffset = -now / 70; circ(c, 0, 0, 24); c.stroke(); c.setLineDash([]);
    c.fillStyle = "rgba(21,20,27,.3)"; rr(c, -12, -8, 30, 30, 8); c.fill();
    c.fillStyle = "#ffc312"; rr(c, -16, -16, 32, 32, 8); c.fill();
    c.lineWidth = 3.5; c.strokeStyle = "#15141b"; rr(c, -16, -16, 32, 32, 8); c.stroke();
    c.lineWidth = 2; c.strokeStyle = "rgba(21,20,27,.3)"; rr(c, -11, -11, 22, 22, 5); c.stroke();
    c.fillStyle = "#15141b"; c.font = "23px Bangers, cursive"; c.textAlign = "center"; c.textBaseline = "middle"; c.fillText("?", 0, 2);
    c.restore();
  }
  function drawTraffic(c, t) {
    c.save(); c.translate(t.x, t.y); c.rotate(t.angle + Math.sin(t.wob * 1.7 + t.x) * 0.012);
    const L = t.len, Wd = t.wid;
    c.fillStyle = "rgba(21,20,27,.26)"; rr(c, -L / 2 + 4, -Wd / 2 + 5, L, Wd, 9); c.fill();
    // wheels
    c.fillStyle = "#101015";
    rr(c, -L * 0.32, -Wd / 2 - 2, 11, 5, 2); c.fill(); rr(c, -L * 0.32, Wd / 2 - 3, 11, 5, 2); c.fill();
    rr(c, L * 0.2, -Wd / 2 - 2, 11, 5, 2); c.fill(); rr(c, L * 0.2, Wd / 2 - 3, 11, 5, 2); c.fill();
    if (t.kind === "bus") {
      c.fillStyle = t.color; rr(c, -L / 2, -Wd / 2, L, Wd, 8); c.fill();
      c.lineWidth = 3.6; c.strokeStyle = "#15141b"; rr(c, -L / 2, -Wd / 2, L, Wd, 8); c.stroke();
      c.fillStyle = "#fff1d4"; rr(c, -L / 2 + 10, -Wd / 2 + 6, L - 24, Wd - 12, 5); c.fill();
      c.strokeStyle = "#15141b"; c.lineWidth = 2; rr(c, -L / 2 + 10, -Wd / 2 + 6, L - 24, Wd - 12, 5); c.stroke();
      c.fillStyle = "rgba(21,20,27,.8)";
      for (let k = 0; k < 5; k++) { rr(c, -L / 2 + 16 + k * 12, -Wd / 2 + 1, 8, 6, 1.5); c.fill(); rr(c, -L / 2 + 16 + k * 12, Wd / 2 - 7, 8, 6, 1.5); c.fill(); }
      c.fillStyle = "#15141b"; c.font = "13px Bangers, cursive"; c.textAlign = "center"; c.textBaseline = "middle"; c.fillText("LOCAL BUS", 2, 0.5);
    } else if (t.kind === "auto") {
      // auto-rickshaw: yellow body, green canopy
      c.fillStyle = "#f4b400"; rr(c, -L / 2, -Wd / 2, L, Wd, 11); c.fill();
      c.lineWidth = 3.4; c.strokeStyle = "#15141b"; rr(c, -L / 2, -Wd / 2, L, Wd, 11); c.stroke();
      c.fillStyle = "#1e6b3a"; rr(c, -8, -8, 18, 16, 6); c.fill(); c.lineWidth = 2; c.strokeStyle = "#15141b"; rr(c, -8, -8, 18, 16, 6); c.stroke();
      c.fillStyle = "#cfe6ff"; rr(c, 8, -6, 5, 12, 2); c.fill();
      c.fillStyle = "#15141b"; rr(c, -L / 2 + 2, -Wd / 2 + 4, 6, 4, 2); c.fill();
    } else {
      const isTaxi = t.kind === "taxi";
      c.fillStyle = t.color; rr(c, -L / 2, -Wd / 2, L, Wd, 9); c.fill();
      c.lineWidth = 3.4; c.strokeStyle = "#15141b"; rr(c, -L / 2, -Wd / 2, L, Wd, 9); c.stroke();
      // windows and roof
      c.fillStyle = "#cfe6ff"; rr(c, 6, -Wd / 2 + 4, 8, Wd - 8, 3); c.fill();
      c.fillStyle = "#9fc0e0"; rr(c, -L / 2 + 8, -Wd / 2 + 5, 7, Wd - 10, 3); c.fill();
      c.fillStyle = isTaxi ? "#ffc312" : "rgba(255,255,255,.24)"; rr(c, -12, -Wd / 2 + 5, 15, Wd - 10, 3); c.fill();
      c.strokeStyle = "rgba(21,20,27,.35)"; c.lineWidth = 1.5; rr(c, -12, -Wd / 2 + 5, 15, Wd - 10, 3); c.stroke();
      if (isTaxi) { c.fillStyle = "#fff9e7"; rr(c, -8, -4, 6, 8, 1.5); c.fill(); c.strokeStyle = "#15141b"; c.lineWidth = 1.5; rr(c, -8, -4, 6, 8, 1.5); c.stroke(); }
    }
    // lights
    c.fillStyle = "#fff3b0"; circ(c, L / 2 - 2, -Wd / 2 + 5, 2.4); c.fill(); circ(c, L / 2 - 2, Wd / 2 - 5, 2.4); c.fill();
    c.fillStyle = "#ff4b3e"; circ(c, -L / 2 + 2, -Wd / 2 + 5, 2.2); c.fill(); circ(c, -L / 2 + 2, Wd / 2 - 5, 2.2); c.fill();
    c.restore();
  }
  function drawScooter(c, e, isPlayer, now) {
    const P = S.parcel;
    c.save();
    c.translate(e.x, e.y);
    const wobble = e.stun > 0 ? Math.sin(now / 60) * 0.12 : 0;
    c.rotate(e.angle + wobble);
    if (isPlayer && e.lean) c.translate(0, e.lean * 5);
    // drop shadow
    c.fillStyle = "rgba(21,20,27,.28)"; c.beginPath(); c.ellipse(4, 7, 31, 16, 0, 0, TAU); c.fill();
    // wheels
    c.fillStyle = "#111117";
    rr(c, -24, -11, 11, 6.5, 2.5); c.fill(); rr(c, -24, 4.5, 11, 6.5, 2.5); c.fill();
    rr(c, 12, -11, 11, 6.5, 2.5); c.fill(); rr(c, 12, 4.5, 11, 6.5, 2.5); c.fill();
    // boost flames
    if (isPlayer && e.boost > 0) {
      const fl = 16 + Math.sin(now / 45) * 7;
      c.fillStyle = "#ff7a2f"; c.beginPath(); c.moveTo(-30, -7); c.lineTo(-30 - fl, -2); c.lineTo(-30, 1); c.closePath(); c.fill();
      c.fillStyle = "#ffc312"; c.beginPath(); c.moveTo(-30, 4); c.lineTo(-30 - fl * 0.8, 6); c.lineTo(-30, 9); c.closePath(); c.fill();
    }
    // scooter body
    c.fillStyle = e.color; rr(c, -25, -9.5, 50, 19, 9.5); c.fill();
    c.lineWidth = 3.5; c.strokeStyle = "#15141b"; rr(c, -25, -9.5, 50, 19, 9.5); c.stroke();
    c.fillStyle = "rgba(255,255,255,.24)"; rr(c, 6, -7, 16, 14, 7); c.fill();
    c.lineWidth = 2; c.strokeStyle = "rgba(21,20,27,.5)"; rr(c, 6, -7, 16, 14, 7); c.stroke();
    // handlebar
    c.strokeStyle = "#15141b"; c.lineWidth = 4.5; c.lineCap = "round";
    c.beginPath(); c.moveTo(11, -12); c.lineTo(11, 12); c.stroke();
    c.fillStyle = "#2a2430"; circ(c, 11, -12, 3.2); c.fill(); circ(c, 11, 12, 3.2); c.fill();
    // seat
    c.fillStyle = "#2a2320"; rr(c, -15, -7.5, 17, 15, 5); c.fill();
    c.strokeStyle = "#15141b"; c.lineWidth = 2; rr(c, -15, -7.5, 17, 15, 5); c.stroke();
    // parcel on the rear rack
    if (P && P.holder === e) drawParcelBox(c, -31, 0, 0);
    // rider torso
    c.fillStyle = "#26212d"; c.beginPath(); c.ellipse(-3, 0, 11.5, 13.5, 0, 0, TAU); c.fill();
    c.lineWidth = 3; c.strokeStyle = "#15141b"; c.beginPath(); c.ellipse(-3, 0, 11.5, 13.5, 0, 0, TAU); c.stroke();
    // arms to handlebar
    c.strokeStyle = "#26212d"; c.lineWidth = 6.5; c.lineCap = "round";
    c.beginPath(); c.moveTo(1, -9); c.lineTo(11, -10.5); c.moveTo(1, 9); c.lineTo(11, 10.5); c.stroke();
    c.fillStyle = "#b8744b"; circ(c, 11.5, -10.5, 3.2); c.fill(); circ(c, 11.5, 10.5, 3.2); c.fill();
    // helmet
    c.fillStyle = e.helmet || "#ffc312"; circ(c, 0, 0, 8.8); c.fill();
    c.lineWidth = 3.4; c.strokeStyle = "#15141b"; circ(c, 0, 0, 8.8); c.stroke();
    c.strokeStyle = "rgba(255,249,231,.9)"; c.lineWidth = 2.4; c.beginPath(); c.moveTo(-5, 0); c.lineTo(5.5, 0); c.stroke();
    c.fillStyle = "rgba(21,20,27,.65)"; rr(c, 2.2, -4.4, 3.6, 8.8, 1.6); c.fill();
    // punch animation
    if (e.punchAnim > 0) {
      const t = 1 - e.punchAnim / 0.22, ext = 8 + 30 * Math.sin(Math.PI * clamp(t, 0, 1));
      c.strokeStyle = "#26212d"; c.lineWidth = 7.5; c.lineCap = "round";
      c.beginPath(); c.moveTo(2, 10); c.lineTo(4 + ext, 11 + ext * 0.25); c.stroke();
      c.fillStyle = isPlayer ? "#ffc312" : "#fff9e7"; circ(c, 6 + ext, 12 + ext * 0.25, 6.6); c.fill();
      c.lineWidth = 3.2; c.strokeStyle = "#15141b"; circ(c, 6 + ext, 12 + ext * 0.25, 6.6); c.stroke();
      // impact swoosh
      c.strokeStyle = "rgba(255,249,231,.85)"; c.lineWidth = 2.5; c.beginPath(); c.arc(8 + ext, 11 + ext * 0.2, 12, -0.7, 0.5); c.stroke();
    }
    c.restore();
    // holder glow ring
    if (P && P.holder === e) {
      c.save(); c.strokeStyle = "rgba(255,195,18," + (0.55 + 0.3 * Math.sin(now / 150)) + ")"; c.lineWidth = 3.5; c.setLineDash([8, 7]); c.lineDashOffset = -now / 60;
      circ(c, e.x, e.y, 34); c.stroke(); c.restore();
    }
  }
  function drawStunStars(c, e, now) {
    if (e.stun <= 0) return;
    c.save();
    for (let k = 0; k < 3; k++) {
      const a = now / 150 + k * TAU / 3;
      const x = e.x + Math.cos(a) * 17, y = e.y - 25 + Math.sin(a) * 6;
      c.fillStyle = "#ffc312"; c.strokeStyle = "#15141b"; c.lineWidth = 2;
      c.beginPath();
      for (let p = 0; p < 8; p++) { const rr2 = p % 2 === 0 ? 5.5 : 2.3, aa = p * Math.PI / 4; if (p === 0) c.moveTo(x + Math.cos(aa) * rr2, y + Math.sin(aa) * rr2); else c.lineTo(x + Math.cos(aa) * rr2, y + Math.sin(aa) * rr2); }
      c.closePath(); c.fill(); c.stroke();
    }
    c.restore();
  }
  function drawImmunityAura(c, pl, now) {
    c.save();
    c.fillStyle = "rgba(36,73,216,.12)"; circ(c, pl.x, pl.y, 33); c.fill();
    c.strokeStyle = "rgba(138,216,255,.9)"; c.lineWidth = 3.5; c.setLineDash([10, 8]); c.lineDashOffset = -now / 35; circ(c, pl.x, pl.y, 28); c.stroke();
    c.setLineDash([]); c.strokeStyle = "rgba(255,255,255,.4)"; c.lineWidth = 2; circ(c, pl.x, pl.y, 36 + Math.sin(now / 140) * 2.5); c.stroke();
    c.restore();
  }
  function drawPlayerMarker(c, pl, now) {
    const x = pl.x, y = pl.y - 46 + Math.sin(now / 170) * 4;
    c.save(); c.translate(x, y);
    c.fillStyle = "rgba(21,20,27,.3)"; c.beginPath(); c.moveTo(-8, -7); c.lineTo(12, -5); c.lineTo(2, 7); c.closePath(); c.fill();
    c.fillStyle = "#ffc312"; c.strokeStyle = "#15141b"; c.lineWidth = 3.2; c.lineJoin = "round";
    c.beginPath(); c.moveTo(-10, -9); c.lineTo(10, -9); c.lineTo(0, 5); c.closePath(); c.fill(); c.stroke();
    c.fillStyle = "rgba(255,249,231,.85)"; circ(c, -2.5, -5.5, 1.8); c.fill();
    c.restore();
  }
  function drawParticles(c) {
    for (let i = 0; i < S.particles.length; i++) {
      const p = S.particles[i], a = clamp(p.life / p.max, 0, 1);
      c.save(); c.globalAlpha = p.kind === "smoke" ? a * 0.7 : a;
      if (p.kind === "flame") {
        c.translate(p.x, p.y); c.rotate(p.rot);
        c.fillStyle = p.color; rr(c, -p.size, -p.size * 0.6, p.size * 2, p.size * 1.2, 2); c.fill();
      } else {
        c.fillStyle = p.color; circ(c, p.x, p.y, p.size * (p.kind === "smoke" ? (1.4 - a * 0.4) : a)); c.fill();
      }
      c.restore();
    }
  }
  function drawFloats(c) {
    for (let i = 0; i < S.floats.length; i++) {
      const f = S.floats[i], a = clamp(f.life / 0.35, 0, 1);
      c.save(); c.globalAlpha = a;
      c.font = f.size + "px Bangers, cursive"; c.textAlign = "center"; c.textBaseline = "middle";
      c.lineJoin = "round"; c.lineWidth = 5; c.strokeStyle = "#15141b"; c.strokeText(f.text, f.x, f.y);
      c.fillStyle = f.color; c.fillText(f.text, f.x, f.y);
      c.restore();
    }
  }

  /* ============================================================
     SCREEN-SPACE OVERLAYS + MAIN RENDER + LOOP
     ============================================================ */
  function drawOffscreenPointer(now) {
    const pl = S.player, P = S.parcel, c = ctx;
    if (!pl || !P) return;
    let tx, ty, color, icon;
    if (S.mode === "deathmatch") {
      if (P.free) { tx = P.x; ty = P.y; color = "#ffc312"; icon = "📦"; }
      else if (P.holder !== pl) { tx = P.holder.x; ty = P.holder.y; color = "#f64222"; icon = "👊"; }
      else return;
    } else {
      if (P.holder === pl) { tx = S.dropX; ty = S.dropY; color = "#1fc98f"; icon = "🏁"; }
      else if (P.free) { tx = P.x; ty = P.y; color = "#ffc312"; icon = "📦"; }
      else { tx = P.holder.x; ty = P.holder.y; color = "#f64222"; icon = "👊"; }
    }
    const sx = (tx - S.camX) * S.zoom + S.cw / 2, sy = (ty - S.camY) * S.zoom + S.ch / 2;
    if (sx > 58 && sx < S.cw - 58 && sy > 110 && sy < S.ch - 70) return;
    const dx = sx - S.cw / 2, dy = sy - S.ch / 2;
    const mx = S.cw / 2 - 46, my = S.ch / 2 - 96;
    let t = Infinity;
    if (Math.abs(dx) > 0.01) t = Math.min(t, mx / Math.abs(dx));
    if (Math.abs(dy) > 0.01) t = Math.min(t, my / Math.abs(dy));
    const px = S.cw / 2 + dx * t, py = S.ch / 2 + dy * t, ang = Math.atan2(dy, dx);
    c.save();
    c.translate(px, py);
    c.rotate(ang);
    c.fillStyle = color; c.strokeStyle = "#15141b"; c.lineWidth = 4; c.lineJoin = "round";
    c.beginPath(); c.moveTo(36, 0); c.lineTo(19, -11); c.lineTo(19, 11); c.closePath(); c.fill(); c.stroke();
    c.rotate(-ang);
    const pulse = 1 + Math.sin(now / 180) * 0.06;
    c.scale(pulse, pulse);
    c.fillStyle = "#fff9e7"; c.strokeStyle = "#15141b"; c.lineWidth = 4;
    circ(c, 0, 0, 23); c.fill(); c.stroke();
    c.fillStyle = color; circ(c, 0, 0, 17); c.fill();
    c.font = "19px sans-serif"; c.textAlign = "center"; c.textBaseline = "middle"; c.fillText(icon, 0, 1);
    c.restore();
    // distance label
    c.save();
    const distM = Math.round(dist(tx, ty, pl.x, pl.y) / 9);
    c.font = "700 11px 'Chakra Petch', monospace"; c.textAlign = "center"; c.textBaseline = "middle";
    c.lineWidth = 4; c.strokeStyle = "rgba(21,20,27,.9)"; c.strokeText(distM + "m", px, py + 36);
    c.fillStyle = "#fff9e7"; c.fillText(distM + "m", px, py + 36);
    c.restore();
  }
  function drawScreenOverlays(now) {
    const c = ctx, pl = S.player;
    if (S.flash > 0) {
      c.fillStyle = "rgba(" + S.flashColor + "," + (S.flash * 0.3) + ")";
      c.fillRect(0, 0, S.cw, S.ch);
    }
    // warm vignette
    const g = c.createRadialGradient(S.cw / 2, S.ch / 2, Math.min(S.cw, S.ch) * 0.34, S.cw / 2, S.ch / 2, Math.max(S.cw, S.ch) * 0.72);
    g.addColorStop(0, "rgba(21,20,27,0)"); g.addColorStop(1, "rgba(21,20,27,.36)");
    c.fillStyle = g; c.fillRect(0, 0, S.cw, S.ch);
    if (S.state === "play" && pl) {
      if (pl.boost > 0) {
        // speed streaks around the edges during turbo
        c.save();
        c.strokeStyle = "rgba(255,249,231,.6)"; c.lineCap = "round";
        const cx = S.cw / 2, cy = S.ch * 0.54;
        for (let i = 0; i < 34; i++) {
          const a = (i / 34) * TAU + ((i * 97) % 31) * 0.021 + now / 2600;
          const r1 = Math.min(S.cw, S.ch) * (0.5 + ((i * 37) % 10) * 0.022);
          const r2 = r1 + 70 + ((i * 13) % 5) * 24;
          c.lineWidth = i % 4 === 0 ? 3.5 : 2;
          c.beginPath(); c.moveTo(cx + Math.cos(a) * r1, cy + Math.sin(a) * r1 * 0.8); c.lineTo(cx + Math.cos(a) * r2, cy + Math.sin(a) * r2 * 0.8); c.stroke();
        }
        c.restore();
        const g2 = c.createRadialGradient(S.cw / 2, S.ch / 2, Math.min(S.cw, S.ch) * 0.3, S.cw / 2, S.ch / 2, Math.max(S.cw, S.ch) * 0.7);
        g2.addColorStop(0, "rgba(255,122,47,0)"); g2.addColorStop(1, "rgba(255,122,47,.22)");
        c.fillStyle = g2; c.fillRect(0, 0, S.cw, S.ch);
      }
      if (pl.immune > 0) {
        const a = 0.32 + 0.2 * Math.sin(now / 150);
        c.save(); c.strokeStyle = "rgba(138,216,255," + a + ")"; c.lineWidth = 7; c.strokeRect(5, 5, S.cw - 10, S.ch - 10);
        c.strokeStyle = "rgba(255,255,255,.35)"; c.lineWidth = 2; c.strokeRect(13, 13, S.cw - 26, S.ch - 26); c.restore();
      }
      drawOffscreenPointer(now);
    }
  }
  function render(now) {
    const c = ctx; if (!c) return;
    c.setTransform(dpr, 0, 0, dpr, 0, 0);
    c.clearRect(0, 0, S.cw, S.ch);
    c.fillStyle = "#f3b71c"; c.fillRect(0, 0, S.cw, S.ch);
    const shx = (Math.random() - 0.5) * S.shake, shy = (Math.random() - 0.5) * S.shake;
    c.save();
    c.translate(S.cw / 2 + shx, S.ch / 2 + shy);
    c.scale(S.zoom, S.zoom);
    c.translate(-S.camX, -S.camY);
    const hw = S.cw / (2 * S.zoom), hh = S.ch / (2 * S.zoom);
    const vx0 = S.camX - hw, vx1 = S.camX + hw, vy0 = S.camY - hh, vy1 = S.camY + hh;
    // ground
    c.fillStyle = "#f3b71c"; c.fillRect(vx0 - 20, vy0 - 20, vx1 - vx0 + 40, vy1 - vy0 + 40);
    if (dotPattern) { c.fillStyle = dotPattern; c.fillRect(vx0 - 20, vy0 - 20, vx1 - vx0 + 40, vy1 - vy0 + 40); }
    // road network
    drawRoads(c, vx0, vx1, vy0, vy1);
    // buildings
    for (let i = 0; i < S.buildings.length; i++) {
      const b = S.buildings[i];
      if (b.x > vx1 + 24 || b.x + b.w < vx0 - 24 || b.y > vy1 + 24 || b.y + b.h < vy0 - 24) continue;
      drawBuilding(c, b);
    }
    // routes, drop marker
    drawRoutesWorld(c, now);
    if (S.mode === "race") drawDropMarker(c, now);
    // crates
    for (let i = 0; i < S.crates.length; i++) {
      const cr = S.crates[i];
      if (cr.active && cr.x > vx0 - 40 && cr.x < vx1 + 40 && cr.y > vy0 - 40 && cr.y < vy1 + 40) drawCrate(c, cr, now);
    }
    // shock rings
    for (let i = 0; i < S.rings.length; i++) {
      const r = S.rings[i], t = 1 - clamp(r.life / r.max, 0, 1);
      c.save(); c.globalAlpha = 1 - t; c.strokeStyle = r.color; c.lineWidth = 10 * (1 - t) + 2; circ(c, r.x, r.y, r.r); c.stroke();
      c.strokeStyle = "rgba(255,249,231,.8)"; c.lineWidth = 3; circ(c, r.x, r.y, r.r * 0.88); c.stroke(); c.restore();
    }
    // traffic
    for (let i = 0; i < S.traffic.length; i++) {
      const t = S.traffic[i];
      if (t.x > vx0 - 90 && t.x < vx1 + 90 && t.y > vy0 - 90 && t.y < vy1 + 90) drawTraffic(c, t);
    }
    // free parcel
    if (S.parcel && S.parcel.free) drawParcelFree(c, now);
    // bots
    for (let i = 0; i < S.bots.length; i++) {
      const b = S.bots[i];
      if (b.x > vx0 - 90 && b.x < vx1 + 90 && b.y > vy0 - 90 && b.y < vy1 + 90) { drawScooter(c, b, false, now); drawStunStars(c, b, now); }
    }
    // player
    const pl = S.player;
    if (pl) {
      if (pl.immune > 0) drawImmunityAura(c, pl, now);
      drawScooter(c, pl, true, now);
      if (S.state !== "menu" && !pl.isMenuIdle) { drawStunStars(c, pl, now); drawPlayerMarker(c, pl, now); }
    }
    // particles and floating texts
    drawParticles(c);
    drawFloats(c);
    c.restore();
    drawScreenOverlays(now);
  }
  function loop(now) {
    if (!S.running) return;
    const dt = Math.min(0.036, Math.max(0.0005, (now - S.last) / 1000));
    S.last = now;
    if (S.state === "menu") {
      updateTraffic(dt); updateParticles(dt); updateCamera(dt);
    } else if (S.state === "countdown") {
      updateCountdown(dt); updateTraffic(dt); updateParticles(dt); updateCamera(dt);
    } else if (S.state === "play") {
      updatePlay(dt); updateParticles(dt); updateCamera(dt);
    } else if (S.state === "over") {
      updateTraffic(dt * 0.35); updateParticles(dt); updateCamera(dt);
    }
    if (S.state !== "paused" && S.state !== "closed") {
      S.hudTimer -= dt;
      if (S.hudTimer <= 0) { S.hudTimer = 0.055; updateHud(false); }
    }
    render(now);
    S.raf = requestAnimationFrame(loop);
  }

  /* ---------------- Public API ---------------- */
  function openGame() {
    stats = loadStats();
    open();
  }
  window.DeliveryGame = {
    open: openGame,
    close: close,
    start: startRun,
    pause: function () { pauseGame("user"); },
    resume: resumeGame,
    autoPause: autoPause,
    isRunning: function () { return S.state === "play" || S.state === "countdown"; },
    getStats: function () { stats = loadStats(); return stats; },
    _debug: function () { return { state: S.state, mode: S.mode, player: S.player, bots: S.bots, parcel: S.parcel, timeLeft: S.timeLeft, rank: S.rank, dropX: S.dropX, dropY: S.dropY, dropNode: S.dropNode, pickNode: S.pickNode, startNode: S.startNode }; }
  };
  setupTouch();
})();
