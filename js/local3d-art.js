/* Gully Arcade — Mumbai Local 3D: original Three.js art factory.
   Everything is built procedurally from primitives + canvas textures so the
   game stays offline-friendly, original and tiny on the wire. */
(function () {
  "use strict";
  const TAU = Math.PI * 2;
  const ROUTE_MAX = 2750;
  const SEG_LEN = 24;
  const WORLD_Z0 = -130;

  const LIVERIES = [
    { name: "legacy", main: "#d9d1bd", upper: "#ece5d4", stripe: "#9c2d27", stripe2: "#d8a23c", roof: "#8f96a4", trim: "#2a2e40", litA: "#ffd17a", litB: "#ffb554", rug: 0.72, lit: 0.5 },
    { name: "purple", main: "#e3e4ea", upper: "#f3f3f7", stripe: "#6b2f8e", stripe2: "#b23a8e", roof: "#b9bfcc", trim: "#262a3c", litA: "#ffdf9c", litB: "#ffc46e", rug: 0.58, lit: 0.55 },
    { name: "ac",     main: "#dfe8f2", upper: "#f6f8fb", stripe: "#1f66c1", stripe2: "#62b0f0", roof: "#c3cbd6", trim: "#1b2740", litA: "#d7ecff", litB: "#a9d4ff", rug: 0.5,  lit: 0.62 }
  ];

  window.LocalArt = { create: createArt };

  function createArt(opts) {
    const THREE = opts.THREE, C = opts.Core, scene = opts.scene, renderer = opts.renderer;
    const maxAniso = Math.min(8, (opts.maxAniso || 4));
    let LOW = !!opts.lowGfx;
    const art = {};

    /* ============================================================
       Small helpers
       ============================================================ */
    function v3(r, g, b) { return new THREE.Vector3(r, g, b); }
    function rgbVec(c) { return new THREE.Vector3(c[0] / 255, c[1] / 255, c[2] / 255); }
    function mixArr(a, b, t) { return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t]; }
    function css(c) { return "rgb(" + Math.round(c[0]) + "," + Math.round(c[1]) + "," + Math.round(c[2]) + ")"; }
    function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }
    function lerp(a, b, t) { return a + (b - a) * t; }
    function hexRgb01(hex) {
      if (Array.isArray(hex)) return [hex[0] / 255, hex[1] / 255, hex[2] / 255];
      let h = String(hex || "#ffffff").replace("#", "");
      if (h.length === 3) h = h[0] + h[0] + h[1] + h[1] + h[2] + h[2];
      return [parseInt(h.slice(0, 2), 16) / 255, parseInt(h.slice(2, 4), 16) / 255, parseInt(h.slice(4, 6), 16) / 255];
    }
    function rng(seed) {
      let s = (seed >>> 0) || 1;
      return function () { s ^= s << 13; s ^= s >>> 17; s ^= s << 5; s >>>= 0; return s / 4294967296; };
    }

    function canvasTex(w, h, draw, opts2) {
      const c = document.createElement("canvas");
      c.width = w; c.height = h;
      const g = c.getContext("2d");
      draw(g, w, h);
      const t = new THREE.CanvasTexture(c);
      t.colorSpace = THREE.SRGBColorSpace;
      t.anisotropy = maxAniso;
      if (opts2 && opts2.repeat) { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(opts2.repeat[0], opts2.repeat[1]); }
      t.needsUpdate = true;
      return t;
    }
    function rrect(g, x, y, w, h, r) {
      r = Math.min(r, w / 2, h / 2);
      g.beginPath();
      g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r);
      g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath();
    }
    function fitText(g, text, maxW, basePx, weight, family) {
      let px = basePx;
      do {
        g.font = weight + " " + px + "px " + family;
        if (g.measureText(text).width <= maxW) break;
        px -= 2;
      } while (px > 12);
      return px;
    }

    /* Generic geometry cache */
    const GEO = {};
    const UNIT_BOX = new THREE.BoxGeometry(1, 1, 1);
    const UNIT_CYL = new THREE.CylinderGeometry(0.5, 0.5, 1, 12);
    const UNIT_CYL8 = new THREE.CylinderGeometry(0.5, 0.5, 1, 8);
    const UNIT_SPHERE = new THREE.SphereGeometry(1, 16, 12);
    const UNIT_SPHERE_LO = new THREE.SphereGeometry(1, 10, 8);
    const PLANE = new THREE.PlaneGeometry(1, 1);
    UNIT_BOX.userData.shared = true; UNIT_CYL.userData.shared = true; UNIT_CYL8.userData.shared = true;
    UNIT_SPHERE.userData.shared = true; UNIT_SPHERE_LO.userData.shared = true; PLANE.userData.shared = true;

    function capsuleGeo(r, len, radial) {
      const key = "cap_" + r.toFixed(3) + "_" + len.toFixed(3) + "_" + (radial || 8);
      if (!GEO[key]) GEO[key] = new THREE.CapsuleGeometry(r, len, 4, radial || 8);
      return GEO[key];
    }
    function torusGeo(r, tube, radialSeg, tubularSeg, arc) {
      const key = "tor_" + r.toFixed(3) + "_" + tube.toFixed(3) + "_" + (radialSeg || 8) + "_" + (tubularSeg || 16) + "_" + (arc === undefined ? TAU : arc).toFixed(3);
      if (!GEO[key]) GEO[key] = new THREE.TorusGeometry(r, tube, radialSeg || 8, tubularSeg || 16, arc === undefined ? TAU : arc);
      return GEO[key];
    }
    function mesh(geo, mat, x, y, z, parent) {
      const m = new THREE.Mesh(geo, mat);
      m.position.set(x || 0, y || 0, z || 0);
      if (parent) parent.add(m);
      return m;
    }
    function stdMat(color, rough, metal, extra) {
      return new THREE.MeshStandardMaterial(Object.assign({ color: new THREE.Color(color), roughness: rough === undefined ? 0.72 : rough, metalness: metal === undefined ? 0.04 : metal }, extra || {}));
    }
    function sharedMat(key, factory) {
      if (!GEO["mat_" + key]) GEO["mat_" + key] = factory();
      return GEO["mat_" + key];
    }
    function glowTexture() {
      if (TEX.glow) return TEX.glow;
      TEX.glow = canvasTex(96, 96, function (g, w, h) {
        const gr = g.createRadialGradient(w / 2, h / 2, 2, w / 2, h / 2, w / 2);
        gr.addColorStop(0, "rgba(255,255,255,0.95)");
        gr.addColorStop(0.28, "rgba(255,255,255,0.55)");
        gr.addColorStop(1, "rgba(255,255,255,0)");
        g.fillStyle = gr; g.fillRect(0, 0, w, h);
      });
      return TEX.glow;
    }
    function makeGlowSprite(color, scale, opacity) {
      const m = new THREE.SpriteMaterial({ map: glowTexture(), color: color, transparent: true, opacity: opacity === undefined ? 0.65 : opacity, blending: THREE.AdditiveBlending, depthWrite: false, fog: false });
      const s = new THREE.Sprite(m);
      s.scale.set(scale, scale, 1);
      return s;
    }

    /* ============================================================
       Textures
       ============================================================ */
    const TEX = {};

    function makeTicketTexture() {
      return canvasTex(256, 160, function (g, w, h) {
        g.clearRect(0, 0, w, h);
        const gr = g.createLinearGradient(0, 0, w, h);
        gr.addColorStop(0, "#ffe27a"); gr.addColorStop(0.5, "#ffc928"); gr.addColorStop(1, "#f0a512");
        g.fillStyle = gr; rrect(g, 6, 6, w - 12, h - 12, 22); g.fill();
        g.lineWidth = 6; g.strokeStyle = "#15131f"; rrect(g, 6, 6, w - 12, h - 12, 22); g.stroke();
        g.fillStyle = "#15131f";
        g.font = "400 54px Bangers, 'Arial Black', Impact, sans-serif"; g.textAlign = "center"; g.textBaseline = "middle";
        g.fillText("TICKET", w / 2, 60);
        g.font = "700 20px 'Chakra Petch', Arial, sans-serif";
        g.fillText("WESTERN LINE · LOCAL", w / 2, 102);
        g.fillStyle = "#c9202a"; g.fillRect(28, 122, w - 56, 8);
        g.fillStyle = "#15131f";
        for (let i = 0; i < 6; i++) { g.beginPath(); g.arc(34 + i * 38, 138, 4, 0, TAU); g.fill(); }
        g.fillStyle = "rgba(21,19,31,.75)"; g.beginPath(); g.arc(w - 40, 34, 13, 0, TAU); g.fill();
      });
    }

    function drawSilhouette(g, x, y, s, col) {
      g.fillStyle = col || "rgba(20,22,38,.72)";
      g.beginPath(); g.arc(x, y - s * 0.35, s * 0.26, 0, TAU); g.fill();
      g.beginPath(); g.ellipse(x, y + s * 0.35, s * 0.42, s * 0.36, 0, Math.PI, TAU); g.fill();
    }

    function makeCoachSide(liv, seed) {
      const W = 1024, H = 256;
      const rnd = rng(seed);
      const wins = [];
      for (let i = 0; i < 8; i++) {
        const x = 150 + i * 92;
        if (i === 3) continue; // centre door / gangway panel
        wins.push({ x: x, y: 44, w: 78, h: 86, lit: rnd() < liv.lit });
      }
      // door windows
      const doors = [{ x: 48, w: 86 }, { x: 404, w: 86 }, { x: 890, w: 86 }];
      doors.forEach(function (d) { wins.push({ x: d.x + 16, y: 50, w: d.w - 32, h: 70, lit: rnd() < liv.lit * 0.8, door: true }); });

      const map = canvasTex(W, H, function (g) {
        const gr = g.createLinearGradient(0, 0, 0, H);
        gr.addColorStop(0, liv.upper); gr.addColorStop(0.55, liv.main); gr.addColorStop(1, liv.main);
        g.fillStyle = gr; g.fillRect(0, 0, W, H);
        // roof gutter shadow
        g.fillStyle = "rgba(20,24,38,.5)"; g.fillRect(0, 0, W, 12);
        g.fillStyle = "rgba(255,255,255,.25)"; g.fillRect(0, 12, W, 4);
        // livery stripes
        g.fillStyle = liv.stripe; g.fillRect(0, 166, W, 40);
        g.fillStyle = liv.stripe2; g.fillRect(0, 156, W, 9);
        g.fillStyle = "rgba(0,0,0,.28)"; g.fillRect(0, 204, W, 6);
        // lower skirt
        const sk = g.createLinearGradient(0, 210, 0, H);
        sk.addColorStop(0, "#343a4c"); sk.addColorStop(1, "#141824");
        g.fillStyle = sk; g.fillRect(0, 210, W, H - 210);
        // panel seams
        g.strokeStyle = "rgba(20,24,38,.28)"; g.lineWidth = 2;
        for (let x = 0; x <= W; x += 128) { g.beginPath(); g.moveTo(x, 12); g.lineTo(x, 210); g.stroke(); }
        // doors
        doors.forEach(function (d) {
          g.fillStyle = "rgba(255,255,255,.16)"; g.fillRect(d.x, 26, d.w, 184);
          g.strokeStyle = "rgba(16,20,34,.55)"; g.lineWidth = 3; g.strokeRect(d.x, 26, d.w, 184);
          g.beginPath(); g.moveTo(d.x + d.w / 2, 26); g.lineTo(d.x + d.w / 2, 210); g.stroke();
          g.fillStyle = "rgba(16,20,34,.6)"; g.fillRect(d.x + d.w / 2 - 10, 112, 8, 24); g.fillRect(d.x + d.w / 2 + 3, 112, 8, 24);
        });
        // windows
        wins.forEach(function (w, i) {
          rrect(g, w.x, w.y, w.w, w.h, 14);
          if (w.lit) {
            const wg = g.createLinearGradient(0, w.y, 0, w.y + w.h);
            wg.addColorStop(0, "#fff0c0"); wg.addColorStop(0.5, liv.litA); wg.addColorStop(1, liv.litB);
            g.fillStyle = wg; g.fill();
            if (rnd() < 0.6) drawSilhouette(g, w.x + w.w * (0.3 + rnd() * 0.4), w.y + w.h * 0.86, w.h * 0.62, "rgba(38,30,46,.68)");
          } else {
            const wg = g.createLinearGradient(0, w.y, 0, w.y + w.h);
            wg.addColorStop(0, "#2b3d63"); wg.addColorStop(0.5, "#172641"); wg.addColorStop(1, "#0e1628");
            g.fillStyle = wg; g.fill();
            g.save(); g.beginPath(); rrect(g, w.x, w.y, w.w, w.h, 14); g.clip();
            g.fillStyle = "rgba(255,255,255,.12)";
            g.beginPath(); g.moveTo(w.x + w.w * 0.1, w.y); g.lineTo(w.x + w.w * 0.42, w.y); g.lineTo(w.x + w.w * 0.12, w.y + w.h); g.lineTo(w.x - 0.2 * w.w, w.y + w.h); g.closePath(); g.fill();
            g.restore();
          }
          g.lineWidth = 4; g.strokeStyle = "rgba(18,22,36,.72)"; rrect(g, w.x, w.y, w.w, w.h, 14); g.stroke();
          g.lineWidth = 2; g.strokeStyle = "rgba(255,255,255,.28)"; g.beginPath(); g.moveTo(w.x + 6, w.y + 4); g.lineTo(w.x + w.w - 6, w.y + 4); g.stroke();
        });
        // lettering
        g.fillStyle = "rgba(20,24,38,.78)";
        g.font = "700 16px 'Chakra Petch', Arial, sans-serif"; g.textAlign = "left"; g.textBaseline = "middle";
        g.fillText("WESTERN RAILWAY · MUMBAI LOCAL", 44, 238);
        g.textAlign = "right";
        g.fillStyle = "rgba(255,255,255,.82)";
        g.fillText("WR " + (21000 + Math.floor(rnd() * 6000)), W - 40, 238);
        g.fillStyle = "rgba(255,255,255,.55)"; g.font = "700 14px 'Chakra Petch', Arial, sans-serif";
        g.fillText("सीट नंबर · " + (1 + Math.floor(rnd() * 9)), W - 170, 42);
      });

      const em = canvasTex(W, H, function (g) {
        g.fillStyle = "#000"; g.fillRect(0, 0, W, H);
        wins.forEach(function (w) {
          if (!w.lit) return;
          rrect(g, w.x, w.y, w.w, w.h, 14);
          const wg = g.createLinearGradient(0, w.y, 0, w.y + w.h);
          wg.addColorStop(0, "#fff6dc"); wg.addColorStop(0.5, liv.litA); wg.addColorStop(1, liv.litB);
          g.fillStyle = wg; g.fill();
        });
        // destination strip & marker lights
        g.fillStyle = "#ffb545"; g.fillRect(586, 26, 150, 14);
        g.fillStyle = "#ff5a3c"; g.beginPath(); g.arc(30, 150, 7, 0, TAU); g.fill();
      });

      const roof = canvasTex(256, 512, function (g, w, h) {
        g.fillStyle = liv.roof; g.fillRect(0, 0, w, h);
        const rnd2 = rng(seed + 9);
        for (let y = 0; y < h; y += 12) {
          g.strokeStyle = "rgba(22,26,40," + (0.12 + rnd2() * 0.1).toFixed(2) + ")";
          g.lineWidth = 2; g.beginPath(); g.moveTo(0, y); g.lineTo(w, y); g.stroke();
          g.strokeStyle = "rgba(255,255,255,.08)"; g.beginPath(); g.moveTo(0, y + 2); g.lineTo(w, y + 2); g.stroke();
        }
        g.fillStyle = "rgba(22,26,40,.3)"; g.fillRect(0, 0, 16, h); g.fillRect(w - 16, 0, 16, h);
        g.strokeStyle = "rgba(22,26,40,.32)"; g.lineWidth = 4; g.beginPath(); g.moveTo(w * 0.5, 0); g.lineTo(w * 0.5, h); g.stroke();
        // grime streaks
        for (let i = 0; i < 16; i++) {
          const x = rnd2() * w, y0 = rnd2() * h, len = 30 + rnd2() * 90;
          g.strokeStyle = "rgba(30,26,36," + (0.05 + rnd2() * 0.09).toFixed(2) + ")";
          g.lineWidth = 2 + rnd2() * 5; g.beginPath(); g.moveTo(x, y0); g.lineTo(x + (rnd2() - 0.5) * 10, y0 + len); g.stroke();
        }
        // vents
        g.fillStyle = "rgba(22,26,40,.35)";
        for (let i = 0; i < 4; i++) { rrect(g, 30, 50 + i * 120, 34, 44, 6); g.fill(); rrect(g, w - 64, 50 + i * 120, 34, 44, 6); g.fill(); }
      });

      const end = canvasTex(256, 256, function (g, w, h) {
        const gr = g.createLinearGradient(0, 0, 0, h);
        gr.addColorStop(0, liv.upper); gr.addColorStop(0.6, liv.main); gr.addColorStop(1, "#2a2f40");
        g.fillStyle = gr; g.fillRect(0, 0, w, h);
        g.fillStyle = "rgba(20,24,38,.55)"; g.fillRect(0, 0, w, 12);
        g.fillStyle = liv.stripe; g.fillRect(0, 150, w, 30); g.fillStyle = liv.stripe2; g.fillRect(0, 142, w, 7);
        // gangway door
        rrect(g, 62, 62, 132, 176, 12); g.fillStyle = "#1a2136"; g.fill();
        g.lineWidth = 5; g.strokeStyle = "rgba(10,13,24,.8)"; rrect(g, 62, 62, 132, 176, 12); g.stroke();
        rrect(g, 80, 84, 96, 56, 8); g.fillStyle = "rgba(12,20,38,.92)"; g.fill();
        g.fillStyle = "rgba(255,255,255,.1)"; g.fillRect(86, 88, 30, 48);
        g.fillStyle = "#f4c321"; g.beginPath(); g.arc(128, 190, 8, 0, TAU); g.fill();
        // marker lamps
        [[34, 38, "#ff5a3c"], [222, 38, "#ff5a3c"], [34, 112, "#ffd36b"], [222, 112, "#ffd36b"]].forEach(function (l) {
          g.fillStyle = "#10131f"; g.beginPath(); g.arc(l[0], l[1], 11, 0, TAU); g.fill();
          g.fillStyle = l[2]; g.beginPath(); g.arc(l[0], l[1], 6, 0, TAU); g.fill();
        });
        // hazard chevrons
        for (let i = 0; i < 9; i++) {
          g.fillStyle = i % 2 ? "#f4c321" : "#151722";
          g.beginPath(); g.moveTo(i * 30 - 6, 224); g.lineTo(i * 30 + 12, 224); g.lineTo(i * 30 + 28, 254); g.lineTo(i * 30 + 10, 254); g.closePath(); g.fill();
        }
        g.fillStyle = "rgba(228,232,240,.7)"; g.font = "700 15px 'Chakra Petch', Arial, sans-serif"; g.textAlign = "center";
        g.fillText("DON'T RIDE ON ROOF", 128, 48);
      });
      return { map: map, em: em, roof: roof, end: end };
    }

    function makeFacade(themeKey, variant) {
      const theme = C.THEMES[themeKey] || C.THEMES.suburb;
      const wall = theme.walls[variant % theme.walls.length];
      const cols = 5, rows = 12, W = 160, H = 320;
      const rnd = rng(101 + variant * 17 + themeKey.length * 7);
      const lit = [];
      for (let r = 0; r < rows; r++) { lit.push([]); for (let c = 0; c < cols; c++) lit[r].push(rnd() < 0.34 + (r / rows) * 0.12); }
      const map = canvasTex(W, H, function (g, w, h) {
        const gr = g.createLinearGradient(0, 0, 0, h);
        gr.addColorStop(0, wall); gr.addColorStop(1, "#141a2e");
        g.fillStyle = gr; g.fillRect(0, 0, w, h);
        // concrete bands
        g.fillStyle = "rgba(255,255,255,.06)";
        for (let r = 0; r < rows; r++) g.fillRect(0, Math.round(r * h / rows), w, 3);
        // windows
        for (let r = 0; r < rows; r++) {
          for (let c = 0; c < cols; c++) {
            const cw = w / cols, ch = h / rows;
            const x = c * cw + cw * 0.2, y = r * ch + ch * 0.2, ww = cw * 0.6, hh = ch * 0.56;
            if (lit[r][c]) {
              const wg = g.createLinearGradient(0, y, 0, y + hh);
              wg.addColorStop(0, "#fff0c4"); wg.addColorStop(1, "#ffbf68");
              g.fillStyle = wg;
            } else {
              const wg = g.createLinearGradient(0, y, 0, y + hh);
              wg.addColorStop(0, "#2a3a5e"); wg.addColorStop(1, "#0e1628");
              g.fillStyle = wg;
            }
            g.fillRect(x, y, ww, hh);
            g.fillStyle = "rgba(10,14,26,.55)"; g.fillRect(x + ww * 0.47, y, 2, hh);
            if (rnd() < 0.25) { g.fillStyle = "rgba(200,206,216,.55)"; g.fillRect(x - 3, y + hh + 1, ww + 6, 4); } // AC unit
          }
        }
        // rain streaks
        for (let i = 0; i < 12; i++) { g.fillStyle = "rgba(8,10,20,.12)"; g.fillRect(rnd() * w, 0, 2 + rnd() * 4, h); }
      });
      const em = canvasTex(W, H, function (g, w, h) {
        g.fillStyle = "#000"; g.fillRect(0, 0, w, h);
        const cw = w / cols, ch = h / rows;
        for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) {
          if (!lit[r][c]) continue;
          const x = c * cw + cw * 0.2, y = r * ch + ch * 0.2, ww = cw * 0.6, hh = ch * 0.56;
          const wg = g.createLinearGradient(0, y, 0, y + hh);
          wg.addColorStop(0, "#fff0c4"); wg.addColorStop(1, "#ffb45e");
          g.fillStyle = wg; g.fillRect(x, y, ww, hh);
          g.fillStyle = "#000"; g.fillRect(x + ww * 0.47, y, 2, hh);
        }
        // ground-floor shop glow
        g.fillStyle = "rgba(255,170,84,.34)"; g.fillRect(10, h - 26, w - 20, 20);
      });
      const mat = new THREE.MeshStandardMaterial({ map: map, emissiveMap: em, emissive: 0xffffff, emissiveIntensity: 0.25, roughness: 0.86, metalness: 0.04 });
      facadeMats.push(mat);
      return mat;
    }
    const facadeMats = [];
    const facadeCache = {};
    function getFacade(themeKey, variant) {
      const key = themeKey + "_" + (variant % 2);
      if (!facadeCache[key]) facadeCache[key] = makeFacade(themeKey, variant);
      return facadeCache[key];
    }

    /* ---------- Hoardings ---------- */
    const hoardTextures = [];
    const HOARD_DEFS = [
      { bg: ["#101c48", "#1b2f7a"], border: "#f4c321", kicker: "WESTERN LINE", big: "MUMBAI LOCAL", sub: "CHUK CHUK… BHAGO!", fg: "#fff6df", bigC: "#ffd23f" },
      { bg: ["#5a2d12", "#8f4a1f"], border: "#ffe1a6", kicker: "GARAM GARAM", big: "CUTTING CHAI", sub: "₹10 · CUTTING · KADAK", fg: "#fff3dc", bigC: "#ffe27a" },
      { bg: ["#134a34", "#1f7a4f"], border: "#ffe27a", kicker: "MUMBAI'S BURGER", big: "VADA PAV", sub: "TEZ · TIKHA · SASTA", fg: "#f7fff4", bigC: "#ffd23f" },
      { bg: ["#7a1420", "#c22835"], border: "#f7f1e3", kicker: "DABBA DELIVERY", big: "ON TIME", sub: "EVERY TIME · SINCE 1890", fg: "#fff7ea", bigC: "#ffe27a" },
      { bg: ["#123d7a", "#1f66c9"], border: "#ff9e3d", kicker: "SEASON 9", big: "GULLY CRICKET", sub: "NIGHT MATCH · 7:30 PM", fg: "#f4f9ff", bigC: "#ffb44a" },
      { bg: ["#0f3f52", "#1b6f77"], border: "#9fe7ff", kicker: "MONSOON SALE", big: "BHIGO AUR BACHO", sub: "UMBRELLA · 20% OFF", fg: "#f2fbff", bigC: "#9fe7ff", drops: true },
      { bg: ["#b0221b", "#e2482f"], border: "#ffe27a", kicker: "BEST BUS", big: "PUDHE CHALA!", sub: "MUMBAI KI LIFELINE", fg: "#fff8ea", bigC: "#ffe27a" },
      { bg: ["#3d102e", "#7a1f52"], border: "#ffcf4a", kicker: "FILMY NIGHTS", big: "SINGLE SCREEN", sub: "DOUBLE MAZA · HOUSE FULL", fg: "#fff3e0", bigC: "#ffcf4a" },
      { bg: ["#1b1b22", "#3a1a1f"], border: "#ff4b3e", kicker: "TICKET CHECKER", big: "HE IS BEHIND YOU", sub: "RUN · OR SHOW YOUR PASS", fg: "#ffe9e6", bigC: "#ff6a5e" },
      { bg: ["#f4c321", "#ffdc5e"], border: "#14172a", kicker: "GULLY ARCADE", big: "FREE TO PLAY", sub: "NO DOWNLOAD · NO LOGIN", fg: "#14172a", bigC: "#c9202a" }
    ];
    function getHoardTexture(i) {
      i = ((i % HOARD_DEFS.length) + HOARD_DEFS.length) % HOARD_DEFS.length;
      if (hoardTextures[i]) return hoardTextures[i];
      const d = HOARD_DEFS[i];
      hoardTextures[i] = canvasTex(512, 256, function (g, w, h) {
        const gr = g.createLinearGradient(0, 0, w, h);
        gr.addColorStop(0, d.bg[0]); gr.addColorStop(1, d.bg[1]);
        g.fillStyle = gr; g.fillRect(0, 0, w, h);
        if (d.drops) {
          g.strokeStyle = "rgba(200,240,255,.28)"; g.lineWidth = 3;
          for (let k = 0; k < 26; k++) { const x = (k * 53) % w, y = (k * 37) % h; g.beginPath(); g.moveTo(x, y); g.lineTo(x - 8, y + 24); g.stroke(); }
        }
        g.strokeStyle = d.border; g.lineWidth = 9; g.strokeRect(10, 10, w - 20, h - 20);
        g.fillStyle = d.flip || d.border; g.globalAlpha = 0.16; g.beginPath(); g.arc(w - 64, h - 60, 110, 0, TAU); g.fill(); g.globalAlpha = 1;
        g.textAlign = "center"; g.textBaseline = "middle";
        g.fillStyle = d.fg; g.font = "700 22px 'Chakra Petch', Arial, sans-serif";
        g.fillText(d.kicker, w / 2, 52);
        const px = fitText(g, d.big, w - 64, 84, "400", "Bangers, 'Arial Black', Impact, sans-serif");
        g.fillStyle = d.bigC; g.font = "400 " + px + "px Bangers, 'Arial Black', Impact, sans-serif";
        g.lineWidth = 8; g.strokeStyle = "rgba(10,10,18,.55)"; g.strokeText(d.big, w / 2, 128);
        g.fillText(d.big, w / 2, 128);
        g.fillStyle = d.fg; g.font = "700 21px 'Chakra Petch', Arial, sans-serif";
        g.fillText(d.sub, w / 2, 202);
      });
      return hoardTextures[i];
    }

    /* ---------- Station + section signage ---------- */
    function makeSignTextures(st) {
      const fob = canvasTex(1024, 224, function (g, w, h) {
        const gr = g.createLinearGradient(0, 0, w, 0);
        gr.addColorStop(0, "#0c1430"); gr.addColorStop(0.55, "#152657"); gr.addColorStop(1, "#0c1430");
        g.fillStyle = gr; g.fillRect(0, 0, w, h);
        g.fillStyle = "#f4c321"; g.fillRect(0, 0, w, 10); g.fillRect(0, h - 10, w, 10);
        // code block
        g.fillStyle = "#f4c321"; rrect(g, 26, 30, 170, 164, 14); g.fill();
        g.fillStyle = "#11152b"; g.textAlign = "center"; g.textBaseline = "middle";
        const cp = fitText(g, st.id, 150, 96, "400", "Bangers, 'Arial Black', Impact, sans-serif");
        g.font = "400 " + cp + "px Bangers, 'Arial Black', Impact, sans-serif";
        g.fillText(st.id, 111, 108);
        g.fillStyle = "rgba(12,16,34,.78)"; g.font = "700 15px 'Chakra Petch', Arial, sans-serif";
        g.fillText("WESTERN LINE", 111, 174);
        // kicker
        g.textAlign = "left"; g.fillStyle = "#ffcf4a"; g.font = "700 21px 'Chakra Petch', Arial, sans-serif";
        g.fillText((st.major ? "MAJOR STATION · " : "STATION · ") + (st.isStop ? "LOCAL HALT" : "PASSING"), 224, 42);
        // English name
        g.fillStyle = "#ffffff";
        const ep = fitText(g, st.en.toUpperCase(), 760, 96, "400", "Bangers, 'Arial Black', Impact, sans-serif");
        g.font = "400 " + ep + "px Bangers, 'Arial Black', Impact, sans-serif";
        g.lineWidth = 8; g.strokeStyle = "rgba(5,8,20,.72)"; g.strokeText(st.en.toUpperCase(), 222, 116);
        g.fillText(st.en.toUpperCase(), 222, 116);
        // regional names
        g.fillStyle = "#ffe08a"; g.font = "600 36px Mukta, 'Noto Sans Devanagari', sans-serif";
        g.fillText(st.mr + "  ·  " + st.hi, 224, 180);
      });
      const plat = canvasTex(640, 288, function (g, w, h) {
        g.fillStyle = "#f4c321"; g.fillRect(0, 0, w, h);
        g.strokeStyle = "#101426"; g.lineWidth = 16; g.strokeRect(8, 8, w - 16, h - 16);
        g.fillStyle = "#101426"; g.fillRect(0, 0, w, 58); g.fillRect(0, h - 58, w, 58);
        g.textAlign = "center"; g.textBaseline = "middle";
        g.fillStyle = "#ffd75a"; g.font = "700 24px 'Chakra Petch', Arial, sans-serif";
        g.fillText("WESTERN LINE · " + st.id + (st.isStop ? "" : " · PASSING"), w / 2, 30);
        g.fillStyle = "#fff3cf"; g.font = "700 18px 'Chakra Petch', Arial, sans-serif";
        g.fillText("MUMBAI LOCAL · SAFE TRAVEL", w / 2, h - 30);
        g.fillStyle = "#101426";
        const ep = fitText(g, st.en, w - 60, 104, "400", "Bangers, 'Arial Black', Impact, sans-serif");
        g.font = "400 " + ep + "px Bangers, 'Arial Black', Impact, sans-serif";
        g.fillText(st.en, w / 2, 118);
        g.font = "600 42px Mukta, 'Noto Sans Devanagari', sans-serif";
        g.fillStyle = "#1a2040";
        g.fillText(st.mr, w / 2, 190);
        g.font = "500 26px Mukta, 'Noto Sans Devanagari', sans-serif";
        g.fillStyle = "#3a2b10";
        g.fillText(st.hi, w / 2, 232);
      });
      return { fob: fob, plat: plat };
    }
    function makeSectionTexture(section, mode) {
      return canvasTex(1024, 208, function (g, w, h) {
        const gr = g.createLinearGradient(0, 0, w, h);
        gr.addColorStop(0, "#0c1430"); gr.addColorStop(0.5, "#1a2d68"); gr.addColorStop(1, "#0c1430");
        g.fillStyle = gr; g.fillRect(0, 0, w, h);
        g.fillStyle = "#f4c321"; g.fillRect(0, 0, w, 12); g.fillRect(0, h - 12, w, 12);
        g.fillStyle = "#ffd75a"; g.textAlign = "left"; g.textBaseline = "middle";
        g.font = "700 24px 'Chakra Petch', Arial, sans-serif";
        g.fillText("WESTERN RAILWAY  ·  " + mode.badge, 40, 48);
        g.fillStyle = "#ffffff";
        const sp = fitText(g, section.en, w - 330, 88, "400", "Bangers, 'Arial Black', Impact, sans-serif");
        g.font = "400 " + sp + "px Bangers, 'Arial Black', Impact, sans-serif";
        g.fillText(section.en, 38, 118);
        g.fillStyle = "#f4c321"; g.font = "700 26px 'Chakra Petch', Arial, sans-serif";
        g.fillText("SECTION SIGN · " + section.code + " · " + mode.from.toUpperCase() + " → " + mode.to.toUpperCase(), 42, 174);
        // arrows
        g.strokeStyle = "#f4c321"; g.lineWidth = 10; g.lineCap = "round"; g.lineJoin = "round";
        g.beginPath(); g.moveTo(w - 118, 104); g.lineTo(w - 52, 104); g.moveTo(w - 80, 72); g.lineTo(w - 48, 104); g.lineTo(w - 80, 136); g.stroke();
      });
    }

    /* ============================================================
       Sky, lights, fog
       ============================================================ */
    const skyUniforms = {
      uTop: { value: new THREE.Vector3(0.1, 0.25, 0.55) }, uMid: { value: new THREE.Vector3(0.6, 0.35, 0.35) }, uLow: { value: new THREE.Vector3(0.95, 0.65, 0.4) },
      uSun: { value: new THREE.Vector3(1, 0.9, 0.7) }, uHaze: { value: new THREE.Vector3(1, 0.7, 0.4) },
      uSunDir: { value: new THREE.Vector3(0.4, 0.2, 0.85).normalize() },
      uStar: { value: 0 }, uClouds: { value: 0.3 }, uFlash: { value: 0 }, uTime: { value: 0 }
    };
    const skyMat = new THREE.ShaderMaterial({
      uniforms: skyUniforms, side: THREE.BackSide, depthWrite: false, fog: false, toneMapped: false,
      vertexShader: "varying vec3 vDir; void main(){ vDir = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }",
      fragmentShader: [
        "uniform vec3 uTop, uMid, uLow, uSun, uHaze, uSunDir;",
        "uniform float uStar, uClouds, uFlash, uTime;",
        "varying vec3 vDir;",
        "float hash(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }",
        "float noise(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);",
        "  return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), f.x), mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), f.x), f.y); }",
        "float fbm(vec2 p){ float a = 0.5, s = 0.0; for (int i = 0; i < 4; i++) { s += a * noise(p); p *= 2.03; a *= 0.5; } return s; }",
        "void main(){",
        "  vec3 d = normalize(vDir);",
        "  float h = d.y;",
        "  vec3 col = mix(uLow, uMid, smoothstep(-0.04, 0.2, h));",
        "  col = mix(col, uTop, smoothstep(0.1, 0.68, h));",
        "  float horizon = pow(1.0 - clamp(abs(h), 0.0, 1.0), 7.0);",
        "  col += uHaze * horizon * 0.28;",
        "  vec3 sd3 = normalize(uSunDir);",
        "  float sd = max(dot(d, sd3), 0.0);",
        "  col += uSun * pow(sd, 42.0) * 0.5;",
        "  col += uSun * smoothstep(0.9990, 0.9997, sd) * 1.5;",
        "  vec2 sp = d.xz / max(0.25, d.y + 0.55) * 46.0;",
        "  float star = step(0.9945, hash(floor(sp))) * smoothstep(0.04, 0.35, h);",
        "  col += vec3(1.0, 0.93, 0.82) * star * uStar * (0.55 + 0.45 * sin(uTime * 2.0 + sp.x));",
        "  float base = fbm(vec2(d.x * 3.2 + uTime * 0.012, d.z * 3.2 + uTime * 0.006) + d.y * 2.2);",
        "  float fine = fbm(vec2(d.x * 9.0 - uTime * 0.02, d.y * 8.0 + d.z * 4.0));",
        "  float cloud = smoothstep(0.47, 0.76, base * 0.78 + fine * 0.3) * smoothstep(0.015, 0.32, h) * uClouds;",
        "  vec3 cloudDark = vec3(0.08, 0.10, 0.17);",
        "  vec3 cloudLit = mix(uMid, vec3(0.66, 0.69, 0.78), 0.5);",
        "  vec3 cCol = mix(cloudDark, cloudLit, smoothstep(0.35, 0.9, fine));",
        "  col = mix(col, cCol, clamp(cloud * 0.85, 0.0, 0.92));",
        "  col += vec3(0.72, 0.8, 1.0) * uFlash * 0.55;",
        "  gl_FragColor = vec4(col, 1.0);",
        "}"
      ].join("\n")
    });
    const skyDome = new THREE.Mesh(new THREE.SphereGeometry(620, 32, 18), skyMat);
    skyDome.frustumCulled = false; skyDome.renderOrder = -10;
    scene.add(skyDome);

    scene.fog = new THREE.Fog(0x8899aa, 80, 260);

    const hemi = new THREE.HemisphereLight(0xffffff, 0x3a3f58, 1.0);
    scene.add(hemi);
    const sun = new THREE.DirectionalLight(0xfff1d6, 2.2);
    sun.castShadow = !LOW;
    sun.shadow.mapSize.set(LOW ? 1024 : 2048, LOW ? 1024 : 2048);
    sun.shadow.camera.left = -24; sun.shadow.camera.right = 24; sun.shadow.camera.top = 26; sun.shadow.camera.bottom = -18;
    sun.shadow.camera.near = 1; sun.shadow.camera.far = 110;
    sun.shadow.bias = -0.0006; sun.shadow.normalBias = 0.05;
    scene.add(sun);
    scene.add(sun.target);
    const fill = new THREE.DirectionalLight(0x9fc4ff, 0.35);
    scene.add(fill);

    /* ============================================================
       Particle system (GPU points, CPU simulated)
       ============================================================ */
    const MAXP = LOW ? 220 : 460;
    const pPos = new Float32Array(MAXP * 3), pCol = new Float32Array(MAXP * 3), pSize = new Float32Array(MAXP);
    const pGeo = new THREE.BufferGeometry();
    pGeo.setAttribute("position", new THREE.BufferAttribute(pPos, 3));
    pGeo.setAttribute("aColor", new THREE.BufferAttribute(pCol, 3));
    pGeo.setAttribute("aSize", new THREE.BufferAttribute(pSize, 1));
    pGeo.setDrawRange(0, 0);
    const pUniforms = { uScale: { value: 600 } };
    const pMat = new THREE.ShaderMaterial({
      uniforms: pUniforms, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false, toneMapped: false,
      vertexShader: "attribute float aSize; attribute vec3 aColor; varying vec3 vColor; uniform float uScale; void main(){ vColor = aColor; vec4 mv = modelViewMatrix * vec4(position, 1.0); gl_PointSize = aSize * uScale / max(0.6, -mv.z); gl_Position = projectionMatrix * mv; }",
      fragmentShader: "varying vec3 vColor; void main(){ vec2 c = gl_PointCoord - 0.5; float d = length(c); if (d > 0.5) discard; float a = smoothstep(0.5, 0.1, d); gl_FragColor = vec4(vColor, a * 0.92); }"
    });
    const pPoints = new THREE.Points(pGeo, pMat);
    pPoints.frustumCulled = false; pPoints.renderOrder = 8;
    scene.add(pPoints);
    const particles = [];
    function emit(x, y, z, vx, vy, vz, life, size, color, gravity, drag) {
      if (particles.length >= MAXP) particles.shift();
      particles.push({ x: x, y: y, z: z, vx: vx, vy: vy, vz: vz, life: life, max: life, size: size, color: hexRgb01(color), g: gravity === undefined ? 6 : gravity, drag: drag === undefined ? 0.8 : drag });
    }
    function updateParticles(dt) {
      for (let i = particles.length - 1; i >= 0; i--) {
        const p = particles[i];
        p.life -= dt;
        if (p.life <= 0) { particles.splice(i, 1); continue; }
        p.vy -= p.g * dt;
        const f = Math.exp(-p.drag * dt);
        p.vx *= f; p.vz *= f;
        p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt;
        if (p.y < 0.03 && p.g > 0) { p.y = 0.03; p.vy *= -0.3; p.vx *= 0.6; p.vz *= 0.6; }
      }
      const n = particles.length;
      for (let i = 0; i < n; i++) {
        const p = particles[i], k = i * 3, u = clamp(p.life / p.max, 0, 1);
        pPos[k] = p.x; pPos[k + 1] = p.y; pPos[k + 2] = p.z;
        pCol[k] = p.color[0] * (0.5 + 0.5 * u); pCol[k + 1] = p.color[1] * (0.5 + 0.5 * u); pCol[k + 2] = p.color[2] * (0.5 + 0.5 * u);
        pSize[k] = 0; pSize[i] = p.size * (0.55 + 0.45 * u);
      }
      pGeo.setDrawRange(0, n);
      pGeo.attributes.position.needsUpdate = true;
      pGeo.attributes.aColor.needsUpdate = true;
      pGeo.attributes.aSize.needsUpdate = true;
    }
    art.updateParticles = updateParticles;
    art.clearParticles = function () { particles.length = 0; pGeo.setDrawRange(0, 0); };

    art.dust = function (x, y, z, power) {
      const n = 2 + Math.floor(Math.random() * 3);
      for (let i = 0; i < n * (power || 1); i++) {
        emit(x + (Math.random() - 0.5) * 0.5, y + 0.05, z + (Math.random() - 0.5) * 0.3, (Math.random() - 0.5) * 1.6, 0.5 + Math.random() * 1.0, -1.0 - Math.random() * 1.6, 0.35 + Math.random() * 0.2, 0.22 + Math.random() * 0.16, "#cfd9ee", 1.2, 1.5);
      }
    };
    art.burst = function (x, y, z, colors, n, speed, gravity) {
      for (let i = 0; i < n; i++) {
        const a = Math.random() * TAU, sp = (speed || 4) * (0.35 + Math.random() * 0.85);
        emit(x, y, z, Math.cos(a) * sp * 0.7, 0.6 + Math.random() * sp, Math.sin(a) * sp * 0.7 + 1.2, 0.5 + Math.random() * 0.35, 0.2 + Math.random() * 0.22, colors[i % colors.length], gravity === undefined ? 8 : gravity, 0.9);
      }
    };
    art.trail = function (x, y, z, color, size, life) {
      emit(x + (Math.random() - 0.5) * 0.35, y + Math.random() * 0.4, z + (Math.random() - 0.5) * 0.6, (Math.random() - 0.5) * 0.8, Math.random() * 0.8, -2 - Math.random() * 2.5, life || 0.45, size || 0.34, color, -0.5, 1.8);
    };
    art.confetti = function (x, z, n) {
      const cols = ["#f4c321", "#ff6a5e", "#4dd0a8", "#ffffff", "#4f8ff7", "#ff9f43"];
      for (let i = 0; i < (n || 70); i++) {
        emit(x + (Math.random() - 0.5) * 7, 0.6 + Math.random() * 3, z - 3 + Math.random() * 13, (Math.random() - 0.5) * 3.2, 2 + Math.random() * 4.5, (Math.random() - 0.5) * 3, 1.3 + Math.random() * 0.8, 0.22 + Math.random() * 0.18, cols[i % cols.length], 4.2, 0.7);
      }
    };
    art.steam = function (x, y, z, color) {
      emit(x + (Math.random() - 0.5) * 0.2, y, z + (Math.random() - 0.5) * 0.2, (Math.random() - 0.5) * 0.35, 0.9 + Math.random() * 0.7, -0.4, 0.8, 0.3 + Math.random() * 0.2, color || "#ffffff", -0.4, 0.6);
    };

    /* ============================================================
       Rain + lightning
       ============================================================ */
    const rainGroup = new THREE.Group();
    scene.add(rainGroup);
    const RAIN_N = LOW ? 170 : 440;
    const rainPos = new Float32Array(RAIN_N * 2 * 3);
    const rainGeo = new THREE.BufferGeometry();
    rainGeo.setAttribute("position", new THREE.BufferAttribute(rainPos, 3));
    const rainMat = new THREE.LineBasicMaterial({ color: 0xbfd6ff, transparent: true, opacity: 0, depthWrite: false, fog: false });
    const rainLines = new THREE.LineSegments(rainGeo, rainMat);
    rainLines.frustumCulled = false; rainLines.visible = false;
    rainGroup.add(rainLines);
    const rainDrops = [];
    for (let i = 0; i < RAIN_N; i++) rainDrops.push({ x: (Math.random() - 0.5) * 30, y: Math.random() * 15, z: -8 + Math.random() * 34, s: 0.8 + Math.random() * 0.7 });
    function updateRain(dt, rain, wind, time, anchorX, anchorZ) {
      rainGroup.position.set(anchorX, 0, anchorZ);
      if (rain < 0.015) { rainLines.visible = false; return; }
      rainLines.visible = true;
      rainMat.opacity = clamp(0.18 + rain * 0.5, 0, 0.72);
      const len = 0.55 + rain * 0.55, slant = -0.12 - wind * 0.09;
      for (let i = 0; i < RAIN_N; i++) {
        const d = rainDrops[i];
        const fall = (22 + d.s * 11) * dt;
        d.y -= fall; d.x += slant * fall * (0.35 + wind * 0.3);
        if (d.y < -0.5) { d.y += 15.5; d.x = (Math.random() - 0.5) * 30; d.z = -8 + Math.random() * 34; }
        if (d.x < -16) d.x += 32; else if (d.x > 16) d.x -= 32;
        const k = i * 6;
        rainPos[k] = d.x; rainPos[k + 1] = d.y; rainPos[k + 2] = d.z;
        rainPos[k + 3] = d.x + slant * len * 0.5; rainPos[k + 4] = d.y + len * 1.6; rainPos[k + 5] = d.z;
      }
      rainGeo.attributes.position.needsUpdate = true;
    }

    const boltGeo = new THREE.BufferGeometry();
    const BOLT_SEGS = 14;
    const boltPos = new Float32Array(BOLT_SEGS * 2 * 3);
    boltGeo.setAttribute("position", new THREE.BufferAttribute(boltPos, 3));
    const boltMat = new THREE.LineBasicMaterial({ color: 0xf2f8ff, transparent: true, opacity: 1, depthWrite: false, blending: THREE.AdditiveBlending, fog: false });
    const boltLine = new THREE.LineSegments(boltGeo, boltMat);
    boltLine.frustumCulled = false; boltLine.visible = false;
    scene.add(boltLine);
    let lastBoltSeed = -1;
    function updateBolt(seed, alpha, anchorX, anchorZ) {
      if (alpha <= 0.01) { boltLine.visible = false; return; }
      boltLine.visible = true;
      boltLine.position.set(anchorX, 0, anchorZ);
      boltMat.opacity = clamp(alpha, 0, 1);
      if (seed !== lastBoltSeed) {
        lastBoltSeed = seed;
        const h1 = C.hash2(seed, 3), h2 = C.hash2(seed, 7);
        const x0 = (h1 - 0.5) * 90 + 15, z0 = 150 + h2 * 50, yTop = 78, yBot = 14;
        let px = x0, py = yTop, pz = z0;
        for (let i = 0; i < BOLT_SEGS; i++) {
          const u = (i + 1) / BOLT_SEGS;
          const nx = x0 + (C.hash2(seed + i * 13, 11) - 0.5) * 28 * u + (h1 - 0.5) * 20 * u;
          const ny = yTop + (yBot - yTop) * u;
          const nz = z0 + (C.hash2(seed + i * 17, 23) - 0.5) * 16 * u;
          const k = i * 6;
          boltPos[k] = px; boltPos[k + 1] = py; boltPos[k + 2] = pz;
          boltPos[k + 3] = nx; boltPos[k + 4] = ny; boltPos[k + 5] = nz;
          px = nx; py = ny; pz = nz;
        }
        boltGeo.attributes.position.needsUpdate = true;
      }
    }

    /* ============================================================
       Static world: ground, ballast, rails, sleepers, wires
       ============================================================ */
    const staticGroup = new THREE.Group();
    scene.add(staticGroup);
    const trackCenters = [C.TRACK_OUTER[0], C.LANES[0], C.LANES[1], C.LANES[2], C.TRACK_OUTER[1]];
    (function buildStaticWorld() {
      const len = ROUTE_MAX - WORLD_Z0 + 30, zMid = (ROUTE_MAX + WORLD_Z0) / 2 + 15;
      const soil = stdMat("#1f2130", 0.95, 0.0);
      const gnd = mesh(UNIT_BOX, soil, 0, C.GROUND_Y - 0.3, zMid, staticGroup);
      gnd.scale.set(220, 0.6, len); gnd.receiveShadow = false;
      const ballastMat = stdMat("#3b3441", 0.95, 0.02);
      const bal = mesh(UNIT_BOX, ballastMat, 0, C.GROUND_Y + 0.1, zMid, staticGroup);
      bal.scale.set(28.2, 0.32, len);
      // concrete edge / service walkways beside corridor
      const kerb = stdMat("#4a4c5c", 0.9, 0.02);
      [-1, 1].forEach(function (s) {
        const k = mesh(UNIT_BOX, kerb, s * 14.35, C.GROUND_Y + 0.06, zMid, staticGroup);
        k.scale.set(1.2, 0.36, len);
      });
      // rails
      const railMat = stdMat("#a9b3c7", 0.32, 0.85);
      const railSide = stdMat("#4e5567", 0.6, 0.5);
      trackCenters.forEach(function (cx) {
        [-0.72, 0.72].forEach(function (dx) {
          const r = mesh(UNIT_BOX, railMat, cx + dx, C.RAIL_Y - 0.08, zMid, staticGroup);
          r.scale.set(0.11, 0.16, len);
          const foot = mesh(UNIT_BOX, railSide, cx + dx, C.RAIL_Y - 0.17, zMid, staticGroup);
          foot.scale.set(0.2, 0.05, len);
        });
      });
      // sleepers
      const sleeperMat = stdMat("#443a37", 0.92, 0.02);
      const spacing = LOW ? 2.4 : 1.2;
      const per = Math.floor(len / spacing);
      const inst = new THREE.InstancedMesh(UNIT_BOX, sleeperMat, per * trackCenters.length);
      inst.instanceMatrix.setUsage(THREE.StaticDrawUsage);
      const mtx = new THREE.Matrix4(), q = new THREE.Quaternion(), sc = new THREE.Vector3(2.5, 0.11, 0.26), ps = new THREE.Vector3();
      let idx = 0;
      trackCenters.forEach(function (cx) {
        for (let i = 0; i < per; i++) {
          ps.set(cx, C.GROUND_Y + 0.33, WORLD_Z0 + i * spacing);
          mtx.compose(ps, q, sc);
          inst.setMatrixAt(idx++, mtx);
        }
      });
      inst.count = idx; inst.instanceMatrix.needsUpdate = true; inst.frustumCulled = false;
      staticGroup.add(inst);
      // overhead wires (high above the roofs so they never cross the runner)
      const wireMat = stdMat("#14161f", 0.7, 0.3);
      trackCenters.forEach(function (cx) {
        const w = mesh(UNIT_BOX, wireMat, cx, 5.55, zMid, staticGroup);
        w.scale.set(0.035, 0.035, len);
        const m = mesh(UNIT_BOX, wireMat, cx, 5.95, zMid, staticGroup);
        m.scale.set(0.022, 0.022, len);
      });
      // distant sea / horizon strip for when no buildings
      const horizonMat = new THREE.MeshBasicMaterial({ color: 0x182238, fog: true });
      const hz = mesh(UNIT_BOX, horizonMat, 0, C.GROUND_Y - 1.0, zMid, staticGroup);
      hz.scale.set(600, 0.8, len + 400);
    })();

    /* ============================================================
       Playable lane trains (coach pools)
       ============================================================ */
    const laneMats = [];
    const lanePools = [[], [], []];
    const LANE_POOL_HIGH = 9, LANE_POOL_LOW = 8;
    (function buildLaneTrains() {
      const coachGeo = new THREE.BoxGeometry(C.TRAIN_HALF * 2, 3.0, C.COACH_BODY_LEN);
      const underMat = stdMat("#1b1f2c", 0.8, 0.2);
      for (let lane = 0; lane < 3; lane++) {
        const liv = LIVERIES[lane];
        const tx = makeCoachSide(liv, 500 + lane * 37);
        const sideMat = new THREE.MeshStandardMaterial({ map: tx.map, emissiveMap: tx.em, emissive: 0xffffff, emissiveIntensity: 0.3, roughness: liv.rug, metalness: 0.18 });
        const roofMat = new THREE.MeshStandardMaterial({ map: tx.roof, roughness: 0.62, metalness: 0.28, color: 0xffffff });
        const endMat = new THREE.MeshStandardMaterial({ map: tx.end, roughness: 0.6, metalness: 0.15 });
        const mats = [sideMat, sideMat, roofMat, underMat, endMat, endMat];
        laneMats.push({ side: sideMat, roof: roofMat, baseRug: liv.rug, baseMetal: 0.18 });
        const pool = lanePools[lane];
        const n = LANE_POOL_HIGH;
        for (let i = 0; i < n; i++) {
          const g = new THREE.Group();
          const body = mesh(coachGeo, mats, 0, -1.5, 0, g);
          body.castShadow = !LOW; body.receiveShadow = true;
          const under = mesh(UNIT_BOX, underMat, 0, -3.45, 0, g);
          under.scale.set(2.2, 0.9, C.COACH_BODY_LEN - 3.2);
          // roof edge conduits keep the centre walkable but break up the silhouette
          const ductMat = lane === 2 ? stdMat("#8d99ad", 0.5, 0.4) : stdMat("#7a8295", 0.6, 0.35);
          [-1, 1].forEach(function (s) {
            const d = mesh(UNIT_BOX, ductMat, 0, 0, 0, g);
            d.position.set(s * 1.22, 0.07, 0); d.scale.set(0.16, 0.14, C.COACH_BODY_LEN - 1.4);
          });
          const vent = mesh(UNIT_BOX, ductMat, 0, 0, 0, g);
          vent.position.set(0, 0.045, C.COACH_BODY_LEN * 0.22); vent.scale.set(0.7, 0.09, 1.4);
          g.userData.k = null;
          lanePools[lane].push(g);
          scene.add(g);
        }
      }
    })();
    // Rounded end-cap hazard strips on the roof edges
    const hazardTex = canvasTex(128, 32, function (g, w, h) {
      for (let i = 0; i < 8; i++) { g.fillStyle = i % 2 ? "#f4c321" : "#171a26"; g.beginPath(); g.moveTo(i * 18 - 6, h); g.lineTo(i * 18 + 6, 0); g.lineTo(i * 18 + 20, 0); g.lineTo(i * 18 + 8, h); g.fill(); }
    });
    const hazardMat = new THREE.MeshStandardMaterial({ map: hazardTex, roughness: 0.6, metalness: 0.1, emissive: 0xf4c321, emissiveIntensity: 0.25, emissiveMap: hazardTex });

    art.resetLaneTrains = function () {
      for (let lane = 0; lane < 3; lane++) for (let i = 0; i < lanePools[lane].length; i++) lanePools[lane][i].userData.k = null;
    };
    art.updateLaneTrains = function (playerZ) {
      const n = LOW ? LANE_POOL_LOW : LANE_POOL_HIGH;
      for (let lane = 0; lane < 3; lane++) {
        const base = C.GAP_START + C.GAP_PHASES[lane];
        // k0 is the first coach index whose centre is still near/behind the camera
        const k0 = Math.floor((playerZ - 46 - base) / C.COACH_LEN);
        const pool = lanePools[lane];
        for (let s = 0; s < n; s++) {
          const k = k0 + s;
          const slot = ((k % n) + n) % n;
          const g = pool[slot];
          if (g.userData.k !== k) { g.userData.k = k; g.position.set(C.LANES[lane], 0, C.coachCenter(lane, k)); }
        }
        // Pools are built at full size so toggling quality never runs out of coaches;
        // low graphics simply parks the unused tail.
        for (let s = n; s < pool.length; s++) { pool[s].visible = false; pool[s].userData.k = null; }
      }
    };

    /* ============================================================
       Outer passing trains
       ============================================================ */
    const outerTrains = [];
    const outerMats = [];
    (function buildOuterTrains() {
      const styles = [0, 1, 2];
      for (let t = 0; t < 3; t++) {
        const liv = LIVERIES[styles[t]];
        const tx = makeCoachSide(liv, 900 + t * 53);
        const sideMat = new THREE.MeshStandardMaterial({ map: tx.map, emissiveMap: tx.em, emissive: 0xffffff, emissiveIntensity: 0.35, roughness: liv.rug, metalness: 0.2 });
        const roofMat = new THREE.MeshStandardMaterial({ map: tx.roof, roughness: 0.6, metalness: 0.3 });
        const endMat = new THREE.MeshStandardMaterial({ map: tx.end, roughness: 0.6, metalness: 0.15 });
        const underMat = stdMat("#181c28", 0.85, 0.2);
        outerMats.push({ side: sideMat, roof: roofMat, baseRug: liv.rug });
        const group = new THREE.Group();
        const lenOne = 21.2, gap = 0.8, coaches = 4;
        for (let c = 0; c < coaches; c++) {
          const coachGeo = new THREE.BoxGeometry(2.9, 2.9, lenOne);
          const body = mesh(coachGeo, [sideMat, sideMat, roofMat, underMat, endMat, endMat], 0, -1.45, 0, group);
          body.position.z = (c - (coaches - 1) / 2) * (lenOne + gap);
          body.castShadow = false; body.receiveShadow = false;
          const under = mesh(UNIT_BOX, underMat, 0, -3.35, body.position.z, group);
          under.scale.set(2.1, 0.85, lenOne - 3);
        }
        // pantograph silhouette on the roof
        const pantoMat = stdMat("#242938", 0.5, 0.5);
        const pb = mesh(UNIT_BOX, pantoMat, 0, 0.55, lenOne * 0.35, group); pb.scale.set(0.1, 1.0, 0.1); pb.rotation.x = 0.5;
        const pt = mesh(UNIT_BOX, pantoMat, 0, 1.05, lenOne * 0.35, group); pt.scale.set(1.4, 0.07, 0.3);
        // twin headlights + glow at both ends
        const lampMat = new THREE.MeshBasicMaterial({ color: 0xfff2cf, fog: false });
        [-1, 1].forEach(function (side) {
          const zEnd = side * (coaches * (lenOne + gap) / 2 + 0.1);
          const lamp = mesh(UNIT_SPHERE_LO, lampMat, 0, -0.55, zEnd, group);
          lamp.scale.set(0.17, 0.17, 0.08);
          const glow = makeGlowSprite(0xfff0c8, 3.6, 0.8);
          glow.position.set(0, -0.55, zEnd + side * 0.15); group.add(glow);
        });
        const totalLen = coaches * (lenOne + gap);
        const obj = {
          group: group, len: totalLen, side: 0, dir: 1, speed: 0, z: 0, active: false, cooldown: 1.6 + t * 2.4,
          horned: false, passed: false, glowSprites: group.children.filter(function (o) { return o.isSprite; }), style: styles[t]
        };
        outerTrains.push(obj);
        group.visible = false;
        scene.add(group);
      }
    })();
    let lastHornTrain = -10;

    art.updateOuterTrains = function (dt, playerZ, onPass, onHorn, time) {
      for (let i = 0; i < outerTrains.length; i++) {
        const tr = outerTrains[i];
        if (!tr.active) {
          tr.cooldown -= dt;
          if (tr.cooldown <= 0) {
            // choose a side that is free, preferably oncoming but not every time
            const sideIdx = Math.random() < 0.5 ? 0 : 1;
            let blocked = false;
            for (let j = 0; j < outerTrains.length; j++) {
              const o = outerTrains[j];
              if (o.active && o.side === sideIdx && o.z > playerZ - 40 && o.z < playerZ + 420) blocked = true;
            }
            if (blocked) { tr.cooldown = 1.2; continue; }
            const oncoming = Math.random() < 0.62;
            tr.side = sideIdx; tr.dir = oncoming ? -1 : 1;
            tr.speed = oncoming ? 22 + Math.random() * 11 : 4.5 + Math.random() * 3.2;
            tr.z = playerZ + 230 + Math.random() * 130 + tr.len * 0.5;
            tr.active = true; tr.horned = false; tr.passed = false;
            tr.group.visible = true;
            tr.group.position.set(C.TRACK_OUTER[sideIdx], 0, tr.z);
            tr.cooldown = 0;
          }
        } else {
          tr.z += tr.dir * tr.speed * dt;
          tr.group.position.z = tr.z;
          if (!tr.horned && Math.abs(tr.z - playerZ) < 95) {
            tr.horned = true;
            if (time - lastHornTrain > 2.5) { lastHornTrain = time; if (onHorn) onHorn(tr.side, tr.dir); }
          }
          if (!tr.passed && tr.dir === -1 && tr.z < playerZ + 6 && tr.z > playerZ - 8) {
            tr.passed = true; if (onPass) onPass(tr.side);
          }
          if (tr.z < playerZ - 120 || (tr.dir === 1 && tr.z > playerZ + 620)) {
            tr.active = false; tr.group.visible = false;
            tr.cooldown = 3.2 + Math.random() * 6.5;
          }
        }
      }
    };

    /* ============================================================
       Player FX: umbrella, shield bubble, magnet aura
       ============================================================ */
    let umbrellaObj, shieldObj, shieldWire, auraObj;
    (function buildPlayerFX() {
      // Umbrella
      const uTex = canvasTex(512, 64, function (g, w, h) {
        const cols = ["#f4c321", "#c9202a", "#f4c321", "#14172a", "#f4c321", "#c9202a", "#f4c321", "#14172a"];
        for (let i = 0; i < 8; i++) { g.fillStyle = cols[i]; g.fillRect((i / 8) * w, 0, w / 8 + 1, h); }
        g.fillStyle = "rgba(255,255,255,.28)"; g.fillRect(0, 0, w, 7);
        g.fillStyle = "rgba(0,0,0,.3)"; g.fillRect(0, h - 6, w, 6);
      });
      const uMat = new THREE.MeshStandardMaterial({ map: uTex, roughness: 0.55, metalness: 0.08, side: THREE.DoubleSide, emissive: 0x3a2a00, emissiveIntensity: 0.25 });
      umbrellaObj = new THREE.Group();
      const canopy = new THREE.Mesh(new THREE.ConeGeometry(1.2, 0.42, 12, 1, true), uMat);
      canopy.position.y = 0; umbrellaObj.add(canopy);
      const tip = mesh(UNIT_SPHERE_LO, stdMat("#e8edf5", 0.3, 0.8), 0, 0.26, 0, umbrellaObj); tip.scale.set(0.05, 0.09, 0.05);
      const shaftMat = stdMat("#20242f", 0.4, 0.7);
      const shaft = mesh(UNIT_CYL, shaftMat, 0, -0.62, 0, umbrellaObj); shaft.scale.set(0.035, 1.38, 0.035);
      const hook = mesh(torusGeo(0.09, 0.025, 6, 10, Math.PI), stdMat("#2f8f5b", 0.5, 0.2), 0, -1.33, 0.09, umbrellaObj); hook.rotation.y = Math.PI / 2;
      const rim = mesh(torusGeo(1.18, 0.022, 5, 22), shaftMat, 0, -0.2, 0, umbrellaObj); rim.rotation.x = Math.PI / 2;
      umbrellaObj.visible = false;
      scene.add(umbrellaObj);

      // Shield bubble
      shieldObj = new THREE.Group();
      const sGeo = new THREE.SphereGeometry(1.22, 22, 14);
      const sMat = new THREE.MeshBasicMaterial({ color: 0x74e6ff, transparent: true, opacity: 0.13, side: THREE.DoubleSide, depthWrite: false, blending: THREE.AdditiveBlending, fog: false });
      const sMesh = new THREE.Mesh(sGeo, sMat); sMesh.position.y = 1.0; shieldObj.add(sMesh);
      const wireMat = new THREE.MeshBasicMaterial({ color: 0xffe27a, wireframe: true, transparent: true, opacity: 0.32, depthWrite: false, blending: THREE.AdditiveBlending, fog: false });
      shieldWire = new THREE.Mesh(new THREE.IcosahedronGeometry(1.28, 1), wireMat); shieldWire.position.y = 1.0; shieldObj.add(shieldWire);
      const sRing = mesh(torusGeo(0.62, 0.035, 6, 22), new THREE.MeshBasicMaterial({ color: 0x8ff1ff, transparent: true, opacity: 0.65, blending: THREE.AdditiveBlending, depthWrite: false, fog: false }), 0, 0.06, 0, shieldObj);
      sRing.rotation.x = Math.PI / 2;
      shieldObj.visible = false;
      scene.add(shieldObj);

      // Magnet aura
      auraObj = new THREE.Group();
      const aMat = new THREE.MeshBasicMaterial({ color: 0xff5f86, transparent: true, opacity: 0.6, blending: THREE.AdditiveBlending, depthWrite: false, fog: false });
      const a1 = mesh(torusGeo(0.95, 0.05, 6, 28), aMat, 0, 0.1, 0, auraObj); a1.rotation.x = Math.PI / 2;
      const a2 = mesh(torusGeo(1.35, 0.035, 6, 28, Math.PI * 1.35), new THREE.MeshBasicMaterial({ color: 0xffd0dc, transparent: true, opacity: 0.5, blending: THREE.AdditiveBlending, depthWrite: false, fog: false }), 0, 0.18, 0, auraObj);
      a2.rotation.x = Math.PI / 2;
      auraObj.visible = false;
      scene.add(auraObj);
      auraObj.userData.rings = [a1, a2];
    })();
    art.umbrella = umbrellaObj;
    art.shield = shieldObj;
    art.aura = auraObj;

    /* ============================================================
       Characters: big-head stylised runners + ticket checker
       ============================================================ */
    const CHECKER_LOOK = {
      skin: "#8f5d3b", hair: "#141210", hairStyle: "cap", shirt: "#e7e9ee", shirtHi: "#ffffff", sleeve: "#d9dde6",
      pants: "#232c48", shoe: "#171a24", sole: "#111420", accent: "#c9202a", cap: "#1c2947", detail: "checker", moustache: true
    };

    function buildRunnerRig(look, isChecker) {
      const root = new THREE.Group();
      const body = new THREE.Group();
      root.add(body);
      const R = { root: root, body: body, isChecker: !!isChecker };
      const mSkin = stdMat(look.skin, 0.66, 0.02);
      const mHair = stdMat(look.hair, 0.78, 0.02);
      const mShirt = stdMat(look.shirt, 0.78, 0.02);
      const mShirtHi = stdMat(look.shirtHi || look.shirt, 0.72, 0.03);
      const mSleeve = stdMat(look.sleeve || look.shirt, 0.8, 0.02);
      const mPants = stdMat(look.pants, 0.82, 0.02);
      const mShoe = stdMat(look.shoe, 0.6, 0.05);
      const mSole = stdMat(look.sole, 0.7, 0.04);
      const mAccent = stdMat(look.accent, 0.5, 0.08);
      const mDark = stdMat("#12131c", 0.6, 0.06);
      const mWhite = new THREE.MeshBasicMaterial({ color: 0xffffff });
      const mPupil = new THREE.MeshBasicMaterial({ color: 0x14121c });
      const mCap = stdMat(look.cap || look.accent, 0.7, 0.03);
      const shortSleeves = look.detail === "cricket" || look.detail === "checker" || look.detail === "tiffin" || look.detail === "dabbawala";
      const mFore = shortSleeves ? mSkin : mSleeve;

      function part(parent, geo, mat, x, y, z, sx, sy, sz, rx, ry, rz, cast) {
        const m = new THREE.Mesh(geo, mat);
        m.position.set(x || 0, y || 0, z || 0);
        if (sx !== undefined) m.scale.set(sx, sy === undefined ? sx : sy, sz === undefined ? sx : sz);
        if (rx) m.rotation.x = rx;
        if (ry) m.rotation.y = ry;
        if (rz) m.rotation.z = rz;
        m.castShadow = !LOW && cast !== false;
        m.receiveShadow = false;
        parent.add(m);
        return m;
      }
      const belly = isChecker ? 1.12 : 1;
      /* ---- Legs ---- */
      function leg(side) {
        const hip = new THREE.Group();
        hip.position.set(side * 0.145, 0.68, 0);
        part(hip, capsuleGeo(0.095, 0.2, 7), mPants, 0, -0.17, 0, 1, 1, 1);
        const knee = new THREE.Group();
        knee.position.set(0, -0.34, 0);
        hip.add(knee);
        part(knee, capsuleGeo(0.08, 0.2, 7), mPants, 0, -0.16, 0, 1, 1, 1);
        // shoe + sole
        part(knee, UNIT_BOX, mShoe, 0, -0.33, 0.065, 0.19, 0.12, 0.32);
        part(knee, UNIT_BOX, mSole, 0, -0.395, 0.07, 0.21, 0.035, 0.34);
        part(knee, UNIT_BOX, mWhite, 0, -0.37, 0.1, 0.2, 0.02, 0.26);
        body.add(hip);
        return { hip: hip, knee: knee };
      }
      const legL = leg(-1), legR = leg(1);
      R.legL = legL.hip; R.kneeL = legL.knee; R.legR = legR.hip; R.kneeR = legR.knee;

      /* ---- Torso ---- */
      const torso = new THREE.Group();
      torso.position.set(0, 0.94, 0);
      body.add(torso);
      R.torso = torso;
      part(torso, UNIT_SPHERE_LO, mPants, 0, -0.22, 0, 0.24, 0.17, 0.19, 0, 0, 0);
      const chest = part(torso, capsuleGeo(0.215, 0.3, 10), mShirt, 0, 0.08, 0, 1.1 * belly, 0.95, 0.86 + (belly - 1) * 0.5);
      R.chest = chest;
      // shoulder cap / collar
      part(torso, UNIT_SPHERE_LO, mShirtHi, 0, 0.28, 0, 0.27 * belly, 0.13, 0.21);
      if (look.detail === "corporate") {
        part(torso, UNIT_BOX, stdMat(look.blouse || "#f3f5f8", 0.7, 0.02), 0, 0.14, 0.185, 0.12, 0.28, 0.035);
        part(torso, UNIT_BOX, mAccent, -0.085, 0.21, 0.2, 0.035, 0.3, 0.03, 0, 0, -0.24);
        part(torso, UNIT_BOX, mAccent, 0.085, 0.21, 0.2, 0.035, 0.3, 0.03, 0, 0, 0.24);
        // ID lanyard + badge
        part(torso, UNIT_BOX, mAccent, -0.075, 0.17, 0.222, 0.025, 0.4, 0.018, 0, 0, -0.18);
        part(torso, UNIT_BOX, mAccent, 0.075, 0.17, 0.222, 0.025, 0.4, 0.018, 0, 0, 0.18);
        part(torso, UNIT_BOX, stdMat("#f7f8fb", 0.6, 0.02), 0, -0.035, 0.236, 0.14, 0.18, 0.025);
        part(torso, UNIT_BOX, stdMat("#2b6fd6", 0.6, 0.02), 0, -0.005, 0.252, 0.1, 0.055, 0.012);
      } else if (look.detail === "tiffin") {
        // dabbawala white kurta tail + accent sash
        part(torso, UNIT_BOX, mShirt, 0, -0.36, 0.01, 0.46, 0.4, 0.3);
        part(torso, UNIT_BOX, mAccent, 0, -0.4, 0.166, 0.4, 0.06, 0.02);
        part(torso, UNIT_BOX, mAccent, 0.03, 0.12, 0.21, 0.1, 0.55, 0.02, 0, 0, -0.62);
      } else if (look.detail === "filmy") {
        // gold lapels, chain, brooch
        part(torso, UNIT_BOX, mAccent, -0.085, 0.16, 0.205, 0.05, 0.38, 0.03, 0, 0, -0.26);
        part(torso, UNIT_BOX, mAccent, 0.085, 0.16, 0.205, 0.05, 0.38, 0.03, 0, 0, 0.26);
        part(torso, UNIT_BOX, mAccent, 0, -0.17, 0.208, 0.38, 0.045, 0.03);
        part(torso, torusGeo(0.095, 0.014, 5, 10, Math.PI), mAccent, 0, 0.22, 0.208, 1, 1, 1, 0.15, 0, 0);
        part(torso, UNIT_SPHERE_LO, stdMat("#b1121c", 0.4, 0.2), 0, -0.03, 0.225, 0.03, 0.03, 0.02, 0, 0, 0);
      } else if (look.detail === "cricket") {
        // jersey trim
        part(torso, UNIT_BOX, mAccent, -0.21, 0.1, 0, 0.035, 0.34, 0.24);
        part(torso, UNIT_BOX, mAccent, 0.21, 0.1, 0, 0.035, 0.34, 0.24);
        if (look.number) {
          const nt = canvasTex(128, 128, function (g, w, h) {
            g.clearRect(0, 0, w, h);
            g.fillStyle = "#ffffff"; g.font = "400 104px Bangers, 'Arial Black', Impact, sans-serif";
            g.textAlign = "center"; g.textBaseline = "middle"; g.fillText(look.number, w / 2, h / 2 + 4);
          });
          part(torso, PLANE, new THREE.MeshBasicMaterial({ map: nt, transparent: true, toneMapped: false }), 0, 0.08, -0.215, 0.36, 0.36, 1, 0, Math.PI, 0, false);
        }
      } else if (look.detail === "checker") {
        // badge, belt, red armband handled on arm
        part(torso, UNIT_BOX, mAccent, 0, -0.24, 0.2, 0.44, 0.07, 0.04);
        part(torso, UNIT_BOX, stdMat("#f4c321", 0.4, 0.4), 0.13, 0.17, 0.22, 0.11, 0.13, 0.025);
        part(torso, UNIT_BOX, mDark, 0, -0.12, 0.21, 0.035, 0.3, 0.02);
        // whistle cord
        part(torso, torusGeo(0.13, 0.012, 4, 12, Math.PI), mAccent, 0, 0.24, 0.2, 1, 1, 1, 0.2, 0, 0);
        part(torso, UNIT_SPHERE_LO, stdMat("#cfd6e2", 0.3, 0.8), 0, 0.11, 0.23, 0.045, 0.06, 0.035);
      } else if (look.detail === "backpack") {
        // hoodie strings + kangaroo pocket
        part(torso, UNIT_BOX, stdMat(look.accent, 0.7, 0.02), -0.07, 0.19, 0.215, 0.022, 0.22, 0.02);
        part(torso, UNIT_BOX, stdMat(look.accent, 0.7, 0.02), 0.07, 0.19, 0.215, 0.022, 0.22, 0.02);
        part(torso, UNIT_BOX, mShirtHi, 0, -0.1, 0.2, 0.28, 0.14, 0.045);
      }

      /* ---- Arms ---- */
      function arm(side) {
        const sh = new THREE.Group();
        sh.position.set(side * 0.295, 1.23, 0);
        part(sh, UNIT_SPHERE_LO, mShirtHi, 0, 0, 0, 0.11, 0.11, 0.11);
        part(sh, capsuleGeo(0.072, 0.17, 7), mSleeve, 0, -0.12, 0, 1, 1, 1);
        if (look.detail === "checker" && side === -1) part(sh, UNIT_CYL, mAccent, 0, -0.08, 0, 0.155, 0.085, 0.155);
        const el = new THREE.Group();
        el.position.set(0, -0.26, 0);
        sh.add(el);
        part(el, capsuleGeo(0.063, 0.17, 7), mFore, 0, -0.11, 0, 1, 1, 1);
        part(el, UNIT_SPHERE_LO, mSkin, 0, -0.25, 0.01, 0.085, 0.09, 0.085);
        torso.add(sh);
        return { sh: sh, el: el };
      }
      const armL = arm(-1), armR = arm(1);
      R.armL = armL.sh; R.elbowL = armL.el; R.armR = armR.sh; R.elbowR = armR.el;

      /* ---- Neck + head ---- */
      part(torso, UNIT_CYL, mSkin, 0, 0.36, 0, 0.13, 0.14, 0.13);
      const head = new THREE.Group();
      head.position.set(0, 1.5, 0);
      body.add(head);
      R.head = head;
      part(head, UNIT_SPHERE, mSkin, 0, 0, 0, 0.3, 0.31, 0.29);
      part(head, UNIT_SPHERE_LO, mSkin, -0.29, -0.02, 0, 0.065, 0.085, 0.055);
      part(head, UNIT_SPHERE_LO, mSkin, 0.29, -0.02, 0, 0.065, 0.085, 0.055);
      // eyes
      [-1, 1].forEach(function (s) {
        part(head, UNIT_SPHERE_LO, mWhite, s * 0.105, 0.035, 0.262, 0.066, 0.075, 0.045, 0, 0, 0, false);
        part(head, UNIT_SPHERE_LO, mPupil, s * 0.105, 0.035, 0.298, 0.031, 0.036, 0.02, 0, 0, 0, false);
        part(head, UNIT_BOX, mHair, s * 0.108, 0.128, 0.275, 0.1, 0.024, 0.03, 0, 0, s * -0.12, false);
      });
      part(head, UNIT_SPHERE_LO, stdMat(look.skin, 0.6, 0.02), 0, -0.025, 0.302, 0.05, 0.055, 0.055);
      // mouth smile
      part(head, torusGeo(0.07, 0.014, 4, 10, Math.PI), stdMat("#5c2a22", 0.6, 0.0), 0, -0.085, 0.268, 1, 0.75, 1, 0, 0, Math.PI, false);
      if (look.moustache) {
        part(head, UNIT_BOX, look.detail === "checker" ? mHair : mHair, -0.055, -0.046, 0.295, 0.095, 0.036, 0.04, 0, 0, -0.28);
        part(head, UNIT_BOX, mHair, 0.055, -0.046, 0.295, 0.095, 0.036, 0.04, 0, 0, 0.28);
      }
      if (look.sunglasses) {
        part(head, UNIT_BOX, mDark, 0, 0.038, 0.305, 0.43, 0.105, 0.045, 0, 0, 0, false);
        part(head, UNIT_BOX, mAccent, 0, 0.095, 0.31, 0.45, 0.02, 0.035, 0, 0, 0, false);
        part(head, UNIT_BOX, mAccent, -0.21, 0.045, 0.18, 0.035, 0.025, 0.25, 0, 0, 0, false);
        part(head, UNIT_BOX, mAccent, 0.21, 0.045, 0.18, 0.035, 0.025, 0.25, 0, 0, 0, false);
      }
      /* ---- Hair / headgear ---- */
      const hs = look.hairStyle;
      if (hs === "cap") {
        if (look.detail === "dabbawala" || look.detail === "tiffin") {
          // Gandhi topi
          part(head, UNIT_CYL, mCap, 0, 0.25, -0.005, 0.56, 0.18, 0.56);
          part(head, UNIT_CYL, mCap, 0, 0.33, -0.005, 0.44, 0.07, 0.44);
          part(head, UNIT_BOX, mShirt, 0, 0.25, -0.005, 0.2, 0.19, 0.57, 0, 0, 0.0);
          part(head, UNIT_SPHERE_LO, mHair, 0, 0.11, -0.22, 0.3, 0.17, 0.16);
        } else {
          part(head, UNIT_SPHERE_LO, mHair, 0, 0.12, -0.03, 0.31, 0.2, 0.29);
          part(head, UNIT_SPHERE_LO, mCap, 0, 0.19, 0, 0.325, 0.22, 0.315);
          part(head, UNIT_CYL, mCap, 0, 0.11, 0.005, 0.66, 0.055, 0.64);
          part(head, UNIT_BOX, mCap, 0, 0.09, 0.29, 0.44, 0.045, 0.24, 0.09, 0, 0);
          if (look.detail === "checker") part(head, UNIT_BOX, mAccent, 0, 0.16, 0.29, 0.3, 0.06, 0.05);
        }
      } else if (hs === "ponytail") {
        part(head, UNIT_SPHERE_LO, mHair, 0, 0.13, -0.025, 0.325, 0.26, 0.31);
        part(head, UNIT_SPHERE_LO, mHair, 0.02, 0.2, 0.2, 0.29, 0.13, 0.13, 0, 0, 0.15);
        const tail = new THREE.Group();
        tail.position.set(0, 0.08, -0.28);
        part(tail, capsuleGeo(0.085, 0.28, 8), mHair, 0, -0.17, -0.05, 1, 1, 1, 0.35, 0, 0);
        part(tail, UNIT_CYL, mAccent, 0, 0.02, -0.01, 0.2, 0.05, 0.2);
        head.add(tail); R.tail = tail;
      } else if (hs === "pompadour") {
        part(head, UNIT_SPHERE_LO, mHair, 0, 0.12, -0.03, 0.325, 0.25, 0.31);
        part(head, UNIT_SPHERE, mHair, 0, 0.26, 0.14, 0.27, 0.17, 0.25, -0.35, 0, 0);
        part(head, UNIT_SPHERE_LO, mHair, 0.12, 0.3, 0.19, 0.17, 0.13, 0.17);
        part(head, UNIT_SPHERE_LO, mHair, -0.08, 0.28, 0.22, 0.14, 0.1, 0.14);
        part(head, UNIT_SPHERE_LO, mHair, 0, 0.08, -0.24, 0.28, 0.16, 0.14);
      } else {
        // fringe
        part(head, UNIT_SPHERE_LO, mHair, 0, 0.145, -0.015, 0.33, 0.25, 0.315);
        part(head, UNIT_SPHERE_LO, mHair, 0.05, 0.22, 0.2, 0.27, 0.13, 0.13, 0.25, 0, -0.2);
        part(head, UNIT_SPHERE_LO, mHair, -0.15, 0.15, 0.2, 0.14, 0.16, 0.11);
      }

      /* ---- Accessories ---- */
      if (look.detail === "backpack") {
        const pack = new THREE.Group();
        pack.position.set(0, 1.0, -0.27);
        torso.add(pack);
        part(pack, UNIT_BOX, stdMat(look.bag || "#ffcf33", 0.74, 0.03), 0, 0, 0, 0.46, 0.52, 0.24);
        part(pack, UNIT_BOX, stdMat(look.shirtHi, 0.7, 0.03), 0, -0.05, -0.15, 0.3, 0.24, 0.09);
        part(pack, UNIT_BOX, mDark, 0, 0.2, -0.13, 0.2, 0.045, 0.06);
        part(pack, UNIT_BOX, mDark, 0, -0.22, -0.13, 0.34, 0.04, 0.06);
        part(torso, UNIT_BOX, stdMat(look.bag || "#ffcf33", 0.72, 0.03), -0.17, 0.18, 0.18, 0.06, 0.4, 0.03, 0.15, 0, 0.08);
        part(torso, UNIT_BOX, stdMat(look.bag || "#ffcf33", 0.72, 0.03), 0.17, 0.18, 0.18, 0.06, 0.4, 0.03, 0.15, 0, -0.08);
      } else if (look.detail === "tiffin") {
        const stack = new THREE.Group();
        stack.position.set(-0.37, 0.1, -0.14);
        torso.add(stack);
        const steel = stdMat("#cfd6e0", 0.32, 0.82);
        const steel2 = stdMat("#aeb7c5", 0.38, 0.78);
        for (let i = 0; i < 3; i++) {
          part(stack, UNIT_CYL, i % 2 ? steel2 : steel, 0, -0.1 - i * 0.165, 0, 0.32 - i * 0.012, 0.15, 0.32 - i * 0.012);
          part(stack, UNIT_CYL, mAccent, 0, -0.022 - i * 0.165, 0, 0.335 - i * 0.012, 0.022, 0.335 - i * 0.012);
        }
        part(stack, UNIT_CYL, steel, 0, 0.0, 0, 0.1, 0.06, 0.1);
        part(torso, UNIT_BOX, stdMat("#6a4a2c", 0.8, 0.02), 0.22, 0.1, -0.13, 0.06, 0.72, 0.05, 0, 0, 0.62);
      } else if (look.detail === "corporate") {
        // laptop bag
        const bag = new THREE.Group();
        bag.position.set(0.31, -0.02, -0.24);
        torso.add(bag);
        part(bag, UNIT_BOX, stdMat("#1b2238", 0.62, 0.05), 0, 0, 0, 0.36, 0.4, 0.18);
        part(bag, UNIT_BOX, mAccent, 0, -0.11, -0.1, 0.28, 0.04, 0.02);
        part(bag, UNIT_BOX, stdMat("#1b2238", 0.7, 0.03), 0.0, 0.27, 0.0, 0.05, 0.2, 0.04, 0, 0, 0.18);
        part(bag, UNIT_BOX, mAccent, 0.25, 0.0, -0.08, 0.05, 0.36, 0.05);
      } else if (look.detail === "cricket") {
        // bat strapped diagonally on the back
        const bat = new THREE.Group();
        bat.position.set(0, 0.02, -0.25);
        bat.rotation.z = 0.55; bat.rotation.x = 0.12;
        torso.add(bat);
        const wood = stdMat("#d9b77c", 0.66, 0.04);
        part(bat, UNIT_BOX, wood, 0, -0.1, 0, 0.16, 0.62, 0.065);
        part(bat, UNIT_BOX, stdMat("#a87f4a", 0.65, 0.03), 0, -0.36, 0.025, 0.115, 0.2, 0.025);
        part(bat, UNIT_CYL, stdMat("#2b2d3a", 0.85, 0.02), 0, 0.34, 0, 0.055, 0.32, 0.055);
        part(bat, UNIT_CYL, mAccent, 0, 0.46, 0, 0.075, 0.07, 0.075);
        part(torso, UNIT_BOX, mAccent, 0, 0.08, -0.19, 0.07, 0.68, 0.045, 0, 0, -0.55);
      } else if (look.detail === "filmy") {
        // scarf wrapping + flowing tail
        part(torso, torusGeo(0.2, 0.055, 6, 14), stdMat("#c9202a", 0.7, 0.02), 0, 0.32, 0.02, 1, 0.9, 1, Math.PI / 2, 0, 0);
        const scarf = new THREE.Group();
        scarf.position.set(0.12, 0.22, -0.18);
        torso.add(scarf);
        part(scarf, UNIT_BOX, stdMat("#c9202a", 0.7, 0.02), 0.05, -0.2, -0.12, 0.14, 0.5, 0.045, 0.45, 0, -0.18);
        part(scarf, UNIT_BOX, mAccent, 0.07, -0.42, -0.26, 0.15, 0.07, 0.05, 0.45, 0, -0.18);
        part(scarf, UNIT_BOX, stdMat("#e8b23a", 0.7, 0.02), -0.04, -0.12, -0.1, 0.06, 0.44, 0.05, 0.4, 0, 0.2);
        R.scarf = scarf;
      } else if (look.detail === "checker") {
        // ticket pouch on belt + handheld punch
        part(torso, UNIT_BOX, stdMat("#2a3147", 0.7, 0.04), -0.24, -0.17, 0.06, 0.18, 0.2, 0.14);
        part(torso, UNIT_BOX, mAccent, -0.24, -0.12, 0.14, 0.14, 0.035, 0.02);
        part(R.elbowR, UNIT_BOX, stdMat("#c9ced8", 0.35, 0.75), 0, -0.29, 0.06, 0.09, 0.16, 0.08, 0.4, 0, 0);
      }

      R.walkPhase = 0;
      R.look = look;
      R.animate = function (a) {
        a = a || {};
        const t = a.t || 0, st = a.state || "idle";
        const cyc = (a.runT || 0) * 10.8 + (a.phase || 0);
        const sn = Math.sin(cyc), cs = Math.cos(cyc);
        // defaults
        let bodyY = 0, bodyX = 0, bodyZ = 0, bodyRX = 0, bodyRY = 0, bodyRZ = 0;
        let lL = 0, lR = 0, kL = 0.08, kR = 0.08, aL = 0, aR = 0, eL = -0.25, eR = -0.25, zL = -0.1, zR = 0.1;
        let headRX = 0, headRY = 0, tailRX = 0, headRZ = 0;
        if (st === "run") {
          const pace = clamp((a.speed || 12) / 14, 0.55, 1.35);
          const sw = 0.92 * pace;
          lL = sn * sw; lR = -sn * sw;
          kL = 0.16 + Math.max(0, -sn) * 1.25 * pace;
          kR = 0.16 + Math.max(0, sn) * 1.25 * pace;
          aL = -sn * 0.86 * pace - 0.12; aR = sn * 0.86 * pace - 0.12;
          eL = -1.08 - Math.max(0, -sn) * 0.45; eR = -1.08 - Math.max(0, sn) * 0.45;
          zL = -0.12; zR = 0.12;
          bodyY = Math.abs(sn) * 0.055;
          bodyRX = -0.1 - pace * 0.045;
          bodyRY = sn * 0.11;
          bodyRZ = cs * 0.035;
          headRX = 0.07; headRY = -sn * 0.07;
          tailRX = sn * 0.25;
          if (isChecker && (a.reach || 0) > 0) {
            const r = clamp(a.reach, 0, 1);
            aL = lerp(aL, -1.48 + sn * 0.22, r); aR = lerp(aR, -1.48 - sn * 0.22, r);
            eL = lerp(eL, -0.3, r); eR = lerp(eR, -0.3, r);
            bodyRX = lerp(bodyRX, -0.28, r);
            headRX = lerp(headRX, -0.12, r);
          }
          if (a.umbrella) { aL = -2.55; aR = -2.55; eL = -0.5; eR = -0.5; zL = -0.35; zR = 0.35; }
        } else if (st === "air" || st === "glide") {
          const glide = st === "glide";
          const up = a.vy !== undefined && a.vy > 0 ? 1 : 0;
          lL = glide ? -0.25 : (up ? -0.85 : -0.35); lR = glide ? 0.28 : (up ? 0.4 : 0.25);
          kL = glide ? 0.5 : (up ? 1.15 : 0.7); kR = glide ? 0.65 : (up ? 0.75 : 0.95);
          if (glide) {
            aL = -2.72; aR = -2.72; eL = -0.35; eR = -0.35; zL = -0.38; zR = 0.38; bodyRX = 0.12; bodyY = 0.02;
            lL = -0.2; lR = 0.15; kL = 0.55; kR = 0.35;
          } else {
            aL = -1.75; aR = -1.75; eL = -0.55; eR = -0.55; zL = -0.35; zR = 0.35; bodyRX = 0.06;
            if (a.umbrella) { aL = -2.5; aR = -2.5; }
          }
        } else if (st === "slide") {
          bodyRX = -1.16; bodyY = 0.24; bodyZ = 0.36;
          lL = -0.08; lR = 0.1; kL = 0.12; kR = 0.28;
          aL = 0.55; aR = 0.55; eL = -0.4; eR = -0.4; zL = -0.5; zR = 0.5;
          headRX = 0.82; headRY = 0;
        } else if (st === "stumble") {
          const w = Math.sin(t * 34);
          bodyRX = 0.42; bodyRZ = w * 0.26; bodyY = 0.05;
          lL = w * 0.7; lR = -w * 0.7; kL = 0.7; kR = 0.7;
          aL = -1.1 + w * 0.9; aR = -1.1 - w * 0.9; eL = -0.4; eR = -0.4; zL = -0.8; zR = 0.8;
          headRX = -0.15; headRZ = -w * 0.2;
        } else if (st === "caught") {
          const c = clamp(a.caughtT === undefined ? 1 : a.caughtT, 0, 1);
          bodyRX = lerp(0.2, 1.32, c); bodyY = lerp(0.05, 0.36, c); bodyZ = lerp(0, 0.45, c);
          lL = -0.2; lR = 0.3; kL = 0.5; kR = 0.7;
          aL = -2.4 + c * 0.3; aR = -2.4 + c * 0.3; eL = -0.5; eR = -0.5; zL = -0.6; zR = 0.6;
          headRX = -0.1;
        } else if (st === "win") {
          const hop = Math.abs(Math.sin(t * 6.5));
          bodyY = hop * 0.2; bodyRX = 0.02;
          lL = -0.15; lR = 0.15; kL = 0.2 + hop * 0.45; kR = 0.2 + hop * 0.45;
          aL = -2.75 + Math.sin(t * 13) * 0.18; aR = -2.75 - Math.sin(t * 13) * 0.18;
          eL = -0.22; eR = -0.22; zL = -0.42; zR = 0.42;
          headRX = -0.08;
        } else {
          // idle / menu
          const br = Math.sin(t * 2.1) * 0.022;
          bodyY = br;
          lL = 0.04; lR = -0.04; kL = 0.06; kR = 0.06;
          aL = 0.08 + Math.sin(t * 2.1) * 0.04; aR = -0.08 - Math.sin(t * 2.1) * 0.04;
          eL = -0.3; eR = -0.3; zL = -0.22; zR = 0.22;
          if (a.wave) { aR = -2.5 + Math.sin(t * 8) * 0.25; eR = -0.4; zR = 0.35; }
          headRY = Math.sin(t * 0.7) * 0.14; headRX = Math.sin(t * 0.9) * 0.03;
          bodyRY = Math.sin(t * 0.45) * 0.07;
        }
        body.position.set(0, bodyY, bodyZ);
        body.rotation.set(bodyRX, bodyRY, bodyRZ);
        R.legL.rotation.x = lL; R.legR.rotation.x = lR;
        R.kneeL.rotation.x = kL; R.kneeR.rotation.x = kR;
        R.armL.rotation.set(aL, 0, zL); R.armR.rotation.set(aR, 0, zR);
        R.elbowL.rotation.x = eL; R.elbowR.rotation.x = eR;
        R.head.rotation.set(headRX, headRY, headRZ);
        if (R.tail) R.tail.rotation.set(tailRX * 1.2, 0, Math.sin(cyc) * 0.2);
        if (R.scarf) R.scarf.rotation.set(Math.sin(cyc) * 0.25 + 0.2, 0, Math.sin(t * 5) * 0.1);
      };
      return R;
    }

    art.buildCharacter = function (charDef, opts) {
      const rig = buildRunnerRig(charDef.look, false);
      rig.group = rig.root;
      rig.charDef = charDef;
      if (opts && opts.scale) rig.root.scale.setScalar(opts.scale);
      return rig;
    };
    art.buildChecker = function (opts) {
      const rig = buildRunnerRig(CHECKER_LOOK, true);
      rig.group = rig.root;
      rig.root.scale.setScalar((opts && opts.scale) || 1.06);
      return rig;
    };

    /* ============================================================
       Pickups & obstacles
       ============================================================ */
    let _ticketTex = null, _grilleTex = null, _crateTex = null, _gantrySignTex = null, _gantryStripeTex = null, _plateTex = null;
    function getTicketTex() { if (!_ticketTex) _ticketTex = makeTicketTexture(); return _ticketTex; }
    function getGrilleTex() {
      if (_grilleTex) return _grilleTex;
      _grilleTex = canvasTex(256, 192, function (g, w, h) {
        g.fillStyle = "#d8dde6"; g.fillRect(0, 0, w, h);
        g.fillStyle = "#b7bec9"; g.fillRect(0, 0, w, 20);
        const cx = w * 0.5, cy = h * 0.54, r = 62;
        g.fillStyle = "#2b3142"; g.beginPath(); g.arc(cx, cy, r, 0, TAU); g.fill();
        g.strokeStyle = "#8e97a8"; g.lineWidth = 5;
        for (let i = 1; i <= 7; i++) { g.beginPath(); g.arc(cx, cy, (r * i) / 8, 0, TAU); g.stroke(); }
        for (let a = 0; a < 8; a++) { g.beginPath(); g.moveTo(cx, cy); g.lineTo(cx + Math.cos(a * TAU / 8) * r, cy + Math.sin(a * TAU / 8) * r); g.stroke(); }
        g.fillStyle = "#565f72"; g.beginPath(); g.arc(cx, cy, 10, 0, TAU); g.fill();
        g.fillStyle = "#1c2438"; g.font = "700 15px 'Chakra Petch', Arial, sans-serif"; g.textAlign = "left";
        g.fillText("COOL MAX 1.5T", 14, h - 12);
        g.fillStyle = "#c9202a"; g.fillRect(w - 58, h - 26, 42, 14);
      });
      return _grilleTex;
    }
    function getCrateTex() {
      if (_crateTex) return _crateTex;
      _crateTex = canvasTex(256, 256, function (g, w, h) {
        g.fillStyle = "#a96633"; g.fillRect(0, 0, w, h);
        for (let i = 0; i < 4; i++) {
          const y = i * 64;
          g.fillStyle = i % 2 ? "#b8743e" : "#9a5a2c"; g.fillRect(0, y + 3, w, 58);
          g.fillStyle = "rgba(45,22,8,.35)"; g.fillRect(0, y, w, 4); g.fillRect(0, y + 61, w, 3);
          for (let k = 0; k < 3; k++) { g.fillStyle = "rgba(70,36,14,.22)"; g.fillRect(20 + ((i * 53 + k * 71) % 180), y + 16 + (k % 2) * 18, 40, 2); }
        }
        g.strokeStyle = "#5c3418"; g.lineWidth = 14; g.strokeRect(7, 7, w - 14, h - 14);
        g.beginPath(); g.moveTo(14, 14); g.lineTo(w - 14, h - 14); g.stroke(); g.beginPath(); g.moveTo(w - 14, 14); g.lineTo(14, h - 14); g.stroke();
        g.fillStyle = "rgba(255,238,205,.86)"; g.font = "400 66px Bangers, 'Arial Black', sans-serif"; g.textAlign = "center"; g.textBaseline = "middle";
        g.fillText("W.R.", w / 2, h / 2 + 3);
        g.fillStyle = "rgba(255,238,205,.55)"; g.font = "700 14px 'Chakra Petch', Arial, sans-serif"; g.fillText("FRAGILE · MUMBAI", w / 2, h - 34);
      });
      return _crateTex;
    }
    function getGantrySignTex() {
      if (_gantrySignTex) return _gantrySignTex;
      _gantrySignTex = canvasTex(768, 220, function (g, w, h) {
        g.fillStyle = "#111a3a"; g.fillRect(0, 0, w, h);
        g.strokeStyle = "#f4c321"; g.lineWidth = 12; g.strokeRect(10, 10, w - 20, h - 20);
        g.fillStyle = "#f4c321"; g.beginPath(); g.moveTo(78, 40); g.lineTo(132, 150); g.lineTo(24, 150); g.closePath(); g.fill();
        g.fillStyle = "#111a3a"; g.font = "400 84px Bangers, sans-serif"; g.textAlign = "center"; g.textBaseline = "middle"; g.fillText("!", 78, 119);
        g.fillStyle = "#ffffff"; g.textAlign = "left"; g.font = "400 96px Bangers, 'Arial Black', sans-serif"; g.fillText("LOW GANTRY", 168, 96);
        g.fillStyle = "#ffd75a"; g.font = "700 33px 'Chakra Petch', Arial, sans-serif"; g.fillText("SLIDE UNDER  ↓  NAHI TO DHADAAM", 172, 168);
      });
      return _gantrySignTex;
    }
    function getGantryStripeTex() {
      if (_gantryStripeTex) return _gantryStripeTex;
      _gantryStripeTex = canvasTex(256, 64, function (g, w, h) {
        g.fillStyle = "#f4c321"; g.fillRect(0, 0, w, h);
        g.fillStyle = "#151824";
        for (let i = -2; i < 9; i++) { g.beginPath(); g.moveTo(i * 40, h); g.lineTo(i * 40 + 28, 0); g.lineTo(i * 40 + 48, 0); g.lineTo(i * 40 + 20, h); g.closePath(); g.fill(); }
      }, { repeat: [6, 1] });
      _gantryStripeTex.wrapS = THREE.RepeatWrapping; _gantryStripeTex.repeat.set(6, 1);
      return _gantryStripeTex;
    }
    function getPlateTex() {
      if (_plateTex) return _plateTex;
      _plateTex = canvasTex(128, 64, function (g, w, h) {
        g.clearRect(0, 0, w, h); g.fillStyle = "rgba(255,255,255,.95)";
        rrect(g, 3, 3, w - 6, h - 6, 10); g.fill(); g.strokeStyle = "#1a2036"; g.lineWidth = 5; g.stroke();
        g.fillStyle = "#1a2036"; g.font = "400 40px Bangers, sans-serif"; g.textAlign = "center"; g.textBaseline = "middle"; g.fillText("WR 1847", w / 2, h / 2 + 2);
      });
      return _plateTex;
    }

    const entityMats = {};
    function eMat(key, factory) { if (!entityMats[key]) entityMats[key] = factory(); return entityMats[key]; }
    function buildPickup(kind, e) {
      const g = new THREE.Group();
      const glowCol = kind === "chai" ? 0xffb43a : kind === "vada" ? 0x7ce3a0 : kind === "umbrella" ? 0x74c7ff : kind === "magnet" ? 0xff5f86 : 0xffc83a;
      const glow = makeGlowSprite(glowCol, kind === "coin" ? 1.5 : 2.1, kind === "coin" ? 0.5 : 0.65);
      glow.position.y = kind === "coin" ? 0 : 0.05; g.add(glow);
      if (kind === "coin") {
        const mat = eMat("ticketFace", function () { return new THREE.MeshBasicMaterial({ map: getTicketTex(), transparent: true, alphaTest: 0.08, side: THREE.DoubleSide, toneMapped: false, fog: false }); });
        const plane = new THREE.Mesh(new THREE.PlaneGeometry(0.86, 0.54), mat);
        plane.rotation.y = 0.25; g.add(plane);
        const back = new THREE.Mesh(new THREE.PlaneGeometry(0.7, 0.38), eMat("ticketGold", function () { return new THREE.MeshBasicMaterial({ color: 0xffc83a, transparent: true, opacity: 0.35, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide }); }));
        back.position.z = -0.012; g.add(back);
        g.userData.animate = function (tt) { plane.rotation.y = tt * 2.6; back.rotation.y = tt * 2.6; g.position.y = 0.85 + Math.sin(tt * 3 + (e.spin || 0)) * 0.1; };
      } else if (kind === "chai") {
        const glass = eMat("chaiGlass", function () { return stdMat("#f7ead2", 0.22, 0.08, { transparent: true, opacity: 0.88 }); });
        const tea = eMat("chaiTea", function () { return stdMat("#b96a2c", 0.45, 0.02); });
        const saucer = mesh(UNIT_CYL, eMat("steel", function () { return stdMat("#cfd6e0", 0.35, 0.8); }), 0, -0.18, 0, g); saucer.scale.set(0.52, 0.035, 0.52);
        const cup = mesh(new THREE.CylinderGeometry(0.16, 0.115, 0.32, 14), glass, 0, 0.0, 0, g);
        const liquid = mesh(new THREE.CylinderGeometry(0.145, 0.135, 0.2, 14), tea, 0, -0.03, 0, g);
        const rim = mesh(torusGeo(0.16, 0.018, 6, 16), eMat("chaiRim", function () { return stdMat("#fff3dc", 0.3, 0.2); }), 0, 0.16, 0, g); rim.rotation.x = Math.PI / 2;
        const handle = mesh(torusGeo(0.09, 0.02, 6, 12, Math.PI), glass, 0.17, 0.01, 0, g); handle.rotation.z = -Math.PI / 2;
        g.userData.steam = true;
        g.userData.animate = function (tt) { g.position.y = 0.95 + Math.sin(tt * 2.8) * 0.08; g.rotation.y = tt * 1.4; };
      } else if (kind === "vada") {
        const plate = mesh(UNIT_CYL, eMat("plate", function () { return stdMat("#eef1f5", 0.25, 0.15); }), 0, -0.16, 0, g); plate.scale.set(0.62, 0.035, 0.62);
        const bunB = mesh(UNIT_SPHERE_LO, eMat("bun", function () { return stdMat("#e0a655", 0.72, 0.02); }), 0, -0.06, 0, g); bunB.scale.set(0.27, 0.11, 0.27);
        const patty = mesh(UNIT_CYL, eMat("vada", function () { return stdMat("#8f5a22", 0.9, 0.0); }), 0, 0.0, 0, g); patty.scale.set(0.27, 0.1, 0.27);
        const chut = mesh(UNIT_CYL, eMat("chut", function () { return stdMat("#3f9a4a", 0.8, 0.0); }), 0, 0.055, 0, g); chut.scale.set(0.225, 0.025, 0.225);
        const bunT = mesh(UNIT_SPHERE_LO, eMat("bunTop", function () { return stdMat("#eab168", 0.7, 0.02); }), 0, 0.105, 0, g); bunT.scale.set(0.265, 0.13, 0.265);
        g.userData.animate = function (tt) { g.position.y = 0.92 + Math.sin(tt * 2.6 + 1) * 0.08; g.rotation.y = Math.sin(tt * 1.2) * 0.5; };
      } else if (kind === "umbrella") {
        const uTex = canvasTex(256, 32, function (gg, w, h) {
          const cols = ["#f4c321", "#c9202a", "#f4c321", "#14172a", "#f4c321", "#c9202a", "#f4c321", "#14172a"];
          for (let i = 0; i < 8; i++) { gg.fillStyle = cols[i]; gg.fillRect((i / 8) * w, 0, w / 8 + 1, h); }
        });
        const uMat = new THREE.MeshStandardMaterial({ map: uTex, roughness: 0.55, metalness: 0.08, side: THREE.DoubleSide, emissive: 0x3a2a00, emissiveIntensity: 0.3 });
        const canopy = new THREE.Mesh(new THREE.ConeGeometry(0.62, 0.3, 12, 1, true), uMat); canopy.position.y = 0.24; g.add(canopy);
        const tip = mesh(UNIT_SPHERE_LO, eMat("steel", function () { return stdMat("#cfd6e0", 0.35, 0.8); }), 0, 0.43, 0, g); tip.scale.set(0.045, 0.08, 0.045);
        const shaft = mesh(UNIT_CYL, stdMat("#232838", 0.4, 0.5), 0, -0.06, 0, g); shaft.scale.set(0.035, 0.68, 0.035);
        const hook = mesh(torusGeo(0.085, 0.025, 5, 10, Math.PI), stdMat("#2f8f5b", 0.5, 0.2), 0, -0.4, 0.08, g); hook.rotation.y = Math.PI / 2;
        g.userData.animate = function (tt) { g.position.y = 1.0 + Math.sin(tt * 2.5) * 0.09; g.rotation.y = tt * 1.3; };
      } else if (kind === "magnet") {
        const red = stdMat("#e3354f", 0.42, 0.35);
        const silver = eMat("steel", function () { return stdMat("#cfd6e0", 0.35, 0.8); });
        const arc = mesh(new THREE.TorusGeometry(0.25, 0.075, 8, 16, Math.PI), red, 0, 0.1, 0, g); arc.rotation.z = Math.PI;
        [-1, 1].forEach(function (s) {
          const limb = mesh(UNIT_BOX, red, s * 0.25, -0.07, 0, g); limb.scale.set(0.15, 0.3, 0.15);
          const tipM = mesh(UNIT_BOX, silver, s * 0.25, -0.25, 0, g); tipM.scale.set(0.16, 0.1, 0.16);
        });
        g.userData.animate = function (tt) { g.position.y = 1.0 + Math.sin(tt * 2.7) * 0.09; g.rotation.y = tt * 2.0; g.rotation.z = Math.sin(tt * 1.5) * 0.2; };
      }
      g.userData.kind = kind;
      return g;
    }

    function buildAc() {
      const g = new THREE.Group();
      const grille = eMat("acGrille", function () {
        const t = getGrilleTex();
        return new THREE.MeshStandardMaterial({ map: t, roughness: 0.55, metalness: 0.25, emissive: 0xffffff, emissiveMap: t, emissiveIntensity: 0.08 });
      });
      const bodyMat = eMat("acBody", function () { return stdMat("#d7dce5", 0.5, 0.32); });
      const darkMat = eMat("acDark", function () { return stdMat("#2b3142", 0.6, 0.25); });
      const body = mesh(UNIT_BOX, [bodyMat, bodyMat, bodyMat, darkMat, grille, grille], 0, 0.48, 0, g); body.scale.set(1.42, 0.92, 1.18); body.castShadow = !LOW;
      // top vents & feet
      const vent = mesh(UNIT_BOX, darkMat, 0, 0.955, 0, g); vent.scale.set(1.05, 0.03, 0.75);
      [-0.52, 0.52].forEach(function (z) {
        const foot = mesh(UNIT_BOX, darkMat, 0, 0.03, z, g); foot.scale.set(1.5, 0.07, 0.18);
      });
      const pipe = mesh(UNIT_CYL, darkMat, -0.77, 0.42, -0.25, g); pipe.rotation.z = Math.PI / 2; pipe.scale.set(0.09, 0.22, 0.09);
      return g;
    }
    function buildCrate() {
      const g = new THREE.Group();
      const t = getCrateTex();
      const wood = eMat("crateMat", function () { return new THREE.MeshStandardMaterial({ map: t, roughness: 0.86, metalness: 0.02 }); });
      const edge = eMat("crateEdge", function () { return stdMat("#6d3f1d", 0.85, 0.02); });
      const box = mesh(UNIT_BOX, wood, 0, 0.6, 0, g); box.scale.set(1.22, 1.2, 1.22); box.castShadow = !LOW;
      // corner beams
      [-0.61, 0.61].forEach(function (x) { [-0.61, 0.61].forEach(function (z) {
        const b = mesh(UNIT_BOX, edge, x, 0.6, z, g); b.scale.set(0.1, 1.24, 0.1);
      }); });
      [-0.61, 0.61].forEach(function (y) {
        const a = mesh(UNIT_BOX, edge, 0, 0.6 + y, -0.61, g); a.scale.set(1.3, 0.1, 0.08);
        const b = mesh(UNIT_BOX, edge, 0, 0.6 + y, 0.61, g); b.scale.set(1.3, 0.1, 0.08);
      });
      const plate = mesh(PLANE, eMat("plateMat", function () { return new THREE.MeshBasicMaterial({ map: getPlateTex(), transparent: true, toneMapped: false }); }), 0, 0.68, -0.625, g); plate.rotation.y = Math.PI; plate.scale.set(0.5, 0.25, 1);
      return g;
    }
    function buildGantry() {
      const g = new THREE.Group();
      const steel = eMat("gantrySteel", function () { return stdMat("#f2b21b", 0.55, 0.25); });
      const dark = stdMat("#151824", 0.55, 0.3);
      // side posts (just outside the three runnable roofs)
      [-6.05, 6.05].forEach(function (x) {
        const post = mesh(UNIT_BOX, steel, x, -1.45, 0, g); post.scale.set(0.3, 5.8, 0.3);
        const base = mesh(UNIT_BOX, dark, x, -4.25, 0, g); base.scale.set(0.62, 0.2, 0.62);
        const brace = mesh(UNIT_BOX, dark, x * 0.94, 0.98, 0, g); brace.scale.set(0.14, 0.8, 0.16); brace.rotation.z = x > 0 ? 0.6 : -0.6;
      });
      // beam with hazard stripes
      const stripeTex = getGantryStripeTex();
      const stripeMat = new THREE.MeshStandardMaterial({ map: stripeTex, roughness: 0.55, metalness: 0.15, emissive: 0xf4c321, emissiveIntensity: 0.12, emissiveMap: stripeTex });
      const beam = mesh(UNIT_BOX, [steel, steel, steel, dark, stripeMat, stripeMat], 0, 1.46, 0, g); beam.scale.set(12.5, 0.56, 0.42);
      // underside warning skirt
      const skirt = mesh(UNIT_BOX, dark, 0, 1.14, 0, g); skirt.scale.set(12.2, 0.08, 0.34);
      // two readable boards facing the approaching runner
      const signTex = getGantrySignTex();
      const signMat = new THREE.MeshBasicMaterial({ map: signTex, toneMapped: false, fog: true });
      [-2.9, 2.9].forEach(function (x) {
        const frame = mesh(UNIT_BOX, dark, x, 1.93, -0.08, g); frame.scale.set(4.25, 1.22, 0.1);
        const board = mesh(PLANE, signMat, x, 1.93, -0.14, g); board.rotation.y = Math.PI; board.scale.set(4.05, 1.1, 1);
        const lamp = mesh(UNIT_SPHERE_LO, new THREE.MeshBasicMaterial({ color: 0xff5a3c, fog: false }), x - 1.85, 2.44, -0.16, g); lamp.scale.set(0.07, 0.07, 0.05);
      });
      return g;
    }

    art.buildEntity = function (e) {
      if (e.type === "coin" || e.type === "chai" || e.type === "vada" || e.type === "umbrella" || e.type === "magnet") return buildPickup(e.type, e);
      if (e.type === "ac") return buildAc();
      if (e.type === "crate") return buildCrate();
      if (e.type === "gantry") return buildGantry();
      const g = new THREE.Group(); return g;
    };

    /* ============================================================
       Scenery: stations, section boards, buildings, hoardings,
       trees, OHE masts, signals, water
       ============================================================ */
    const PLAT_TOP = -2.1;
    const PLAT_CX = (C.PLATFORM_X[0] + C.PLATFORM_X[1]) / 2;
    const scen = {
      stationRoot: new THREE.Group(), sectionRoot: new THREE.Group(),
      stations: [], sections: [], buildings: [], hoardings: [], trees: [], masts: [], signals: [], water: [],
      built: null
    };
    scene.add(scen.stationRoot); scene.add(scen.sectionRoot);

    function buildStationGroup(st) {
      const g = new THREE.Group();
      const conc = sharedMat("platConc", function () { return stdMat("#666a7c", 0.9, 0.03); });
      const concDark = sharedMat("platDark", function () { return stdMat("#3b3f52", 0.92, 0.03); });
      const yellow = sharedMat("platYellow", function () { return stdMat("#f4c321", 0.62, 0.08); });
      const blueSteel = sharedMat("fobBlue", function () { return stdMat("#1c3d86", 0.62, 0.22); });
      const steel = sharedMat("fobSteel", function () { return stdMat("#aeb6c7", 0.45, 0.55); });
      const roofMat = sharedMat("fobRoof", function () { return stdMat("#3a4360", 0.72, 0.12); });
      const lampMat = sharedMat("platLamp", function () { return new THREE.MeshBasicMaterial({ color: 0xfff0c0, fog: false }); });
      // platforms
      [-1, 1].forEach(function (s) {
        const plat = mesh(UNIT_BOX, conc, s * PLAT_CX, PLAT_TOP - 1.12, 0, g);
        plat.scale.set(2.4, 2.25, 48);
        const edge = mesh(UNIT_BOX, yellow, s * (C.PLATFORM_X[0] + 0.14), PLAT_TOP + 0.015, 0, g);
        edge.scale.set(0.26, 0.035, 48);
        const wall = mesh(UNIT_BOX, concDark, s * (C.PLATFORM_X[1] + 0.08), PLAT_TOP - 1.2, 0, g);
        wall.scale.set(0.16, 2.4, 48);
        // shelter roof + columns
        if (!LOW) {
          const can = mesh(UNIT_BOX, roofMat, s * (PLAT_CX + 0.25), 0.72, 0, g);
          can.scale.set(2.0, 0.12, 38);
          const fascia = mesh(UNIT_BOX, blueSteel, s * (C.PLATFORM_X[0] + 0.25), 0.66, 0, g);
          fascia.scale.set(0.12, 0.26, 38);
          for (let z = -16; z <= 16; z += 8) {
            const col = mesh(UNIT_BOX, steel, s * (C.PLATFORM_X[0] + 1.55), -0.7, z, g);
            col.scale.set(0.16, 2.8, 0.16);
            const sp = mesh(UNIT_SPHERE_LO, lampMat, s * (PLAT_CX + 0.2), 0.58, z + 1.2, g); sp.scale.set(0.14, 0.05, 0.14);
          }
        }
        // platform name boards
        const signs = st._signs || (st._signs = makeSignTextures(st));
        const bmat = new THREE.MeshBasicMaterial({ map: signs.plat, toneMapped: false, fog: true });
        const zs = LOW ? [0] : [-13, 13];
        zs.forEach(function (bz) {
          const board = mesh(PLANE, bmat, s * (C.PLATFORM_X[0] + 0.18), -0.62, bz, g);
          board.scale.set(4.5, 2.03, 1);
          board.rotation.y = s < 0 ? Math.PI / 2 : -Math.PI / 2;
          const back = mesh(UNIT_BOX, concDark, s * (C.PLATFORM_X[0] + 0.06), -0.62, bz, g);
          back.scale.set(0.12, 1.3, 4.3);
          const legL = mesh(UNIT_BOX, steel, s * (C.PLATFORM_X[0] + 0.16), -1.75, bz - 1.5, g); legL.scale.set(0.1, 0.8, 0.1);
          const legR = mesh(UNIT_BOX, steel, s * (C.PLATFORM_X[0] + 0.16), -1.75, bz + 1.5, g); legR.scale.set(0.1, 0.8, 0.1);
        });
        // benches & luggage trolleys on the platform
        if (!LOW) {
          [-7, 7].forEach(function (bz) {
            const bench = mesh(UNIT_BOX, blueSteel, s * (PLAT_CX + 0.2), PLAT_TOP + 0.28, bz, g); bench.scale.set(0.5, 0.12, 2.2);
            const backR = mesh(UNIT_BOX, blueSteel, s * (PLAT_CX + 0.48), PLAT_TOP + 0.55, bz, g); backR.scale.set(0.1, 0.5, 2.2);
          });
        }
      });
      // Foot overbridge
      const deck = mesh(UNIT_BOX, conc, 0, 7.02, 0, g); deck.scale.set(26.4, 0.36, 3.6);
      const rail1 = mesh(UNIT_BOX, blueSteel, 0, 7.72, -1.68, g); rail1.scale.set(26.4, 0.95, 0.1);
      const rail2 = mesh(UNIT_BOX, blueSteel, 0, 7.72, 1.68, g); rail2.scale.set(26.4, 0.95, 0.1);
      const lip = mesh(UNIT_BOX, yellow, 0, 7.02, -1.87, g); lip.scale.set(26.4, 0.24, 0.14);
      // pillars
      [-11.2, -3.6, 3.6, 11.2].forEach(function (px) {
        const pil = mesh(UNIT_BOX, conc, px, 1.35, 0, g); pil.scale.set(0.55, 11.4, 0.55);
        const cap = mesh(UNIT_BOX, blueSteel, px, 6.72, 0, g); cap.scale.set(1.1, 0.3, 3.2);
      });
      // Stairs (along platforms, descending toward +z)
      if (!LOW) {
        [-1, 1].forEach(function (s) {
          const sx = s * (PLAT_CX - 0.3);
          const z0 = 1.8, z1 = 14.0, yTop = 6.86, yBot = PLAT_TOP;
          const dz = z1 - z0, dy = yTop - yBot;
          const len = Math.sqrt(dz * dz + dy * dy), ang = Math.atan2(dy, dz);
          const st1 = mesh(UNIT_BOX, concDark, sx, (yTop + yBot) / 2, (z0 + z1) / 2, g);
          st1.scale.set(1.7, 0.24, len); st1.rotation.x = ang;
          for (let i = 1; i <= 6; i++) {
            const u = i / 7;
            const step = mesh(UNIT_BOX, conc, sx, yTop - dy * u + 0.18, z0 + dz * u, g);
            step.scale.set(1.64, 0.14, 0.72);
          }
          const hr = mesh(UNIT_BOX, blueSteel, sx + s * 0.82, (yTop + yBot) / 2 + 0.6, (z0 + z1) / 2, g);
          hr.scale.set(0.09, 0.1, len); hr.rotation.x = ang;
        });
      }
      // Big illuminated station board on the front of the FOB
      const signs = st._signs || (st._signs = makeSignTextures(st));
      const boardMat = new THREE.MeshBasicMaterial({ map: signs.fob, toneMapped: false, fog: true });
      const signW = 12.4, signH = signW * (224 / 1024);
      const backBoard = mesh(UNIT_BOX, concDark, 0, 8.92, -1.7, g); backBoard.scale.set(signW + 0.5, signH + 0.5, 0.26);
      const boardFront = mesh(PLANE, boardMat, 0, 8.92, -1.86, g); boardFront.scale.set(signW, signH, 1); boardFront.rotation.y = Math.PI;
      const boardBack = mesh(PLANE, boardMat, 0, 8.92, -1.54, g); boardBack.scale.set(signW, signH, 1);
      // support posts + top truss + lamps
      [-5.4, 5.4].forEach(function (px) {
        const leg = mesh(UNIT_BOX, steel, px, 8.0, -1.67, g); leg.scale.set(0.16, 4.4, 0.16);
        const glow = makeGlowSprite(0xffd98a, 4.8, 0.7); glow.position.set(px, 8.4, -2.1); g.add(glow);
        const lamp = mesh(UNIT_SPHERE_LO, lampMat, px, 9.95, -1.86, g); lamp.scale.set(0.16, 0.14, 0.1);
      });
      // station flags / bunting on terminus
      if (st.terminus) {
        for (let i = 0; i < 7; i++) {
          const flag = mesh(UNIT_BOX, i % 2 ? yellow : (sharedMat("flagRed", function () { return stdMat("#c9202a", 0.7, 0.02); })), -7.8 + i * 2.6, 8.1, -2.1, g);
          flag.scale.set(0.5, 0.7, 0.06); flag.rotation.z = 0.25 + (i % 2) * 0.2;
        }
      }
      return g;
    }

    function buildSectionSign(section, mode, side) {
      const g = new THREE.Group();
      const tex = makeSectionTexture(section, mode);
      const mat = new THREE.MeshBasicMaterial({ map: tex, toneMapped: false, fog: true });
      const W = 13.2, H = W * (208 / 1024);
      const frame = mesh(UNIT_BOX, stdMat("#151826", 0.7, 0.2), side * 11.4, 4.6, 0, g);
      frame.scale.set(W + 0.4, H + 0.36, 0.28); frame.rotation.y = side < 0 ? -0.16 : 0.16;
      const face = mesh(PLANE, mat, side * 11.4, 4.6, 0, g);
      face.scale.set(W, H, 1); face.rotation.y = Math.PI + (side < 0 ? -0.16 : 0.16);
      face.position.x += side < 0 ? -0.26 : 0.26; face.position.z -= 0.16;
      const postMat = stdMat("#2a2f44", 0.75, 0.32);
      [side * 7.3, side * 15.5].forEach(function (px) {
        const post = mesh(UNIT_BOX, postMat, px, -0.2 + 0.6, 0.08, g);
        post.scale.set(0.3, 8.4, 0.3);
      });
      return g;
    }

    /* ---------------- Buildings ---------------- */
    const BSEG = 22, BCOUNT = 20;
    const tankMatB = stdMat("#262c40", 0.8, 0.12);
    const anteMatB = stdMat("#20243a", 0.6, 0.4);
    const rimMatB = stdMat("#1e2238", 0.85, 0.06);
    const acMatB = stdMat("#9ca4b6", 0.6, 0.35);
    (function buildBuildingPool() {
      for (let side = 0; side < 2; side++) {
        for (let i = 0; i < BCOUNT; i++) {
          const g = new THREE.Group();
          const box = mesh(UNIT_BOX, null, 0, 0.5, 0, g);
          box.scale.set(1, 1, 1);
          const rim = mesh(UNIT_BOX, rimMatB, 0, 1, 0, g);
          const tank = mesh(UNIT_CYL8, tankMatB, 0, 1, 0, g);
          const tankTop = mesh(UNIT_CYL8, tankMatB, 0, 1, 0, g);
          const ante = mesh(UNIT_CYL8, anteMatB, 0, 1, 0, g);
          const acBox = mesh(UNIT_BOX, acMatB, 0, 1, 0, g);
          g.visible = false;
          scene.add(g);
          scen.buildings.push({ group: g, box: box, rim: rim, tank: tank, tankTop: tankTop, ante: ante, ac: acBox, side: side, slot: i });
        }
      }
    })();

    /* ---------------- Hoardings ---------------- */
    const HCOUNT = 8, HSEG = 46;
    (function buildHoardingPool() {
      const frameMat = stdMat("#181c30", 0.7, 0.25);
      const postMat = stdMat("#343a54", 0.75, 0.35);
      for (let i = 0; i < HCOUNT; i++) {
        const g = new THREE.Group();
        const frame = mesh(UNIT_BOX, frameMat, 0, 0, 0, g); frame.scale.set(9.4, 5.0, 0.3);
        const face = mesh(PLANE, null, 0, 0, -0.166, g); face.scale.set(9.0, 4.5, 1);
        [-3.6, 3.6].forEach(function (px) {
          const post = mesh(UNIT_BOX, postMat, px, -4.15, 0.12, g); post.scale.set(0.3, 8.2, 0.3);
          const lamp = mesh(UNIT_SPHERE_LO, sharedMat("hoardLamp", function () { return new THREE.MeshBasicMaterial({ color: 0xffe7a8, fog: false }); }), px, 2.6, -0.42, g); lamp.scale.set(0.11, 0.11, 0.11);
        });
        g.visible = false;
        scene.add(g);
        scen.hoardings.push({ group: g, face: face, slot: i, side: 0, k: 0 });
      }
    })();
    const hoardMats = [];
    function getHoardMat(i) {
      i = ((i % HOARD_DEFS.length) + HOARD_DEFS.length) % HOARD_DEFS.length;
      if (!hoardMats[i]) {
        const tex = getHoardTexture(i);
        hoardMats[i] = new THREE.MeshStandardMaterial({ map: tex, emissiveMap: tex, emissive: 0xffffff, emissiveIntensity: 0.5, roughness: 0.62, metalness: 0.05 });
      }
      return hoardMats[i];
    }

    /* ---------------- Trees ---------------- */
    const TCOUNT = 12, TSEG = 29;
    (function buildTreePool() {
      const trunkMat = stdMat("#3f2f28", 0.92, 0.02);
      const leafA = stdMat("#1e5137", 0.88, 0.02);
      const leafB = stdMat("#2a6b43", 0.86, 0.02);
      for (let i = 0; i < TCOUNT; i++) {
        const g = new THREE.Group();
        const trunk = mesh(UNIT_CYL8, trunkMat, 0, 1.4, 0, g); trunk.scale.set(0.32, 2.8, 0.32);
        const c1 = mesh(UNIT_SPHERE_LO, leafA, 0, 3.3, 0, g); c1.scale.set(1.65, 1.35, 1.65);
        const c2 = mesh(UNIT_SPHERE_LO, leafB, 0.7, 2.8, 0.3, g); c2.scale.set(1.05, 0.9, 1.05);
        const c3 = mesh(UNIT_SPHERE_LO, leafA, -0.65, 2.9, -0.35, g); c3.scale.set(1.0, 0.85, 1.0);
        g.visible = false; scene.add(g);
        scen.trees.push({ group: g, slot: i });
      }
    })();

    /* ---------------- OHE masts ---------------- */
    (function buildMastPool() {
      const mastMat = sharedMat("mastSteel", function () { return stdMat("#6a7389", 0.55, 0.55); });
      const darkMast = sharedMat("mastDark", function () { return stdMat("#252b3d", 0.7, 0.4); });
      const insMat = sharedMat("insulator", function () { return stdMat("#bcc4d2", 0.3, 0.25); });
      for (let j = 0; j < 7; j++) {
        for (let s = 0; s < 2; s++) {
          const sign = s === 0 ? -1 : 1;
          const g = new THREE.Group();
          const pole = mesh(UNIT_BOX, mastMat, sign * 13.45, 1.05, 0, g); pole.scale.set(0.3, 10.9, 0.3);
          const base = mesh(UNIT_BOX, darkMast, sign * 13.45, -4.1, 0, g); base.scale.set(0.65, 0.45, 0.65);
          const arm = mesh(UNIT_BOX, mastMat, sign * 11.65, 5.55, 0, g); arm.scale.set(3.85, 0.14, 0.14);
          const arm2 = mesh(UNIT_BOX, mastMat, sign * 11.65, 5.95, 0, g); arm2.scale.set(3.5, 0.09, 0.09);
          const strut = mesh(UNIT_BOX, mastMat, sign * 12.62, 5.1, 0, g); strut.scale.set(0.09, 1.35, 0.09); strut.rotation.z = sign * -0.55;
          [9.9, 11.25, 12.4].forEach(function (ax, ai) {
            const ins = mesh(UNIT_CYL8, insMat, sign * ax, 5.35 - (ai === 1 ? 0 : 0.12), 0, g); ins.scale.set(0.14, 0.36, 0.14);
            const drop = mesh(UNIT_BOX, darkMast, sign * ax, 5.2, 0, g); drop.scale.set(0.05, 0.45, 0.05);
          });
          const lamp = mesh(UNIT_SPHERE_LO, insMat, sign * 13.45, 6.5, 0, g); lamp.scale.set(0.12, 0.12, 0.12);
          g.visible = false; scene.add(g);
          scen.masts.push({ group: g, j: j, side: sign });
        }
      }
    })();

    /* ---------------- Signals ---------------- */
    (function buildSignalPool() {
      const poleMat = sharedMat("sigPole", function () { return stdMat("#8e96a8", 0.5, 0.5); });
      const headMat = sharedMat("sigHead", function () { return stdMat("#141824", 0.6, 0.3); });
      for (let i = 0; i < 4; i++) {
        const g = new THREE.Group();
        const pole = mesh(UNIT_BOX, poleMat, 0, -1.6, 0, g); pole.scale.set(0.16, 5.5, 0.16);
        const base = mesh(UNIT_BOX, headMat, 0, -4.15, 0, g); base.scale.set(0.5, 0.35, 0.5);
        const head = mesh(UNIT_BOX, headMat, 0, 1.35, 0, g); head.scale.set(0.56, 1.55, 0.32);
        const hood = mesh(UNIT_BOX, headMat, 0, 2.15, -0.1, g); hood.scale.set(0.72, 0.1, 0.55);
        const cols = ["#ff4a3a", "#ffc83a", "#3ddc97"];
        const lamps = [];
        cols.forEach(function (c, li) {
          const mat = new THREE.MeshBasicMaterial({ color: c, fog: false });
          const sp = mesh(UNIT_SPHERE_LO, mat, 0, 1.83 - li * 0.48, -0.18, g); sp.scale.set(0.15, 0.15, 0.08);
          lamps.push(sp);
          const glow = makeGlowSprite(new THREE.Color(c).getHex(), 1.6, 0.55); glow.position.set(0, 1.83 - li * 0.48, -0.25); g.add(glow);
          glow.userData.idx = li;
        });
        g.visible = false; scene.add(g);
        scen.signals.push({ group: g, slot: i, lamps: lamps, glows: g.children.filter(function (o) { return o.isSprite; }) });
      }
    })();

    /* ---------------- Water strips ---------------- */
    (function buildWater() {
      const mat = new THREE.MeshStandardMaterial({ color: 0x1c4a6a, roughness: 0.18, metalness: 0.42, transparent: true, opacity: 0.94 });
      for (let s = 0; s < 2; s++) {
        const m = mesh(PLANE, mat, (s === 0 ? -1 : 1) * 92.5, C.GROUND_Y + 0.22, 0, null);
        m.rotation.x = -Math.PI / 2; m.scale.set(150, 460, 1);
        scene.add(m);
        scen.water.push(m);
      }
      scen.waterMat = mat;
    })();

    function themeInfo(built, km) {
      let best = null;
      const arr = built.stations;
      for (let i = 0; i < arr.length; i++) {
        const s = arr[i];
        if (s.km >= km - 0.001) { if (!best || s.km < best.km) best = s; }
      }
      if (!best) best = arr[arr.length - 1];
      const key = best && best.theme ? best.theme : "suburb";
      return { key: key, theme: C.THEMES[key] || C.THEMES.suburb };
    }
    function nearStop(built, z, margin) {
      if (!built) return false;
      const stops = built.stops;
      for (let i = 0; i < stops.length; i++) if (Math.abs(stops[i].z - z) < margin) return true;
      return false;
    }

    function updateBuildings(playerZ, built) {
      if (!built) return;
      const base = Math.floor((playerZ - 44) / BSEG);
      const minZ = -50, maxZ = built.routeZ + 120;
      for (let bi = 0; bi < scen.buildings.length; bi++) {
        const rec = scen.buildings[bi];
        const k = base + rec.slot;
        const z = k * BSEG + 7;
        const r0 = C.hash2(k, 101 + rec.side * 37), r1 = C.hash2(k, 211 + rec.side * 17), r2 = C.hash2(k, 307 + rec.side * 5);
        const r3 = C.hash2(k, 409 + rec.side * 3), r4 = C.hash2(k, 503 + rec.side * 11), r5 = C.hash2(k, 601 + rec.side * 7);
        const km = Math.max(built.mode.endKm, Math.min(built.mode.startKm, built.mode.startKm - z / built.unitsPerKm));
        const ti = themeInfo(built, km);
        const theme = ti.theme;
        const skip = z < minZ || z > maxZ || r0 > 0.9 || (theme.water && r0 < 0.4) || (LOW && r2 < 0.35);
        if (skip) { rec.group.visible = false; continue; }
        const hBase = lerp(theme.hMin, theme.hMax, Math.pow(r1, 1.25));
        const tower = r2 < theme.tower * 0.85;
        const h = Math.min(38, hBase * (tower ? 1.45 + r3 * 0.55 : 1));
        const w = 7.0 + r4 * 6.4;
        const d = 10.5 + r5 * 7.5;
        const inner = 16.7 + r3 * 3.0;
        const sign = rec.side === 0 ? -1 : 1;
        const x = sign * (inner + w / 2);
        const zj = z + (r4 - 0.5) * 5.5;
        const g = rec.group;
        g.visible = true;
        g.position.set(x, C.GROUND_Y, zj);
        const box = rec.box;
        box.scale.set(w, h, d);
        box.position.set(0, h / 2, 0);
        const matIdx = Math.floor(r5 * 2) % 2;
        const mat = getFacade(ti.key, matIdx);
        if (box.material !== mat) box.material = mat;
        const rim = rec.rim;
        rim.visible = r1 > 0.28 || tower;
        rim.scale.set(w + 0.22, 0.28, d + 0.22); rim.position.set(0, h + 0.08, 0);
        const tank = rec.tank, tankTop = rec.tankTop, ante = rec.ante, acBox = rec.ac;
        const tw = 0.95 + r3 * 0.55, th = 1.25 + r4 * 0.55;
        const hasTank = r4 > 0.32;
        tank.visible = hasTank; tankTop.visible = hasTank;
        tank.position.set(-w * 0.22, h + 0.35 + th / 2, d * 0.16); tank.scale.set(tw, th, tw);
        tankTop.position.set(-w * 0.22, h + 0.35 + th + 0.06, d * 0.16); tankTop.scale.set(tw * 1.08, 0.12, tw * 1.08);
        const hasAnte = tower || r2 > 0.62;
        ante.visible = hasAnte;
        const ah = 1.8 + r5 * 2.6;
        ante.position.set(w * 0.25, h + ah / 2, -d * 0.2); ante.scale.set(0.07, ah, 0.07);
        acBox.visible = r2 > 0.48;
        acBox.position.set(w * 0.08, h + 0.46, -d * 0.28); acBox.scale.set(1.25, 0.6, 0.85);
        // occasional roof hoist beam silhouette
        if (tower) { g.rotation.y = 0; }
      }
    }

    function updateHoardings(playerZ, built) {
      if (!built) return;
      const base = Math.floor((playerZ - 34) / HSEG);
      for (let i = 0; i < scen.hoardings.length; i++) {
        const rec = scen.hoardings[i];
        const k = base + i;
        const z = k * HSEG + 21;
        const near = nearStop(built, z, 31) || z < 14 || z > built.routeZ - 12;
        const r = C.hash2(k, 991);
        if (near || r < 0.1 || (LOW && (k & 1))) { rec.group.visible = false; continue; }
        const side = k & 1; // 0 left, 1 right
        const g = rec.group;
        g.visible = true;
        g.position.set((side === 0 ? -1 : 1) * 14.55, 3.65 + C.hash2(k, 997) * 1.0, z);
        g.rotation.y = Math.PI + (side === 0 ? -0.26 : 0.26);
        g.rotation.z = (C.hash2(k, 999) - 0.5) * 0.025;
        const mi = ((k % HOARD_DEFS.length) + HOARD_DEFS.length) % HOARD_DEFS.length;
        rec.face.material = getHoardMat(mi);
      }
    }

    function updateTrees(playerZ, built) {
      if (!built) return;
      const base = Math.floor((playerZ + 10) / TSEG);
      for (let i = 0; i < scen.trees.length; i++) {
        const rec = scen.trees[i];
        const k = base + rec.slot;
        const z = k * TSEG + 11;
        const r = C.hash2(k, 733), r2 = C.hash2(k, 741);
        const km = Math.max(built.mode.endKm, Math.min(built.mode.startKm, built.mode.startKm - z / built.unitsPerKm));
        const ti = themeInfo(built, km);
        const ok = z > -25 && z < built.routeZ + 80 && !nearStop(built, z, 22) && r > (0.2 + (ti.theme.tower || 0) * 0.35) && !(LOW && (i & 1));
        rec.group.visible = ok;
        if (!ok) continue;
        const sign = (k & 1) ? 1 : -1;
        rec.group.position.set(sign * (15.05 + C.hash2(k, 737) * 1.35), C.GROUND_Y, z);
        const sc = 0.72 + r2 * 0.58;
        rec.group.scale.set(sc, sc * (0.9 + r * 0.35), sc);
        rec.group.rotation.y = r * TAU;
      }
    }

    function updateMasts(playerZ, built) {
      const baseK = Math.floor((playerZ + 14) / 28);
      const maxZ = built ? built.routeZ + 50 : 99999;
      for (let i = 0; i < scen.masts.length; i++) {
        const rec = scen.masts[i];
        const k = baseK + rec.j;
        const z = k * 28;
        const vis = z > 2 && z < maxZ;
        rec.group.visible = vis;
        if (vis) rec.group.position.z = z;
      }
    }

    function updateSignals(playerZ, time, built) {
      const base = Math.floor((playerZ + 30) / 88);
      const maxZ = built ? built.routeZ + 30 : 99999;
      for (let i = 0; i < scen.signals.length; i++) {
        const rec = scen.signals[i];
        const k = base + i;
        const z = k * 88 + 44;
        const ok = z > 18 && z < maxZ;
        rec.group.visible = ok;
        if (!ok) continue;
        const side = (k & 1) ? 1 : -1;
        rec.group.position.set(side * 6.08, 0, z);
        const aspect = k % 5 === 0 ? 0 : (k % 5 === 4 ? 1 : 2);
        rec.glows.forEach(function (gl) { gl.visible = gl.userData.idx === aspect; });
        rec.lamps.forEach(function (lp, li) { lp.material.color.setHex(li === aspect ? [0xff4a3a, 0xffc83a, 0x3ddc97][li] : [0x3a1a1c, 0x3a3018, 0x16382c][li]); });
      }
    }

    art.updateWorld = function (dt, playerZ, built, time) {
      if (built) scen.built = built;
      const b = scen.built;
      skyDome.position.set(0, 0, playerZ);
      updateBuildings(playerZ, b);
      updateHoardings(playerZ, b);
      updateTrees(playerZ, b);
      updateMasts(playerZ, b);
      updateSignals(playerZ, time, b);
      for (let i = 0; i < scen.water.length; i++) {
        const w = scen.water[i];
        w.position.z = playerZ + 170;
        w.position.x = (i === 0 ? -1 : 1) * 92.5;
      }
      // Station visibility window
      for (let i = 0; i < scen.stations.length; i++) {
        const rec = scen.stations[i];
        const d = rec.st.z - playerZ;
        rec.g.visible = d > -58 && d < 185;
      }
    };

    /* ============================================================
       Mode setup: stations + section boards for one route
       ============================================================ */
    art.setMode = function (built) {
      scen.built = built;
      // Clear old stations / sections
      while (scen.stationRoot.children.length) scen.stationRoot.remove(scen.stationRoot.children[0]);
      while (scen.sectionRoot.children.length) scen.sectionRoot.remove(scen.sectionRoot.children[0]);
      scen.stations = [];
      scen.sections = [];
      for (let i = 0; i < built.stations.length; i++) {
        const st = built.stations[i];
        if (!st._signs) st._signs = makeSignTextures(st);
        const g = buildStationGroup(st);
        g.position.z = st.z;
        g.visible = false;
        scen.stationRoot.add(g);
        scen.stations.push({ st: st, g: g });
      }
      // Section boards: route start + every section boundary inside the route
      const boundaries = [56, 47, 38, 31.5, 24, 18, 13, 8, 3.5];
      const entries = [];
      const startKm = built.mode.startKm, endKm = built.mode.endKm, upk = built.unitsPerKm;
      let z0 = 34;
      if (nearStop(built, z0, 24)) z0 = 58;
      entries.push({ z: z0, km: startKm - z0 / upk });
      for (let i = 0; i < boundaries.length; i++) {
        const b = boundaries[i];
        if (b >= startKm - 0.6 || b <= endKm + 0.6) continue;
        let z = (startKm - b) * upk + 24;
        if (nearStop(built, z, 26)) z += 34;
        if (nearStop(built, z, 26)) z -= 68;
        entries.push({ z: z, km: Math.min(startKm - 0.05, b + 0.1) });
      }
      entries.sort(function (a, b) { return a.z - b.z; });
      for (let i = 0; i < entries.length; i++) {
        const en = entries[i];
        const section = C.sectionForKm(en.km);
        const side = i % 2 === 0 ? -1 : 1;
        const g = buildSectionSign(section, built.mode, side);
        g.position.z = en.z;
        scen.sectionRoot.add(g);
        scen.sections.push({ g: g, z: en.z, section: section });
      }
    };

    /* ============================================================
       Sky / fog / lighting / wetness
       ============================================================ */
    const _tmpColor = new THREE.Color();
    function srgbVec(arr, out) {
      _tmpColor.setRGB(arr[0] / 255, arr[1] / 255, arr[2] / 255, THREE.SRGBColorSpace);
      out.set(_tmpColor.r, _tmpColor.g, _tmpColor.b);
      return out;
    }
    let curSunDir = new THREE.Vector3(0.4, 0.3, 0.86).normalize();
    art.setSky = function (sky, opts) {
      opts = opts || {};
      const dark = clamp(sky.dark || 0, 0, 1);
      const rain = clamp(opts.rain || 0, 0, 1);
      const wet = clamp(opts.wet === undefined ? rain : opts.wet, 0, 1);
      srgbVec(sky.top, skyUniforms.uTop.value);
      srgbVec(sky.mid, skyUniforms.uMid.value);
      srgbVec(sky.low, skyUniforms.uLow.value);
      srgbVec(sky.sun, skyUniforms.uSun.value);
      srgbVec(sky.haze, skyUniforms.uHaze.value);
      skyUniforms.uStar.value = sky.star || 0;
      skyUniforms.uClouds.value = clamp(0.26 + rain * 0.66 + dark * 0.18, 0, 1);
      skyUniforms.uTime.value = opts.time || 0;
      skyUniforms.uFlash.value = opts.flash || 0;
      const sd = opts.sunDir || { x: 0.38, y: lerp(0.5, 0.12, clamp((opts.tod || 0) / 4.5, 0, 1)), z: 0.82 };
      curSunDir.set(sd.x, sd.y, sd.z).normalize();
      skyUniforms.uSunDir.value.copy(curSunDir);
      // fog
      const fogCol = sky.fog || [90, 100, 130];
      scene.fog.color.setRGB(fogCol[0] / 255, fogCol[1] / 255, fogCol[2] / 255, THREE.SRGBColorSpace);
      scene.fog.near = lerp(72, 34, rain) - dark * 8;
      scene.fog.far = lerp(292, 152, rain) - dark * 26;
      // lights
      const sunArr = sky.sun || [255, 240, 210];
      hemi.color.setRGB(lerp(0.95, 0.55, dark), lerp(0.97, 0.66, dark), lerp(1.0, 0.95, dark));
      hemi.groundColor.setRGB(0.22 + 0.1 * (1 - dark), 0.23 + 0.1 * (1 - dark), 0.34 + 0.1 * (1 - dark));
      hemi.intensity = lerp(1.35, 0.62, dark) * (1 - rain * 0.1);
      sun.color.setRGB(sunArr[0] / 255, sunArr[1] / 255, sunArr[2] / 255, THREE.SRGBColorSpace);
      sun.intensity = lerp(2.6, 0.62, dark) * (1 - rain * 0.45);
      fill.intensity = lerp(0.42, 0.3, dark) + rain * 0.05;
      fill.color.setRGB(0.55, 0.7, 1.0);
      // facade & billboard glow strengthens after dark
      for (let i = 0; i < facadeMats.length; i++) facadeMats[i].emissiveIntensity = 0.16 + dark * 0.95 + rain * 0.15;
      for (let i = 0; i < hoardMats.length; i++) {
        if (hoardMats[i]) hoardMats[i].emissiveIntensity = 0.32 + dark * 0.62;
      }
      // wet roofs
      for (let i = 0; i < laneMats.length; i++) {
        const lm = laneMats[i];
        if (lm) {
          lm.roof.roughness = lerp(0.68, 0.2, wet);
          lm.roof.metalness = lerp(0.28, 0.55, wet);
          lm.side.roughness = lerp(lm.baseRug, 0.3, wet * 0.8);
        }
      }
      if (scen.waterMat) {
        srgbVec([Math.round(lerp(34, 12, dark)) + rain * 6, Math.round(lerp(82, 26, dark)), Math.round(lerp(118, 54, dark))], _c3);
        scen.waterMat.color.setRGB(_c3.x, _c3.y, _c3.z);
        scen.waterMat.roughness = lerp(0.16, 0.3, rain);
      }
      // rain light
      rainMat.color.setRGB(0.72, 0.82, 1.0);
    };
    const _c3 = new THREE.Vector3();
    art.setSunTarget = function (x, z) {
      sun.target.position.set(x, 0, z);
      sun.target.updateMatrixWorld();
      sun.position.set(x + curSunDir.x * 62, 28 + curSunDir.y * 40, z + curSunDir.z * 62);
      sun.updateMatrixWorld();
    };
    art.setQuality = function (low) {
      LOW = !!low;
      if (renderer) {
        renderer.shadowMap.enabled = !LOW;
      }
      sun.castShadow = !LOW;
      if (LOW) {
        scene.fog.far *= 0.9;
      }
    };
    art.getQuality = function () { return LOW; };
    art.setViewport = function (w, h, dpr) {
      pUniforms.uScale.value = Math.max(320, (h || 720) * (dpr || 1) * 0.85);
    };
    art.setWeatherFx = function (dt, rain, wind, time, anchorX, anchorZ, boltSeed, boltAlpha) {
      updateRain(dt, rain, wind || 0, time || 0, anchorX || 0, anchorZ || 0);
      updateBolt(boltSeed || 1, boltAlpha || 0, anchorX || 0, anchorZ || 0);
    };
    art.sun = sun;
    art.hemi = hemi;
    art.renderer = renderer;
    art.scen = scen;

    return art;
  }
})();
