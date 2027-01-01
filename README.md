# Gully Arcade

Two free Mumbai browser games in one offline-friendly static arcade:

- **Mumbai Local** — a 3D-style rooftop train runner from Borivali to Churchgate. Switch lanes, jump, slide, grab chai and tiffin boxes, glide with an umbrella, dodge the ticket checker and finish all 22 stations / 33.98 km.
- **Delivery Kalesh** — a top-down parcel-scooter chaos race with rival riders, traffic, chai, shields and timed deliveries.

## Play locally

No build step or dependencies are needed. Serve the folder with any static server:

```bash
python3 -m http.server 8080
```

Then open <http://localhost:8080>.

## Controls

- **Mumbai Local:** Arrow keys / A, D to switch lanes, Up / W / Space to jump, Down / S to slide, hold a jump to glide while the umbrella is active. Esc or P pauses, M mutes. Touch buttons are shown on phones.
- **Delivery Kalesh:** WASD or arrow keys to ride, Space to punch / interact, plus on-screen touch controls.

## Features

- First-run tutorial, daily missions, unlockable runners (Student, Dabbawala, Office Worker) and a low-graphics mode for phones.
- Dynamic weather and time of day, station zones with name boards, passing trains, overhead poles and wires.
- Synthesized Web Audio sound plus supplied clips for the ticket checker chase and slap moments.
- Best scores, missions and unlocks persist in `localStorage`; everything works offline as static files.
- SEO metadata, Open Graph/Twitter cards, JSON-LD, `robots.txt`, `sitemap.xml`, web manifest and original generated icons/cover art.

## Project layout

```
index.html            home page, game markup, metadata and JSON-LD
styles/               base, Delivery Kalesh and Mumbai Local styles
js/ui.js              shared helpers and storage
js/audio.js           synthesized audio engine and clip playback
js/delivery.js        Delivery Kalesh game
js/local.js           Mumbai Local game
js/main.js            navigation and metadata enrichment
assets/               audio clips, fonts, icons and social cover
```

## Credits

Original code, canvas art and synthesized sound. Fonts are bundled locally under their open licences. Supplied audio clips belong to their respective owners.

## Deploying

This is a plain static site and can be hosted on GitHub Pages, Netlify, Vercel or any static host. Before submitting to search engines, replace the relative `sitemap.xml` URL and robots `Sitemap:` comment with your deployed origin.
