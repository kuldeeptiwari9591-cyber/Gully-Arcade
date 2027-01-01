/* Gully Arcade — original synthesized audio engine (Web Audio API),
   plus user-supplied local meme clips used by Mumbai Local. */
(function () {
  "use strict";

  const Audio = {};
  let ctx = null;
  let master = null;
  let sfxBus = null;
  let musicBus = null;
  let noiseBuffer = null;
  let enabled = true;
  let muted = false;

  const BASE_MUSIC_GAIN = 0.32;
  let musicDuck = 1;
  const music = { name: null, timer: null, step: 0, next: 0 };
  const engine = { on: false, osc: null, sub: null, gain: null, filter: null, noise: null, noiseGain: null };
  let rain = { on: false, src: null, gain: null };

  /* Bundled clips (supplied by the player for Mumbai Local). */
  const CLIP_DEFS = {
    pakad: { src: "assets/audio/pakad-mc.mp3", volume: 0.7 },
    caught: { src: "assets/audio/kyu-re-madharchod.mp3", volume: 0.95 },
    slap: { src: "assets/audio/cid-slap.mp3", volume: 0.6 }
  };
  const clips = {};
  const activeClips = {};

  function getClip(name) {
    if (clips[name]) return clips[name];
    const def = CLIP_DEFS[name];
    if (!def) return null;
    const Ctor = window.Audio || (typeof Audio !== "undefined" ? Audio : null);
    if (!Ctor) return null;
    try {
      const a = new Ctor(def.src);
      a.preload = "auto";
      a.volume = def.volume;
      if (typeof a.load === "function") a.load();
      clips[name] = a;
      return a;
    } catch (e) { return null; }
  }

  function preloadClips() {
    for (const k in CLIP_DEFS) getClip(k);
  }

  function stopAllClips() {
    for (const k in clips) {
      try { clips[k].pause(); clips[k].currentTime = 0; } catch (e) { /* ignore */ }
      activeClips[k] = false;
    }
  }

  try {
    enabled = localStorage.getItem("ga-muted") !== "1";
  } catch (e) { /* private mode */ }
  muted = !enabled;

  function ensure() {
    if (ctx) {
      if (ctx.state === "suspended") ctx.resume().catch(function () {});
      return ctx;
    }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    ctx = new AC();
    master = ctx.createGain();
    master.gain.value = muted ? 0 : 0.85;
    master.connect(ctx.destination);
    sfxBus = ctx.createGain();
    sfxBus.gain.value = 0.8;
    sfxBus.connect(master);
    musicBus = ctx.createGain();
    musicBus.gain.value = BASE_MUSIC_GAIN * musicDuck;
    musicBus.connect(master);

    // 2 seconds of white noise, reused by every noisy effect.
    const len = Math.floor(ctx.sampleRate * 2);
    noiseBuffer = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = noiseBuffer.getChannelData(0);
    let last = 0;
    for (let i = 0; i < len; i++) {
      const white = Math.random() * 2 - 1;
      last = (last + 0.02 * white) / 1.02;
      data[i] = white * 0.7 + last * 2.2;
    }
    return ctx;
  }

  function midi(n) { return 440 * Math.pow(2, (n - 69) / 12); }

  function setParam(param, value, t, glide) {
    if (glide) param.setTargetAtTime(value, t, glide);
    else param.setValueAtTime(value, t);
  }

  /* A single enveloped oscillator. */
  function tone(o) {
    if (!ctx) return;
    const t = (o.t || ctx.currentTime) + (o.delay || 0);
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    const bus = o.bus || sfxBus;
    osc.type = o.type || "sine";
    osc.frequency.setValueAtTime(Math.max(1, o.freq), t);
    if (o.to) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(1, o.to), t + (o.dur || 0.2));
    }
    const vol = Math.max(0.0001, o.vol == null ? 0.2 : o.vol);
    const atk = Math.max(0.002, o.attack == null ? 0.008 : o.attack);
    const dur = Math.max(0.03, o.dur || 0.2);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(vol, t + atk);
    if (o.hold) g.gain.setValueAtTime(vol, t + atk + o.hold);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    let tail = g;
    if (o.pan && ctx.createStereoPanner) {
      const p = ctx.createStereoPanner();
      p.pan.value = o.pan;
      g.connect(p);
      tail = p;
    }
    osc.connect(g);
    tail.connect(bus);
    osc.start(t);
    osc.stop(t + dur + 0.06);
    return osc;
  }

  /* A filtered noise burst with optional frequency sweep. */
  function noise(o) {
    if (!ctx || !noiseBuffer) return;
    const t = (o.t || ctx.currentTime) + (o.delay || 0);
    const src = ctx.createBufferSource();
    src.buffer = noiseBuffer;
    src.loop = true;
    const filter = ctx.createBiquadFilter();
    filter.type = o.type || "bandpass";
    filter.frequency.setValueAtTime(o.freq || 1200, t);
    if (o.to) filter.frequency.exponentialRampToValueAtTime(Math.max(30, o.to), t + (o.dur || 0.2));
    filter.Q.value = o.q == null ? 0.8 : o.q;
    const g = ctx.createGain();
    const vol = Math.max(0.0001, o.vol == null ? 0.2 : o.vol);
    const atk = Math.max(0.002, o.attack == null ? 0.004 : o.attack);
    const dur = Math.max(0.03, o.dur || 0.2);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(vol, t + atk);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    src.connect(filter);
    filter.connect(g);
    g.connect(o.bus || sfxBus);
    src.start(t, Math.random() * 1.2);
    src.stop(t + dur + 0.05);
  }

  /* Short pitched blips for UI and melodies. */
  function blip(freq, dur, type, vol, delay, bus) {
    tone({ freq: freq, dur: dur || 0.12, type: type || "square", vol: vol == null ? 0.12 : vol, delay: delay || 0, bus: bus || sfxBus });
  }

  /* ---------------- Sound effects ---------------- */
  Audio.sfx = function (name, opts) {
    if (!ensure() || muted) return;
    const t = ctx.currentTime + 0.004;
    const o = opts || {};
    switch (name) {
      case "click":
        blip(620, 0.05, "triangle", 0.1); blip(880, 0.05, "triangle", 0.07, 0.04);
        break;
      case "back":
        blip(520, 0.06, "triangle", 0.09); blip(380, 0.08, "triangle", 0.08, 0.05);
        break;
      case "hover":
        blip(720, 0.035, "sine", 0.045);
        break;
      case "count":
        tone({ freq: 520, dur: 0.16, type: "square", vol: 0.1, attack: 0.004 });
        break;
      case "go":
        tone({ freq: 780, dur: 0.34, type: "sawtooth", vol: 0.11, attack: 0.004 });
        tone({ freq: 1040, dur: 0.38, type: "square", vol: 0.08, attack: 0.004, delay: 0.03 });
        break;
      case "horn":
        // Desi scooter / auto horn: two short nasal notes.
        for (let i = 0; i < 2; i++) {
          const d = i * 0.19;
          tone({ freq: 470, to: 500, dur: 0.14, type: "sawtooth", vol: 0.09, delay: d, attack: 0.01 });
          tone({ freq: 590, to: 620, dur: 0.14, type: "square", vol: 0.06, delay: d, attack: 0.01 });
        }
        break;
      case "punch":
        noise({ freq: 380, to: 90, dur: 0.14, vol: 0.42, type: "lowpass", q: 1.1 });
        tone({ freq: 150, to: 48, dur: 0.18, type: "sine", vol: 0.38 });
        tone({ freq: 900, to: 300, dur: 0.05, type: "triangle", vol: 0.1 });
        break;
      case "hit":
        noise({ freq: 2200, to: 300, dur: 0.22, vol: 0.3, type: "bandpass", q: 0.7 });
        tone({ freq: 210, to: 70, dur: 0.22, type: "square", vol: 0.16 });
        break;
      case "crash":
        noise({ freq: 900, to: 90, dur: 0.5, vol: 0.46, type: "lowpass", q: 0.9 });
        tone({ freq: 180, to: 45, dur: 0.42, type: "sawtooth", vol: 0.24 });
        tone({ freq: 1300, to: 500, dur: 0.1, type: "square", vol: 0.12 });
        break;
      case "pickup":
        [76, 80, 83, 88].forEach(function (n, i) {
          tone({ freq: midi(n), dur: 0.16, type: "triangle", vol: 0.14, delay: i * 0.065 });
        });
        break;
      case "deliver":
        [72, 76, 79, 84, 88, 91].forEach(function (n, i) {
          tone({ freq: midi(n), dur: 0.22, type: "triangle", vol: 0.14, delay: i * 0.075 });
        });
        break;
      case "power":
        tone({ freq: 300, to: 1400, dur: 0.28, type: "sawtooth", vol: 0.11 });
        tone({ freq: 600, to: 2400, dur: 0.3, type: "triangle", vol: 0.08, delay: 0.04 });
        noise({ freq: 1600, to: 5000, dur: 0.26, vol: 0.12, type: "bandpass", q: 1.6 });
        break;
      case "boost":
        noise({ freq: 350, to: 2800, dur: 0.65, vol: 0.34, type: "bandpass", q: 1.2 });
        tone({ freq: 90, to: 260, dur: 0.55, type: "sawtooth", vol: 0.14 });
        tone({ freq: 360, to: 900, dur: 0.45, type: "triangle", vol: 0.09 });
        break;
      case "shield":
        [60, 67, 72, 76].forEach(function (n, i) {
          tone({ freq: midi(n), dur: 0.5, type: "sine", vol: 0.12, delay: i * 0.04 });
        });
        noise({ freq: 3000, dur: 0.32, vol: 0.07, type: "highpass", q: 0.5 });
        break;
      case "drop":
        tone({ freq: 700, to: 180, dur: 0.34, type: "triangle", vol: 0.16 });
        noise({ freq: 500, to: 130, dur: 0.2, vol: 0.16, type: "lowpass" });
        break;
      case "stun":
        tone({ freq: 850, to: 350, dur: 0.24, type: "square", vol: 0.09 });
        tone({ freq: 1100, to: 480, dur: 0.28, type: "sine", vol: 0.08, delay: 0.03 });
        break;
      case "explode":
        noise({ freq: 1600, to: 80, dur: 0.55, vol: 0.5, type: "lowpass", q: 0.9 });
        tone({ freq: 140, to: 38, dur: 0.5, type: "sine", vol: 0.4 });
        break;
      case "win":
        [60, 64, 67, 72, 67, 72, 76, 79, 84].forEach(function (n, i) {
          tone({ freq: midi(n), dur: 0.36, type: "sawtooth", vol: 0.1, delay: i * 0.115 });
          tone({ freq: midi(n + 12), dur: 0.3, type: "triangle", vol: 0.07, delay: i * 0.115 });
        });
        noise({ freq: 1800, to: 7000, dur: 0.7, vol: 0.07, type: "bandpass", delay: 0.8 });
        break;
      case "lose":
        [55, 54, 53, 48].forEach(function (n, i) {
          tone({ freq: midi(n), dur: 0.45, type: "sawtooth", vol: 0.11, delay: i * 0.24 });
          tone({ freq: midi(n - 12), dur: 0.48, type: "triangle", vol: 0.11, delay: i * 0.24 });
        });
        break;
      case "coin":
        tone({ freq: midi(88), dur: 0.09, type: "triangle", vol: 0.12 });
        tone({ freq: midi(93), dur: 0.16, type: "triangle", vol: 0.11, delay: 0.06 });
        break;
      case "jump":
        noise({ freq: 500, to: 1500, dur: 0.18, vol: 0.11, type: "bandpass", q: 1.4 });
        tone({ freq: 220, to: 520, dur: 0.16, type: "triangle", vol: 0.09 });
        break;
      case "land":
        noise({ freq: 240, to: 80, dur: 0.14, vol: 0.22, type: "lowpass" });
        tone({ freq: 110, to: 55, dur: 0.14, type: "sine", vol: 0.2 });
        break;
      case "slide":
        noise({ freq: 1400, to: 320, dur: 0.34, vol: 0.15, type: "bandpass", q: 1.1 });
        break;
      case "whistle":
        // Ticket checker's whistle: a sharp trill.
        tone({ freq: 2150, to: 2500, dur: 0.14, type: "sine", vol: 0.11 });
        tone({ freq: 2250, to: 2600, dur: 0.14, type: "sine", vol: 0.1, delay: 0.14 });
        tone({ freq: 2180, to: 2450, dur: 0.3, type: "sine", vol: 0.1, delay: 0.28 });
        break;
      case "station":
        // A little railway platform chime.
        [64, 67, 71, 76].forEach(function (n, i) {
          tone({ freq: midi(n), dur: 0.7, type: "sine", vol: 0.11, delay: i * 0.11 });
        });
        break;
      case "ticket":
        noise({ freq: 2600, dur: 0.08, vol: 0.12, type: "highpass" });
        tone({ freq: 420, to: 260, dur: 0.12, type: "square", vol: 0.08 });
        break;
      case "hornLong":
        tone({ freq: 170, to: 176, dur: 0.9, type: "sawtooth", vol: 0.13, attack: 0.06 });
        tone({ freq: 214, to: 220, dur: 0.9, type: "sawtooth", vol: 0.1, attack: 0.06 });
        break;
      case "hornLocal":
        // Short dual-tone local train horn.
        tone({ freq: 132, to: 138, dur: 0.62, type: "sawtooth", vol: 0.11, attack: 0.045 });
        tone({ freq: 166, to: 172, dur: 0.62, type: "sawtooth", vol: 0.085, attack: 0.045, delay: 0.02 });
        tone({ freq: 198, to: 203, dur: 0.55, type: "square", vol: 0.045, attack: 0.05, delay: 0.03 });
        break;
      case "step":
        // Soft chappal on the metal roof, repeated by the runner loop.
        noise({ freq: 240, to: 110, dur: 0.055, vol: 0.055 + (o.vol || 0), type: "lowpass", q: 0.8 });
        tone({ freq: 118, to: 68, dur: 0.05, type: "sine", vol: 0.045 });
        break;
      case "announce":
        // Station PA ding-dong before the spoken announcement.
        [72, 67].forEach(function (n, i) {
          tone({ freq: midi(n), dur: 0.42, type: "sine", vol: 0.1, delay: i * 0.22 });
          tone({ freq: midi(n + 12), dur: 0.26, type: "triangle", vol: 0.035, delay: i * 0.22 });
        });
        noise({ freq: 1900, dur: 0.12, vol: 0.035, type: "highpass", q: 0.5, delay: 0.08 });
        break;
      case "umbrella":
        // Whipping open + soft air puff.
        noise({ freq: 320, to: 1800, dur: 0.32, vol: 0.16, type: "bandpass", q: 1.1 });
        tone({ freq: 240, to: 490, dur: 0.22, type: "triangle", vol: 0.08 });
        noise({ freq: 2100, to: 700, dur: 0.24, vol: 0.08, type: "highpass", q: 0.6, delay: 0.12 });
        break;
      case "caught":
        noise({ freq: 2000, to: 180, dur: 0.55, vol: 0.36, type: "lowpass" });
        tone({ freq: 165, to: 50, dur: 0.6, type: "sawtooth", vol: 0.2 });
        break;
      case "thunder":
        noise({ freq: 480, to: 160, dur: 0.55, vol: 0.22, type: "lowpass", q: 0.6, attack: 0.02 });
        noise({ freq: 210, to: 55, dur: 2.2, vol: 0.5, type: "lowpass", q: 0.5, attack: 0.09, delay: 0.04 });
        noise({ freq: 95, to: 36, dur: 2.7, vol: 0.55, type: "lowpass", q: 0.4, attack: 0.16, delay: 0.12 });
        tone({ freq: 58, to: 28, dur: 2.1, type: "sine", vol: 0.24, attack: 0.14, delay: 0.08 });
        break;
      default:
        blip(500, 0.06, "triangle", 0.08);
    }
  };

  /* ---------------- Continuous engine & rain beds ---------------- */
  Audio.setEngine = function (on, speed, boost) {
    if (!on) {
      engine.on = false;
      if (ctx && engine.gain) {
        const off = ctx.currentTime;
        engine.gain.gain.setTargetAtTime(0.0001, off, 0.06);
        if (engine.noiseGain) engine.noiseGain.gain.setTargetAtTime(0.0001, off, 0.06);
      }
      return;
    }
    if (!ensure()) return;
    if (!engine.osc) {
      engine.osc = ctx.createOscillator();
      engine.osc.type = "sawtooth";
      engine.sub = ctx.createOscillator();
      engine.sub.type = "square";
      engine.filter = ctx.createBiquadFilter();
      engine.filter.type = "lowpass";
      engine.filter.frequency.value = 520;
      engine.gain = ctx.createGain();
      engine.gain.gain.value = 0.0001;
      engine.osc.connect(engine.filter);
      engine.sub.connect(engine.filter);
      engine.filter.connect(engine.gain);
      engine.gain.connect(sfxBus);
      engine.osc.start();
      engine.sub.start();
      // tyre / road hiss
      engine.noise = ctx.createBufferSource();
      engine.noise.buffer = noiseBuffer;
      engine.noise.loop = true;
      const nf = ctx.createBiquadFilter();
      nf.type = "bandpass";
      nf.frequency.value = 800;
      nf.Q.value = 0.7;
      engine.noiseGain = ctx.createGain();
      engine.noiseGain.gain.value = 0.0001;
      engine.noise.connect(nf);
      nf.connect(engine.noiseGain);
      engine.noiseGain.connect(sfxBus);
      engine.noise.start();
      engine.on = true;
    }
    const t = ctx.currentTime;
    const sp = Math.max(0, Math.min(1, speed || 0));
    const b = boost ? 1 : 0;
    engine.osc.frequency.setTargetAtTime(46 + sp * 85 + b * 20, t, 0.08);
    engine.sub.frequency.setTargetAtTime(23 + sp * 42 + b * 10, t, 0.08);
    engine.filter.frequency.setTargetAtTime(320 + sp * 1100 + b * 700, t, 0.1);
    engine.gain.gain.setTargetAtTime(0.022 + sp * 0.04 + b * 0.016, t, 0.12);
    engine.noiseGain.gain.setTargetAtTime(0.008 + sp * 0.028 + b * 0.02, t, 0.12);
  };

  Audio.setRain = function (on) {
    if (!ctx) return;
    if (on && !rain.src) {
      rain.src = ctx.createBufferSource();
      rain.src.buffer = noiseBuffer;
      rain.src.loop = true;
      const hp = ctx.createBiquadFilter();
      hp.type = "highpass";
      hp.frequency.value = 1800;
      rain.gain = ctx.createGain();
      rain.gain.gain.value = 0.0001;
      rain.src.connect(hp);
      hp.connect(rain.gain);
      rain.gain.connect(sfxBus);
      rain.src.start();
    }
    if (rain.gain) {
      rain.gain.gain.setTargetAtTime(on ? 0.055 : 0.0001, ctx.currentTime, 0.7);
    }
    rain.on = !!on;
  };

  /* ---------------- Music loops ---------------- */
  const D_STEP = 0.108; // 16th note at ~139 BPM

  function scheduleDeliveryStep(step, t) {
    const s = step % 32;
    // Dhol-style low drum
    const lowHits = { 0: 1, 3: 0.8, 6: 0.9, 8: 0.9, 11: 0.75, 14: 0.8, 16: 1, 19: 0.8, 22: 0.9, 24: 0.9, 27: 0.75, 30: 0.8 };
    if (lowHits[s] != null) {
      tone({ bus: musicBus, t: t, freq: 118, to: 48, dur: 0.2, type: "sine", vol: 0.6 * lowHits[s], attack: 0.005 });
      noise({ bus: musicBus, t: t, freq: 170, to: 70, dur: 0.09, vol: 0.14 * lowHits[s], type: "lowpass", q: 1 });
    }
    // Tabla / dholak high tap
    const highHits = { 2: 0.8, 5: 0.7, 7: 0.45, 10: 0.85, 13: 0.7, 15: 0.45, 18: 0.8, 21: 0.7, 23: 0.45, 26: 0.85, 29: 0.7, 31: 0.45 };
    if (highHits[s] != null) {
      tone({ bus: musicBus, t: t, freq: 360, to: 270, dur: 0.06, type: "triangle", vol: 0.22 * highHits[s], attack: 0.003 });
      noise({ bus: musicBus, t: t, freq: 3000, to: 1800, dur: 0.04, vol: 0.055 * highHits[s], type: "bandpass", q: 2 });
    }
    // Bass line
    const bass = [38, null, null, null, 38, null, 41, null, 38, null, null, null, 43, null, 41, null,
                  38, null, null, null, 38, null, 41, null, 45, null, null, null, 43, null, 41, null];
    if (bass[s] != null) {
      tone({ bus: musicBus, t: t, freq: midi(bass[s]), dur: 0.24, type: "triangle", vol: 0.34, attack: 0.01 });
      tone({ bus: musicBus, t: t, freq: midi(bass[s]) * 2, dur: 0.12, type: "square", vol: 0.06, attack: 0.008 });
    }
    // Harmonium-like drone at the top of each bar
    if (s === 0 || s === 16) {
      [50, 57, 62].forEach(function (n, i) {
        tone({ bus: musicBus, t: t, freq: midi(n), dur: 1.62, type: "triangle", vol: 0.065, attack: 0.06, delay: i * 0.008 });
      });
    }
    // Lead riff (Bhairavi-flavoured)
    const lead = {
      0: 62, 2: 65, 4: 69, 6: 67, 8: 65, 10: 63, 12: 62, 14: 57,
      16: 62, 18: 65, 20: 67, 22: 69, 24: 72, 26: 69, 28: 67, 30: 65
    };
    if (lead[s] != null) {
      const n = lead[s];
      tone({ bus: musicBus, t: t, freq: midi(n), dur: 0.18, type: "sawtooth", vol: 0.1, attack: 0.007, pan: -0.2 });
      tone({ bus: musicBus, t: t, freq: midi(n + 12), dur: 0.14, type: "triangle", vol: 0.045, attack: 0.007, pan: 0.2 });
      // quick grace-note, like a harmonium turn
      if (s % 4 === 0) tone({ bus: musicBus, t: t, freq: midi(n - 1), dur: 0.055, type: "sawtooth", vol: 0.055, attack: 0.004, pan: -0.2 });
    }
  }

  const L_STEP = 0.112; // 16th at ~134 BPM

  function scheduleLocalStep(step, t) {
    const s = step % 32;
    // "da-dum ... da-dum" bogie clatter: every 8 steps, hits on 0,1,2,3.
    if (s % 8 === 0) {
      tone({ bus: musicBus, t: t, freq: 86, to: 44, dur: 0.16, type: "sine", vol: 0.62, attack: 0.004 });
      noise({ bus: musicBus, t: t, freq: 150, to: 70, dur: 0.07, vol: 0.14, type: "lowpass" });
    }
    if (s % 8 === 1) {
      tone({ bus: musicBus, t: t, freq: 210, to: 130, dur: 0.07, type: "triangle", vol: 0.18, attack: 0.003 });
      noise({ bus: musicBus, t: t, freq: 1900, to: 900, dur: 0.05, vol: 0.09, type: "bandpass", q: 1.6 });
    }
    if (s % 8 === 2) {
      tone({ bus: musicBus, t: t, freq: 78, to: 42, dur: 0.14, type: "sine", vol: 0.46, attack: 0.004 });
      noise({ bus: musicBus, t: t, freq: 130, to: 65, dur: 0.06, vol: 0.1, type: "lowpass" });
    }
    if (s % 8 === 3) {
      noise({ bus: musicBus, t: t, freq: 2400, to: 1100, dur: 0.055, vol: 0.075, type: "bandpass", q: 1.7 });
    }
    // Warm pad chords, changing every half bar.
    const chords = [[57, 60, 64], [53, 57, 60], [48, 52, 55], [55, 59, 62]]; // Am F C G
    if (s === 0 || s === 16) {
      const c = chords[(Math.floor(step / 16)) % chords.length];
      c.forEach(function (n) {
        tone({ bus: musicBus, t: t, freq: midi(n), dur: 1.86, type: "triangle", vol: 0.055, attack: 0.14, hold: 0.5 });
        tone({ bus: musicBus, t: t, freq: midi(n) * 0.5, dur: 1.86, type: "sine", vol: 0.06, attack: 0.16, hold: 0.5 });
      });
    }
    // Gentle travel melody on top: A-minor pentatonic, sparse.
    const mel = {
      2: 76, 5: 74, 8: 72, 11: 69, 14: 72, 16: 74, 19: 76, 22: 79, 25: 76, 28: 74, 30: 72
    };
    if (mel[s] != null) {
      tone({ bus: musicBus, t: t, freq: midi(mel[s]), dur: 0.34, type: "sine", vol: 0.13, attack: 0.02, pan: 0.18 });
      tone({ bus: musicBus, t: t, freq: midi(mel[s] + 12), dur: 0.22, type: "triangle", vol: 0.035, attack: 0.02, pan: 0.18 });
    }
    // Soft bass pulse
    if (s === 0 || s === 8 || s === 16 || s === 24) {
      const roots = [45, 41, 36, 43];
      tone({ bus: musicBus, t: t, freq: midi(roots[Math.floor(step / 8) % 4] - 12), dur: 0.7, type: "triangle", vol: 0.26, attack: 0.02 });
    }
  }

  function scheduleMusic() {
    if (!ctx || !music.name) return;
    const stepDur = music.name === "delivery" ? D_STEP : L_STEP;
    while (music.next < ctx.currentTime + 0.22) {
      if (music.name === "delivery") scheduleDeliveryStep(music.step, music.next);
      else scheduleLocalStep(music.step, music.next);
      music.step++;
      music.next += stepDur;
    }
  }

  Audio.startMusic = function (name) {
    if (!ensure()) return;
    if (music.name === name) return;
    Audio.stopMusic();
    music.name = name;
    music.step = 0;
    music.next = ctx.currentTime + 0.08;
    scheduleMusic();
    music.timer = setInterval(scheduleMusic, 80);
  };

  Audio.stopMusic = function () {
    music.name = null;
    if (music.timer) clearInterval(music.timer);
    music.timer = null;
  };

  Audio.stopAll = function () {
    Audio.stopMusic();
    Audio.setEngine(false);
    Audio.setRain(false);
    stopAllClips();
    if (ctx && engine.gain) engine.gain.gain.setTargetAtTime(0.0001, ctx.currentTime, 0.05);
  };

  /* ---------------- Bundled meme / voice clips ---------------- */
  Audio.playClip = function (name, opts) {
    if (muted) return false;
    const def = CLIP_DEFS[name];
    if (!def) return false;
    const clip = getClip(name);
    if (!clip) return false;
    const o = opts || {};
    try {
      clip.pause();
      try { clip.currentTime = 0; } catch (e) { /* not ready yet */ }
      const vol = o.volume == null ? 1 : o.volume;
      clip.volume = Math.max(0, Math.min(1, def.volume * vol));
      clip.playbackRate = o.rate || 1;
      activeClips[name] = true;
      const p = clip.play();
      if (p && typeof p.catch === "function") p.catch(function () { activeClips[name] = false; });
      return true;
    } catch (e) { return false; }
  };

  Audio.stopClip = function (name) {
    if (name) {
      const a = clips[name];
      if (a) { try { a.pause(); a.currentTime = 0; } catch (e) { /* ignore */ } }
      activeClips[name] = false;
      return;
    }
    stopAllClips();
  };

  Audio.preloadClips = preloadClips;

  Audio.setMusicDuck = function (factor, fadeSec) {
    const f = factor == null ? 1 : Number(factor);
    musicDuck = isFinite(f) ? Math.max(0.05, Math.min(1, f)) : 1;
    if (!ctx || !musicBus) return;
    const t = ctx.currentTime;
    const glide = fadeSec == null ? 0.12 : Math.max(0.015, Number(fadeSec) || 0.12);
    try {
      if (musicBus.gain.cancelScheduledValues) musicBus.gain.cancelScheduledValues(t);
    } catch (e) { /* ignore */ }
    musicBus.gain.setTargetAtTime(BASE_MUSIC_GAIN * musicDuck, t, glide);
  };

  /* ---------------- Public controls ---------------- */
  Audio.unlock = function () {
    return !!ensure();
  };

  Audio.isMuted = function () { return muted; };

  Audio.setMuted = function (m) {
    muted = !!m;
    try { localStorage.setItem("ga-muted", muted ? "1" : "0"); } catch (e) { /* ignore */ }
    if (ctx) master.gain.setTargetAtTime(muted ? 0 : 0.85, ctx.currentTime, 0.04);
    if (muted) stopAllClips();
    document.dispatchEvent(new CustomEvent("audio-mute-change", { detail: { muted: muted } }));
  };

  Audio.toggleMuted = function () {
    Audio.setMuted(!muted);
    if (!muted) Audio.sfx("click");
    return muted;
  };

  window.ArcadeAudio = Audio;
})();
