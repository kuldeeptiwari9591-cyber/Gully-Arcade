# Gully Arcade

Two free Mumbai browser games in one offline-friendly static arcade:

- **Mumbai Local 3D** — a real-time Three.js rooftop train runner on the Western Line. Pick one of 3 routes, switch travel tracks, jump coupling gaps, slide under roof gantries, use chai / vada pav / umbrella / magnet power-ups, outrun the ticket checker and reach Churchgate.
- **Delivery Kalesh** — a top-down parcel-scooter chaos race with rival riders, traffic, chai, shields and timed deliveries.

Everything is plain static HTML/CSS/JS with no build step. It runs from any web server **or directly from `index.html` via `file://`** — fonts, Three.js, art and audio are bundled locally.

## Play locally

Double-click `index.html`, or serve the folder with any static server:

```bash
python3 -m http.server 8080
```

Then open <http://localhost:8080>.

## Mumbai Local 3D

### Modes

| Mode | Route | Distance |
| --- | --- | --- |
| Slow Local | Borivali → Churchgate, 22 stops | 34.0 km (33.98 km) |
| Fast Local | Borivali → Churchgate, 6 halts + 16 pass-through stations | 34.0 km (33.98 km) |
| Virar Full Line | Virar → Churchgate, all 29 stations | 60.2 km |

### Runners (5 unlockable characters)

- **Aarav** — College Student (default)
- **Raju** — Dabbawala (run 5 km in one run)
- **Meera** — Corporate (score 4,000 in one run)
- **Veer** — Gully Cricketer (finish any route to Churchgate)
- **Rocky** — Filmy Hero (collect 150 tickets in total)

### Controls

- **Keyboard:** `←`/`→` or `A`/`D` change travel track · `↑`/`W`/`Space` jump (hold in the air to glide with the umbrella) · `↓`/`S` slide · `Esc`/`P` pause · `M` mute.
- **Touch:** swipe left/right/up/down, tap to jump, or use the on-screen buttons on phones.

### Power-ups

- **Chai** — turbo burst (+1.5 m ticket-checker gap).
- **Vada pav** — shield that absorbs one obstacle or coupling-gap fall.
- **Umbrella** — hold jump to glide over gaps and obstacles.
- **Ticket magnet** — pulls tickets from all three tracks for 8 seconds.

### Game features

- Ticket-checker chase: one stumble closes the gap, two catches end the run; supplied clip audio for near/caught/slap moments.
- Daily missions, first-run tutorial (replayable), unlockable runners, per-mode best scores and stats, all persisted in `localStorage`.
- Low-graphics mode for phones; dynamic weather, monsoon rain/lightning, and time-of-day progression per mode.
- Prominent station and section signage, 3D coaches, passing express trains, platforms, AC units, crates and roof gantries.
- Best-score WhatsApp share on the results screen.

## Delivery Kalesh

Top-down scooter parcel game with race and deathmatch modes, rival riders, traffic, chai pickups, shield effects and touch controls.

## Project layout

```
index.html              home page, arcade markup, metadata and JSON-LD
site.webmanifest        PWA manifest
robots.txt / sitemap.xml
styles/                 base, Delivery Kalesh and Mumbai Local CSS
js/ui.js                shared helpers and storage
js/audio.js             synthesized audio engine + meme clip playback
js/delivery.js          Delivery Kalesh game
js/local-core.js        Mumbai Local shared rules, modes, runners, stations
js/local3d-art.js       Three.js procedural art (trains, world, runners, weather)
js/local3d.js           Mumbai Local 3D engine and UI logic
js/local.js             legacy Canvas 2D Mumbai Local prototype (kept, not loaded)
js/main.js              navigation, home stats and metadata enrichment
vendor/                 Three.js r188 IIFE build + licence
assets/                 audio clips, embedded fonts, icons and social covers
```

## SEO & offline

- Title, meta description, canonical, Open Graph/Twitter meta, JSON-LD, `robots.txt`, `sitemap.xml` and web manifest are included.
- Absolute canonical/OG URLs and the sitemap URL are filled at runtime for HTTP deployments; replace the placeholder origin in `sitemap.xml` and the `Sitemap:` comment in `robots.txt` before submitting to search engines.
- Fonts are embedded in `assets/fonts/fonts.css`, so no network requests are needed.

## Safety note

Mumbai Local is only a game. On a real train the overhead wire carries 25,000 volts and roof riding is deadly. Never climb on a real train. The warning is shown in the game menu.

## Credits

Original code, procedural 3D/canvas art and synthesized Web Audio sound. Fonts are bundled under their open licences. Three.js is vendored under the MIT licence (`vendor/THREE-LICENSE.txt`). Supplied meme audio clips belong to their respective owners.
