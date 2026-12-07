# Build

A colorful, mobile‑first **building & stacking sandbox for young children** (ages 3–5, and fun for older kids too).
Drag blocks into the world, watch them fall with **real physics**, stack them into towers, houses, castles and bridges — and enjoy the tumble when it all comes down.

No scores, no timers, no lives, no ads, no accounts, no tracking. Everything runs locally in the browser and saves on the device.

![Build](assets/icons/icon-512.png)

---

## Highlights

- **Real physics** via [Matter.js](https://brm.io/matter-js/) (bundled locally, no CDN): gravity, friction, restitution, rotation, stacking, rolling, toppling, chain reactions and natural collapses.
- **Two environments** sharing one engine: **Building Playground** and **Magical Kingdom**.
- **27 building pieces** across 5 categories (squares, bricks, triangles, round, special) in 10 bright toy colours.
- **Decorations & characters**: trees, flowers, clouds, stars, rainbows, flags, windows, doors, castle towers, unicorns, horses, and three original characters — **Ghosty**, **Spin** and **Oakley**.
- **Touch‑first controls**: tap a piece to drop it in, or drag to place, drag to move, rotate, delete, pinch‑zoom, two‑finger pan, twist to rotate, and a camera reset.
- **Share a picture**: the Save box has a Share Picture button (share sheet, or download where unavailable).
- **Resize decorations**: pinch on a selected decoration to make it bigger or smaller.
- **Grown-ups gate**: the settings button needs a press-and-hold.
- **Recolor and copy**: select a block and tap a swatch to change its colour, or tap Copy to duplicate it.
- **Sticky edges** (Settings, on by default): dropped blocks line up with neighbours so towers come out neat.
- **Day and night**: tap the sun (or use Settings) to switch to a starry night with a moon.
- **Bouncy Ball and Wrecking Ball** in the round tray. The wrecking ball is about 14x heavier than a square, so it scatters towers.
- **Battery friendly**: when nothing is moving the game redraws slowly, and only blocks near a change are woken up.
- **First-screen Grown-ups button**: press and hold to open Settings before entering a world.
- **Undo / redo** for every meaningful action.
- **Save / load** many creations with thumbnails, stored in **IndexedDB**, plus automatic recovery of the last session.
- **Optional gentle challenges** with friendly illustrations (no stress) and a confetti celebration when one is completed.
- **Synthesised sound effects** (Web Audio, no audio files) with a sound toggle.
- **Installable PWA** with offline caching (works after first load, even offline).
- Fully **responsive**: iPad (landscape first) and iPhone (portrait + landscape), safe‑area aware.

---

## Run locally

The game uses ES modules and a service worker, so it must be served over **HTTP** (not opened as a `file://` URL).

```bash
# from this directory (the one containing index.html)
python3 -m http.server 8000
# then open http://localhost:8000/ in your browser
```

Any static file server works (e.g. `npx serve`, `php -S localhost:8000`). Opening `index.html` directly from disk will not work because browsers block module + service‑worker loading from `file://`.

---

## Deploy to GitHub Pages

The game is designed to run from a **repository subdirectory** (e.g. `https://username.github.io/build/`). All paths are relative and the service worker scopes itself correctly — no hard‑coded root paths.

1. Push this folder's contents to a GitHub repository (e.g. `build`).
2. In the repo: **Settings → Pages → Build and deployment → Deploy from a branch**.
3. Choose your branch (e.g. `main`) and the folder that contains `index.html` (usually `/ (root)`), then **Save**.
4. Wait a minute, then visit `https://<username>.github.io/<repo>/`.

> The app, `manifest.json`, `sw.js`, `assets/`, `css/`, `js/` and `vendor/` must all be committed. `sw.js` must stay at the app root (next to `index.html`).

### Updating a deployment
Code files (HTML, JS, CSS, manifest) are fetched network-first, so updates reach returning devices on their next visit; the cache is only the offline fallback. Bump the cache name at the top of `sw.js` only when you change artwork or icons, which are served cache-first.

---

## Project structure

```
build/
├── index.html              # App shell, screens, modals, inline SVG icons
├── manifest.json           # PWA manifest (relative paths)
├── sw.js                   # Service worker (scope-relative, versioned cache)
├── README.md
├── ASSET_GUIDE.md
├── css/
│   ├── style.css           # Tokens, screens, modals, environment select
│   ├── game.css            # In‑game layout, toolbars, tray
│   └── mobile.css          # iPhone / iPad responsive rules
├── js/
│   ├── main.js             # Bootstrap + App facade (screens, save/load, autosave)
│   ├── game.js             # Central Game: loop, world state, render, effects
│   ├── physics.js          # Matter.js wrapper + fixed timestep + ground
│   ├── blocks.js           # 27 block definitions, body factory, renderer
│   ├── controls.js         # Pointer Events: drag, pan, pinch, twist, spawn
│   ├── camera.js           # Pan / zoom / world↔screen transforms
│   ├── environments.js     # Procedural Playground & Kingdom backgrounds
│   ├── decorations.js      # Decoration catalogue + SVG renderer
│   ├── saving.js           # IndexedDB persistence + autosave
│   ├── undo.js             # Command undo/redo stack
│   ├── challenges.js       # Optional challenge definitions + detectors
│   ├── sound.js            # Web Audio synthesised SFX
│   ├── ui.js               # DOM wiring: tray, toolbars, modals, gallery
│   ├── matter.js           # Re‑export of the global Matter.js UMD bundle
│   └── utils.js            # Math / colour / canvas helpers
├── vendor/
│   └── matter.min.js       # Matter.js 0.19.0 (bundled, MIT)
└── assets/
    ├── characters/         # ghosty.svg, spin.svg, oakley.svg
    ├── decorations/        # tree, bush, flower, cloud, star, sparkle,
    │                       # rainbow, flag, window, door, castle-tower,
    │                       # unicorn, horse
    ├── backgrounds/        # (reserved for painted backdrops)
    ├── sounds/             # (unused – audio is synthesised)
    ├── blocks/             # (blocks are drawn procedurally; see ASSET_GUIDE)
    └── icons/              # PWA app icons (192/512/180/maskable)
```

---

## Technology

- **HTML5 + CSS3** for structure and interface.
- **Vanilla JavaScript (ES6 modules)** — no frameworks.
- **Matter.js 0.19.0** for physics (bundled in `vendor/`).
- **Canvas 2D** for the game world; **HTML/CSS** for UI; **SVG** for characters/decorations.
- **IndexedDB** for saved creations.
- **Web Audio API** for sound.
- **Service Worker + Web App Manifest** for PWA/offline.

---

## How it works (short version)

- The physics world runs at a **fixed 60 Hz timestep** with an accumulator, so behaviour is consistent across devices.
- Blocks are rendered directly from their **physics vertices**, so the artwork always matches the collision shape.
- The camera owns a world↔screen transform; the background is drawn in screen space with parallax, the ground and objects in world space.
- Input uses **Pointer Events** with a small state machine: one finger on a block drags it, one finger on empty space pans, two fingers pinch‑zoom / pan / twist‑rotate.

---

## Testing performed

Automated browser testing (Chromium via the OpenCode browser) covered:

- App boots with **no console errors**; environment select renders.
- Entering **Playground** and **Magical Kingdom**; environment switching keeps per‑environment state.
- **Physics**: blocks fall, collide, stack and settle (velocities → ~0).
- **Drag existing block** (becomes static while dragging, dynamic on release, moves correctly).
- **Pinch zoom** (1.0 → 1.6) and **single‑finger pan**.
- **Tray drag‑to‑spawn** with translucent ghost preview; block created on release.
- **Decoration spawn** (all 16 decoration/character types render without error).
- **Rotate** (45° per tap) and **twist** two‑finger rotation.
- **Undo / redo**, **delete**, **reset**, **knock‑down** (visible tumble).
- **Save** (IndexedDB record + thumbnail) and **load**; **persistence across page reload**; **autosave** written.
- **Gallery** lists saved creations; **My Creations** flow.
- **Challenges**: detection marks a challenge complete (e.g. “Five High”).
- **PWA**: manifest served, service worker registers, **42 assets cached**, SW controls the page after reload.
- **Responsive CSS** present for iPhone portrait/landscape and iPad (see limitation below).

### Not verified (needs real hardware)
Physical iPad/iPhone devices were **not** available in this environment. Real‑device testing still recommended for: multi‑touch feel, iOS Safari audio unlock, safe‑area/notch layout, and Add‑to‑Home‑Screen install flow. Responsive behaviour was implemented via media queries and verified structurally, not on physical devices.

---

## Known limitations

- Blocks are **procedurally rendered** (crisp at any zoom, always matching physics) rather than shipped as PNGs — see `ASSET_GUIDE.md`. The `assets/blocks/` folder is intentionally reserved for optional custom art.
- Decorations are drawn **behind** blocks for `nature`/`sky` categories and **in front** for `build`/`friends`, but there is no per‑object free z‑ordering.
- Decoration **resizing** is supported in the data model (`scale`) but the current touch UI exposes move/rotate/delete; a resize handle can be added (see ASSET_GUIDE).
- Challenge detectors are **heuristic** (approximate stacking/bridge/roof detection) and intentionally forgiving.
- Audio is synthesised; there are no recorded sound files in `assets/sounds/`.

---

## Privacy & child safety

- No ads, purchases, accounts, chat, social features, analytics or tracking.
- No network communication during play (the service worker only caches same‑origin assets).
- All creations are stored **only** on the device (IndexedDB).
- A simple grown‑ups panel (**Settings**) controls sound, challenges, and clearing saved data.

---

## License

- Original game code and SVG artwork: MIT.
- Matter.js: MIT (see `vendor/matter.min.js` header).