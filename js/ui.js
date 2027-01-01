/* Gully Arcade — shared helpers */
(function () {
  "use strict";

  const Arcade = {};
  Arcade.TAU = Math.PI * 2;
  Arcade.$ = function (id) { return document.getElementById(id); };
  Arcade.clamp = function (v, a, b) { return v < a ? a : v > b ? b : v; };
  Arcade.lerp = function (a, b, t) { return a + (b - a) * t; };
  Arcade.rand = function (a, b) { return a + Math.random() * (b - a); };
  Arcade.randInt = function (a, b) { return Math.floor(a + Math.random() * (b - a + 1)); };
  Arcade.choice = function (arr) { return arr[Math.floor(Math.random() * arr.length)]; };
  Arcade.dist = function (x1, y1, x2, y2) { const dx = x2 - x1, dy = y2 - y1; return Math.sqrt(dx * dx + dy * dy); };
  Arcade.angleDiff = function (a, b) { let d = (b - a) % (Math.PI * 2); if (d > Math.PI) d -= Math.PI * 2; if (d < -Math.PI) d += Math.PI * 2; return d; };
  Arcade.easeOut = function (t) { return 1 - Math.pow(1 - t, 3); };
  Arcade.isTouch = (function () {
    try {
      return window.matchMedia("(pointer: coarse)").matches || (navigator.maxTouchPoints > 0 && window.innerWidth < 1100);
    } catch (e) { return "ontouchstart" in window; }
  })();
  document.body.classList.toggle("is-touch", !!Arcade.isTouch);
  Arcade.isTouch = Arcade.isTouch || ("ontouchstart" in window && window.innerWidth < 1100);
  if (Arcade.isTouch) document.body.classList.add("is-touch");

  Arcade.storeGet = function (key, fallback) {
    try {
      const raw = localStorage.getItem(key);
      if (raw == null) return fallback;
      const val = JSON.parse(raw);
      return val == null ? fallback : val;
    } catch (e) { return fallback; }
  };
  Arcade.storeSet = function (key, val) {
    try { localStorage.setItem(key, JSON.stringify(val)); return true; } catch (e) { return false; }
  };
  Arcade.vibrate = function (ms) {
    try { if (navigator.vibrate) navigator.vibrate(ms); } catch (e) { /* ignore */ }
  };
  Arcade.pad = function (n, len) { let s = String(Math.max(0, Math.floor(n))); while (s.length < len) s = "0" + s; return s; };
  Arcade.fmtTime = function (sec) {
    sec = Math.max(0, Math.ceil(sec));
    const m = Math.floor(sec / 60), s = sec % 60;
    return (m < 10 ? "0" : "") + m + ":" + (s < 10 ? "0" : "") + s;
  };
  Arcade.roundRect = function (ctx, x, y, w, h, r) {
    const rr = Math.min(r, Math.abs(w) / 2, Math.abs(h) / 2);
    ctx.beginPath();
    ctx.moveTo(x + rr, y);
    ctx.arcTo(x + w, y, x + w, y + h, rr);
    ctx.arcTo(x + w, y + h, x, y + h, rr);
    ctx.arcTo(x, y + h, x, y, rr);
    ctx.arcTo(x, y, x + w, y, rr);
    ctx.closePath();
  };
  Arcade.muteIcons = function () {
    const muted = window.ArcadeAudio ? window.ArcadeAudio.isMuted() : false;
    document.querySelectorAll("[data-mute]").forEach(function (btn) {
      const ico = btn.querySelector(".mute-ico");
      const lab = btn.querySelector("[data-mute-label]");
      if (ico) ico.textContent = muted ? "🔇" : "🔊";
      if (lab) lab.textContent = muted ? "Sound Off" : "Sound On";
    });
    ["dk-mute", "ml-mute"].forEach(function (id) {
      const el = document.getElementById(id);
      if (el) el.textContent = muted ? "🔇" : "🔊";
    });
  };

  window.Arcade = Arcade;
})();
