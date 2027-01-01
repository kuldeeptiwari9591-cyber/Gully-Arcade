/* Gully Arcade — Mumbai Local MemeAudioManager
   Manages "Sanskari" (PG) vs "Backchodi" (18+) meme dialogue playback,
   filtering, cooldowns, priority preemption, no-repeat selection, and
   background music ducking. */
(function (root, factory) {
  "use strict";
  const api = factory(root);
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  if (root) root.MemeAudioManager = api;
})(typeof window !== "undefined" ? window : (typeof globalThis !== "undefined" ? globalThis : this), function (root) {
  "use strict";

  const STORAGE_KEY = "mumbai_local_audio_mode";
  const DEFAULT_MODE = "sanskari";
  const BACKCHODI_PRIORITY = 0.7;
  const BASE_PATHS = {
    sanskari: "audio/sanskari/",
    backchodi: "audio/backchodi/"
  };
  const DEFAULT_VOLUME = 0.9;
  const DUCK_FACTOR = 0.5;
  const DUCK_DOWN_SEC = 0.06;
  const DUCK_UP_SEC = 0.22;

  const TRIGGER_MAP = {
    idle_homepage: {
      sanskari: ["jaldi_bol.mp3"],
      backchodi: []
    },
    game_start: {
      sanskari: ["chaliye_shuru.mp3"],
      backchodi: ["bhaag_dk_bose.mp3", "maut_ka_nanga_naach.mp3"]
    },
    tc_chase: {
      sanskari: ["ab_tu_gaya.mp3"],
      backchodi: ["pakdo_mc.mp3", "marna_hai_kya.mp3", "ruk_ja_bsdk.mp3", "abbe_saale.mp3"]
    },
    near_miss: {
      sanskari: ["bhai_bhai.mp3", "heavy_driver.mp3"],
      backchodi: ["gote_muh_mein.mp3", "bach_gaya_bsdk.mp3"]
    },
    ramp_jump: {
      sanskari: ["land_kara_de.mp3", "utha_le_re_baba.mp3"],
      backchodi: []
    },
    slide: {
      sanskari: ["baburao_style.mp3"],
      backchodi: ["nikal_laude.mp3"]
    },
    coin_magnet: {
      sanskari: ["paisa_hi_paisa.mp3"],
      backchodi: []
    },
    coin_milestone: {
      sanskari: ["itni_dhanrashi.mp3"],
      backchodi: []
    },
    speed_boost: {
      sanskari: ["system_faad.mp3"],
      backchodi: []
    },
    gameover_obstacle: {
      sanskari: ["khatam_tata.mp3", "patt_se_headshot.mp3", "khel_khatam.mp3"],
      backchodi: ["cid_kyu_re_mc.mp3", "chud_gaye_guru.mp3", "laude_lag_gaye.mp3"]
    },
    gameover_caught: {
      sanskari: ["tumse_na_ho_payega.mp3", "gaddari_korbe.mp3", "kaisa_laga_mazak.mp3"],
      backchodi: ["cid_kyu_re_mc.mp3", "pakdo_mc.mp3"]
    },
    station_dadar: {
      sanskari: ["bahut_jagah_hai.mp3"],
      backchodi: []
    },
    new_high_score: {
      sanskari: ["jalwa_hai.mp3", "aag_laga_di.mp3", "mauj_kardi.mp3"],
      backchodi: []
    }
  };

  const HIGH_PRIORITY = {
    game_start: true,
    gameover_obstacle: true,
    gameover_caught: true,
    new_high_score: true
  };

  const COOLDOWN_MS = {
    tc_chase: 3000,
    near_miss: 3000,
    ramp_jump: 3000,
    slide: 3000,
    coin_milestone: 3000
  };

  const hasWindow = typeof window !== "undefined";
  const hasDoc = typeof document !== "undefined";

  function normalizeMode(raw) {
    return raw === "backchodi" ? "backchodi" : DEFAULT_MODE;
  }

  function readStoredMode() {
    try {
      if (root && root.localStorage) {
        return normalizeMode(root.localStorage.getItem(STORAGE_KEY));
      }
    } catch (e) { /* private mode */ }
    return DEFAULT_MODE;
  }

  function writeStoredMode(m) {
    try {
      if (root && root.localStorage) {
        root.localStorage.setItem(STORAGE_KEY, m);
      }
    } catch (e) { /* private mode */ }
  }

  function getArcadeAudio() {
    return root && root.ArcadeAudio ? root.ArcadeAudio : null;
  }

  function isMuted() {
    const au = getArcadeAudio();
    return !!(au && typeof au.isMuted === "function" && au.isMuted());
  }

  function setMusicDuck(factor, fadeSec) {
    const au = getArcadeAudio();
    if (au && typeof au.setMusicDuck === "function") {
      au.setMusicDuck(factor, fadeSec);
    }
  }

  let mode = readStoredMode();
  let active = null; // { action, pool, file, src, audio, token, onEnded, onError }
  let playToken = 0;
  let lastPlayedByAction = Object.create(null);
  let lastTriggerAt = Object.create(null);
  let audioCache = Object.create(null);
  let failedSrcs = Object.create(null);

  function buildSrc(pool, file) {
    return BASE_PATHS[pool] + file;
  }

  function getAvailableFiles(pool, list, attempted) {
    if (!Array.isArray(list) || !list.length) return [];
    const out = [];
    for (let i = 0; i < list.length; i++) {
      const file = list[i];
      const src = buildSrc(pool, file);
      if (failedSrcs[src]) continue;
      if (attempted && attempted[src]) continue;
      out.push(file);
    }
    return out;
  }

  function pickPoolOrder(entry, attempted) {
    const availS = getAvailableFiles("sanskari", entry.sanskari, attempted);
    if (mode === "sanskari") {
      return availS.length ? [{ pool: "sanskari", files: availS }] : [];
    }
    // Backchodi mode: draw from both pools, 70% priority to backchodi when available.
    const availB = getAvailableFiles("backchodi", entry.backchodi, attempted);
    if (availB.length && availS.length) {
      if (Math.random() < BACKCHODI_PRIORITY) {
        return [
          { pool: "backchodi", files: availB },
          { pool: "sanskari", files: availS }
        ];
      }
      return [
        { pool: "sanskari", files: availS },
        { pool: "backchodi", files: availB }
      ];
    }
    if (availB.length) return [{ pool: "backchodi", files: availB }];
    if (availS.length) return [{ pool: "sanskari", files: availS }];
    return [];
  }

  function pickFile(action, pool, files) {
    if (!files.length) return null;
    const lastSrc = lastPlayedByAction[action];
    let candidates = files;
    if (files.length > 1 && lastSrc) {
      const filtered = files.filter(function (f) { return buildSrc(pool, f) !== lastSrc; });
      if (filtered.length) candidates = filtered;
    }
    return candidates[Math.floor(Math.random() * candidates.length)];
  }

  function pickCandidate(action, entry, attempted) {
    const pools = pickPoolOrder(entry, attempted);
    for (let i = 0; i < pools.length; i++) {
      const p = pools[i];
      const file = pickFile(action, p.pool, p.files);
      if (file) {
        return { pool: p.pool, file: file, src: buildSrc(p.pool, file) };
      }
    }
    return null;
  }

  function clearBackchodiCache() {
    const prefix = BASE_PATHS.backchodi;
    for (const src in audioCache) {
      if (src.indexOf(prefix) === 0) {
        try {
          audioCache[src].pause();
          audioCache[src].removeAttribute && audioCache[src].removeAttribute("src");
        } catch (e) { /* ignore */ }
        delete audioCache[src];
      }
    }
  }

  function getOrCreateAudio(src) {
    // Hard safety guard: never create or request any backchodi file in sanskari mode.
    if (mode === "sanskari" && src.indexOf(BASE_PATHS.backchodi) === 0) {
      return null;
    }
    if (audioCache[src]) return audioCache[src];
    const Ctor = (root && root.Audio) || (typeof Audio !== "undefined" ? Audio : null);
    if (!Ctor) return null;
    try {
      const el = new Ctor(src);
      el.preload = "auto";
      audioCache[src] = el;
      return el;
    } catch (e) {
      return null;
    }
  }

  function detachListeners(rec) {
    if (!rec || !rec.audio) return;
    if (rec.onEnded && typeof rec.audio.removeEventListener === "function") {
      rec.audio.removeEventListener("ended", rec.onEnded);
    }
    if (rec.onError && typeof rec.audio.removeEventListener === "function") {
      rec.audio.removeEventListener("error", rec.onError);
    }
  }

  function stop() {
    playToken++;
    if (!active) {
      setMusicDuck(1, DUCK_UP_SEC);
      return;
    }
    const prev = active;
    active = null;
    detachListeners(prev);
    try {
      prev.audio.pause();
      try { prev.audio.currentTime = 0; } catch (e) { /* ignore */ }
    } catch (e) { /* ignore */ }
    setMusicDuck(1, DUCK_UP_SEC);
  }

  function isPlaying() {
    return !!active;
  }

  function getCurrentClip() {
    if (!active) return null;
    return {
      action: active.action,
      pool: active.pool,
      file: active.file,
      src: active.src
    };
  }

  function attemptPlay(action, entry, opts, attempted, prevTriggerAt) {
    const pick = pickCandidate(action, entry, attempted);
    if (!pick) {
      // No playable clip left; roll back cooldown so future tries aren't blocked.
      if (COOLDOWN_MS[action]) {
        if (prevTriggerAt == null) delete lastTriggerAt[action];
        else lastTriggerAt[action] = prevTriggerAt;
      }
      return false;
    }

    attempted[pick.src] = true;
    const el = getOrCreateAudio(pick.src);
    if (!el) {
      failedSrcs[pick.src] = true;
      return attemptPlay(action, entry, opts, attempted, prevTriggerAt);
    }

    const token = ++playToken;
    const vol = opts && opts.volume != null ? opts.volume : DEFAULT_VOLUME;

    try {
      el.pause();
      try { el.currentTime = 0; } catch (e) { /* not ready yet */ }
      el.volume = Math.max(0, Math.min(1, vol));
      el.playbackRate = (opts && opts.rate) || 1;
    } catch (e) { /* ignore */ }

    const rec = {
      action: action,
      pool: pick.pool,
      file: pick.file,
      src: pick.src,
      audio: el,
      token: token,
      onEnded: null,
      onError: null
    };

    const handleFinish = function () {
      if (token !== playToken) return;
      detachListeners(rec);
      active = null;
      setMusicDuck(1, DUCK_UP_SEC);
    };

    const handleLoadFail = function () {
      if (token !== playToken) return;
      detachListeners(rec);
      active = null;
      failedSrcs[pick.src] = true;
      delete audioCache[pick.src];
      setMusicDuck(1, DUCK_UP_SEC);
      // Try another available clip for this action (strictly within allowed pool).
      if (!isMuted()) {
        attemptPlay(action, entry, opts, attempted, prevTriggerAt);
      }
    };

    rec.onEnded = handleFinish;
    rec.onError = handleLoadFail;
    if (typeof el.addEventListener === "function") {
      el.addEventListener("ended", handleFinish);
      el.addEventListener("error", handleLoadFail);
    }

    active = rec;
    lastPlayedByAction[action] = pick.src;
    if (COOLDOWN_MS[action]) lastTriggerAt[action] = Date.now();
    setMusicDuck(DUCK_FACTOR, DUCK_DOWN_SEC);

    try {
      const p = el.play();
      if (p && typeof p.catch === "function") {
        p.catch(function (err) {
          if (token !== playToken) return;
          const name = err && err.name ? String(err.name) : "";
          if (name === "AbortError") {
            // Interrupted by pause/stop/new clip.
            return;
          }
          if (name === "NotAllowedError") {
            // Autoplay blocked before user gesture — do not mark file missing.
            detachListeners(rec);
            active = null;
            if (COOLDOWN_MS[action]) {
              if (prevTriggerAt == null) delete lastTriggerAt[action];
              else lastTriggerAt[action] = prevTriggerAt;
            }
            setMusicDuck(1, DUCK_UP_SEC);
            if (opts && typeof opts.onBlocked === "function") opts.onBlocked(err);
            return;
          }
          handleLoadFail();
        });
      }
      return true;
    } catch (e) {
      handleLoadFail();
      return false;
    }
  }

  function play(action, opts) {
    if (isMuted()) return false;
    const entry = TRIGGER_MAP[action];
    if (!entry) return false;

    const now = Date.now();
    const cooldown = COOLDOWN_MS[action] || 0;
    const prevTriggerAt = lastTriggerAt[action];
    if (cooldown > 0 && prevTriggerAt != null && now - prevTriggerAt < cooldown) {
      return false;
    }

    const isHigh = !!HIGH_PRIORITY[action];
    if (active) {
      if (!isHigh) return false;
      stop();
    }

    // Ensure there is at least one potentially playable file before proceeding.
    const pools = pickPoolOrder(entry, null);
    if (!pools.length) return false;

    return attemptPlay(action, entry, opts || null, Object.create(null), prevTriggerAt);
  }

  function syncToggleButtons() {
    if (!hasDoc) return;
    const btns = document.querySelectorAll("[data-meme-mode]");
    for (let i = 0; i < btns.length; i++) {
      const btn = btns[i];
      const targetMode = btn.getAttribute("data-meme-mode");
      const isActive = targetMode === mode;
      btn.classList.toggle("active", isActive);
      btn.setAttribute("aria-pressed", isActive ? "true" : "false");
    }
  }

  function setMode(nextMode, opts) {
    const normalized = normalizeMode(nextMode);
    mode = normalized;
    stop();
    if (mode === "sanskari") {
      clearBackchodiCache();
    }
    writeStoredMode(mode);
    syncToggleButtons();
    if (hasDoc && typeof CustomEvent === "function") {
      document.dispatchEvent(new CustomEvent("meme-audio-mode-change", { detail: { mode: mode, source: opts && opts.source || "" } }));
    }
    return mode;
  }

  function toggleMode() {
    return setMode(mode === "sanskari" ? "backchodi" : "sanskari");
  }

  function getMode() {
    return mode;
  }

  function resetCooldowns() {
    lastTriggerAt = Object.create(null);
  }

  function renderToggleHtml(extraClass) {
    const sActive = mode === "sanskari";
    const bActive = mode === "backchodi";
    const cls = "meme-mode-toggle" + (extraClass ? " " + extraClass : "");
    return '<div class="' + cls + '" role="group" aria-label="Meme audio mode">' +
      '<button type="button" class="meme-mode-btn' + (sActive ? " active" : "") + '" data-meme-mode="sanskari" aria-pressed="' + (sActive ? "true" : "false") + '">' +
        '<span class="meme-mode-ico" aria-hidden="true">' +
          '<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round">' +
            '<path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/>' +
            '<path d="m9 12 2 2 4-4"/>' +
          '</svg>' +
        '</span>' +
        '<span class="meme-mode-label">Sanskari</span>' +
        '<span class="meme-mode-tag">PG</span>' +
      '</button>' +
      '<button type="button" class="meme-mode-btn' + (bActive ? " active" : "") + '" data-meme-mode="backchodi" aria-pressed="' + (bActive ? "true" : "false") + '">' +
        '<span class="meme-mode-label">Backchodi</span>' +
        '<span class="meme-mode-tag">18+</span>' +
      '</button>' +
    '</div>';
  }

  // Wire global listeners once in browser environments.
  if (hasDoc) {
    document.addEventListener("audio-mute-change", function (ev) {
      if ((ev && ev.detail && ev.detail.muted) || isMuted()) {
        stop();
      }
    });

    document.addEventListener("click", function (ev) {
      const btn = ev.target && ev.target.closest ? ev.target.closest("[data-meme-mode]") : null;
      if (!btn) return;
      ev.stopPropagation();
      const targetMode = btn.getAttribute("data-meme-mode");
      const au = getArcadeAudio();
      if (au && typeof au.unlock === "function") au.unlock();
      setMode(targetMode, { source: "toggle" });
      if (au && typeof au.sfx === "function") au.sfx("click");
    });

    if (document.readyState === "loading") {
      document.addEventListener("DOMContentLoaded", syncToggleButtons);
    } else {
      syncToggleButtons();
    }
  }

  // Sync across tabs if localStorage changes.
  if (hasWindow && typeof window.addEventListener === "function") {
    window.addEventListener("storage", function (ev) {
      if (ev && ev.key === STORAGE_KEY) {
        const next = normalizeMode(ev.newValue);
        if (next !== mode) {
          mode = next;
          stop();
          if (mode === "sanskari") clearBackchodiCache();
          syncToggleButtons();
        }
      }
    });
  }

  return {
    STORAGE_KEY: STORAGE_KEY,
    DEFAULT_MODE: DEFAULT_MODE,
    BACKCHODI_PRIORITY: BACKCHODI_PRIORITY,
    TRIGGER_MAP: TRIGGER_MAP,
    HIGH_PRIORITY: HIGH_PRIORITY,
    COOLDOWN_MS: COOLDOWN_MS,
    getMode: getMode,
    setMode: setMode,
    toggleMode: toggleMode,
    play: play,
    stop: stop,
    isPlaying: isPlaying,
    getCurrentClip: getCurrentClip,
    resetCooldowns: resetCooldowns,
    syncToggleButtons: syncToggleButtons,
    renderToggleHtml: renderToggleHtml
  };
});
