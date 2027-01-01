/* Gully Arcade — navigation, home screen, shared chrome */
(function () {
  "use strict";
  const A = window.Arcade;
  const screens = { home: A.$("home"), delivery: A.$("delivery"), local: A.$("local") };
  let current = "home";

  // Canonical + absolute social URLs once the arcade is served over HTTP(S).
  // Keeps the static file free of a guessed production domain.
  (function enrichMetadata() {
    try {
      if (!/^https?:$/.test(location.protocol)) return;
      const base = location.origin + location.pathname;
      let canonical = document.querySelector('link[rel="canonical"]');
      if (!canonical) {
        canonical = document.createElement("link");
        canonical.rel = "canonical";
        document.head.appendChild(canonical);
      }
      canonical.href = base;
      let ogUrl = document.querySelector('meta[property="og:url"]');
      if (!ogUrl) {
        ogUrl = document.createElement("meta");
        ogUrl.setAttribute("property", "og:url");
        document.head.appendChild(ogUrl);
      }
      ogUrl.setAttribute("content", base);
      const absImg = new URL("assets/og-cover.png", base).href;
      const ogImg = document.querySelector('meta[property="og:image"]');
      const twImg = document.querySelector('meta[name="twitter:image"]');
      if (ogImg && !/^https?:/i.test(ogImg.getAttribute("content") || "")) ogImg.setAttribute("content", absImg);
      if (twImg && !/^https?:/i.test(twImg.getAttribute("content") || "")) twImg.setAttribute("content", absImg);
    } catch (e) { /* metadata is optional */ }
  })();

  function refreshHome() {
    try {
      const dk = window.DeliveryGame && window.DeliveryGame.getStats ? window.DeliveryGame.getStats() : null;
      const el = A.$("home-best-dk");
      if (el) {
        if (dk && (dk.winsRace || dk.winsDm)) {
          const bits = [];
          if (dk.bestTime) bits.push("Best delivery " + A.fmtTime(dk.bestTime));
          bits.push(dk.winsRace + (dk.winsRace === 1 ? " race win" : " race wins"));
          if (dk.winsDm) bits.push(dk.winsDm + " DM " + (dk.winsDm === 1 ? "win" : "wins"));
          el.textContent = bits.join(" · ");
        } else if (dk && dk.races + dk.dms > 0) {
          el.textContent = "Best delivery: not yet · keep punching";
        } else {
          el.textContent = "No wins yet · go cause kalesh";
        }
      }
      const ml = window.LocalGame && window.LocalGame.getStats ? window.LocalGame.getStats() : null;
      const mlEl = A.$("home-best-ml");
      if (mlEl) {
        if (ml && ml.runs > 0) {
          let txt = "Best " + A.pad(ml.bestScore, 6) + " · " + (ml.bestKm || 0).toFixed(1) + " km";
          if (ml.completed) txt += " · Churchgate ✓";
          mlEl.textContent = txt;
        } else {
          mlEl.textContent = "No runs yet · board the local";
        }
      }
    } catch (e) { /* stats are optional */ }
  }

  function show(name, skipHash) {
    if (!screens[name]) name = "home";
    if (name === current && name !== "home") return;
    if (current === "delivery" && name !== "delivery" && window.DeliveryGame) window.DeliveryGame.close();
    if (current === "local" && name !== "local" && window.LocalGame) window.LocalGame.close();
    current = name;
    Object.keys(screens).forEach(function (k) {
      screens[k].classList.toggle("active", k === name);
    });
    document.body.dataset.screen = name;
    if (name === "home") {
      if (window.ArcadeAudio) window.ArcadeAudio.stopAll();
      if (window.MemeAudioManager) window.MemeAudioManager.stop();
      refreshHome();
      screens.home.scrollTop = 0;
    } else if (name === "delivery") {
      window.DeliveryGame.open();
    } else if (name === "local") {
      window.LocalGame.open();
    }
    if (!skipHash) {
      try { history.replaceState(null, "", name === "home" ? location.pathname + location.search : "#" + name); } catch (e) { /* ignore */ }
    }
  }
  window.ArcadeNav = { show: show, current: function () { return current; }, refreshHome: refreshHome };

  document.querySelectorAll("[data-open]").forEach(function (btn) {
    btn.addEventListener("click", function () {
      if (window.ArcadeAudio) { window.ArcadeAudio.unlock(); window.ArcadeAudio.sfx("click"); }
      show(btn.dataset.open);
    });
  });

  document.querySelectorAll("[data-mute]").forEach(function (btn) {
    btn.addEventListener("click", function () {
      if (!window.ArcadeAudio) return;
      window.ArcadeAudio.unlock();
      window.ArcadeAudio.toggleMuted();
      A.muteIcons();
    });
  });
  document.addEventListener("audio-mute-change", A.muteIcons);
  A.muteIcons();

  // Unlock audio on the first interaction anywhere.
  ["pointerdown", "keydown", "touchstart"].forEach(function (ev) {
    window.addEventListener(ev, function once() {
      if (window.ArcadeAudio) window.ArcadeAudio.unlock();
      window.removeEventListener(ev, once);
    }, { passive: true });
  });

  // Seamless marquee: duplicate the contents.
  const track = A.$("home-marquee-track");
  if (track) track.innerHTML += track.innerHTML;

  // Back/forward hash support.
  window.addEventListener("hashchange", function () {
    const h = location.hash.replace("#", "");
    if ((h === "delivery" || h === "local" || h === "home") && h !== current) show(h, true);
  });

  window.addEventListener("load", function () {
    refreshHome();
    const h = location.hash.replace("#", "");
    if (h === "delivery" || h === "local") show(h, true);
  });

  // Pause when the tab loses focus.
  document.addEventListener("visibilitychange", function () {
    if (document.hidden && current === "delivery" && window.DeliveryGame) window.DeliveryGame.autoPause();
    if (document.hidden && current === "local" && window.LocalGame) window.LocalGame.autoPause();
  });
})();
