# ASSET GUIDE — Build

This document explains the artwork in **Build**: what exists, the required
formats/dimensions, naming conventions, transparency rules, and exactly how to
add new **blocks**, **decorations**, **characters** and **environments**.

The visual style is **cheerful, soft, rounded, high‑quality children's toy art**:
bright saturated colours, gentle gradients, rounded silhouettes, friendly faces.
Do **not** use emoji as primary game art. Use original, generic illustrations
(no copyrighted or trademarked characters).

---

## 1. Asset locations

```
assets/
├── characters/     Ghosty, Spin, Oakley (SVG)
├── decorations/    trees, flowers, sky, build, friends (SVG)
├── backgrounds/    reserved for painted backdrops (optional)
├── sounds/         reserved (audio is synthesised — normally empty)
├── blocks/         reserved (blocks are drawn procedurally — see §4)
└── icons/          PWA app icons (PNG): 192, 512, 180, maskable 512
```

All asset references are **relative** and resolved from the app base URL, so the
game works in a GitHub Pages subdirectory. Do not use root‑absolute paths.

---

## 2. Formats, dimensions & transparency

| Asset type            | Format            | Recommended size            | Transparency |
|-----------------------|-------------------|-----------------------------|--------------|
| Characters            | SVG (preferred)   | viewBox `0 0 200 200`       | Transparent background |
| Decorations           | SVG (preferred)   | see per‑file viewBox        | Transparent background |
| Backgrounds (optional)| SVG or PNG        | ≥ 1600 px wide              | Opaque |
| App icons             | PNG               | 192, 512, 180, 512 maskable | Opaque (maskable: full‑bleed) |
| Sounds                | —                 | —                           | Synthesised (no files) |

**Rules**
- Prefer **SVG** for characters/decorations: scales cleanly at any zoom.
- Every character/decoration SVG **must** have a transparent background (no
  filled full‑canvas rect behind the subject).
- Keep a consistent light direction (highlight top‑left) and outline weight
  across the set.
- Faces must be friendly and appealing; eyes large and clear.

### Current character files
| File | Character | Key traits |
|------|-----------|-----------|
| `characters/ghosty.svg` | **Ghosty** | all‑white fluffy cat, gray/blue‑gray eyes, pink nose, friendly. **No** peach/orange/flame colours. |
| `characters/spin.svg`   | **Spin**   | black‑and‑white tuxedo cat, yellow‑green/hazel eyes, friendly. |
| `characters/oakley.svg` | **Oakley** | black dog, gray/white muzzle, amber eyes, floppy ears, gentle smile. |

### Current decoration files
`tree, bush, flower, cloud, star, sparkle, rainbow, flag, window, door,
castle-tower, unicorn, horse` (all in `assets/decorations/`).

---

## 3. Naming conventions

- Lowercase, hyphen‑separated: `castle-tower.svg`, `icon-192.png`.
- Characters: `ghosty.svg`, `spin.svg`, `oakley.svg`.
- Icons: `icon-<size>.png`, maskable is `icon-maskable-512.png`.
- Keep the `id` used in code **identical** to the file base name where possible
  (e.g. file `tree.svg` → decoration id `tree`).

---

## 4. Blocks — how they are drawn (important)

Blocks are **not** image files. They are defined in `js/blocks.js` and rendered
**procedurally on the canvas from their physics vertices**, which guarantees the
art always matches the collision shape and stays crisp at every zoom level. The
renderer adds a vertical gradient, a darker outline, rounded joins and a soft
glossy highlight so they look like real wooden/plastic toys.

`assets/blocks/` is reserved in case you want to switch to sprite art later.

### Add a new block
Edit the `BLOCKS` array in `js/blocks.js`. Each entry:

```js
{
  id: 'my-block',            // unique id
  name: 'My Block',          // label (optional in UI)
  cat: 'special',            // squares | rectangles | triangles | round | special
  color: 'blue',             // key in PALETTE (config.js)
  shape: { type: 'rect', w: 90, h: 40, r: 8 },   // see shapes below
}
```

Supported `shape` types:
- `{ type: 'rect', w, h, r }` — rounded rectangle (r = corner radius).
- `{ type: 'circle', r }` — circle / cylinder.
- `{ type: 'poly', verts: [{x,y}, ...] }` — convex polygon (triangle, ramp,
  trapezoid, hexagon, half‑circle). Local coords, roughly centred on 0,0.
- `{ type: 'compound', parts: [{x,y,w,h,r}, ...] }` — compound body (e.g. arch).

Physics properties (friction, restitution, density) come from `PHYSICS` in
`js/config.js`; tweak there to change the "material" feel globally.

The new block automatically appears in the bottom tray (with a generated
preview) and can be saved/loaded like any other.

---

## 5. Decorations — add a new one

1. Drop an SVG into `assets/decorations/` (transparent background).
2. Add an entry to `DECORATIONS` in `js/decorations.js`:

```js
{ id: 'my-tree', name: 'My Tree', cat: 'nature', file: 'decorations/my-tree.svg', h: 200 },
```

- `cat` controls draw order: `sky`/`nature` render **behind** blocks,
  `build`/`friends` render **in front**.
- `h` is the default world height (width is derived from the SVG aspect ratio).
- `id` should match the file base name.

Decorations never collide with blocks. They can be moved, rotated and deleted.

---

## 6. Characters — add a new one

Characters are just decorations with `cat: 'friends'`:

1. Add `assets/characters/my-pet.svg` (viewBox `0 0 200 200`, transparent).
2. Add to `DECORATIONS`:

```js
{ id: 'my-pet', name: 'My Pet', cat: 'friends', file: 'characters/my-pet.svg', h: 150 },
```

Keep the same friendly illustration style and proportions as Ghosty/Spin/Oakley.

---

## 7. Environments — add a new one

Environments are procedural (drawn in `js/environments.js`), so no background
image is required. To add one:

1. Add an entry to `ENVIRONMENTS` in `js/environments.js`.
2. Add a `draw<YourEnv>(ctx, cam)` function and route to it from
   `drawBackground`.
3. Optionally tweak `drawGround` for a custom ground style.
4. Add a choice card to `#env-screen` in `index.html`
   (`<button class="env-card" data-env="your-env">…</button>`).

Both environments share the same physics and controls by design.

If you prefer painted backdrops, place them in `assets/backgrounds/` and draw
them (with parallax) at the start of your `draw…` function.

---

## 8. Icons

`assets/icons/` contains PNG app icons generated for the PWA:
`icon-192.png`, `icon-512.png`, `icon-180.png` (Apple touch) and
`icon-maskable-512.png` (full‑bleed for Android adaptive icons).
If you replace them, keep the same file names and update `manifest.json` if the
sizes change. Bump the cache version in `sw.js` after changing any asset.

---

## 9. Checklist for new art

- [ ] Transparent background (characters/decorations).
- [ ] Consistent style, light direction and outline weight.
- [ ] Friendly, appealing, original (no trademarks).
- [ ] Relative path, lowercase‑hyphen name.
- [ ] Registered in the correct catalogue (`blocks.js` / `decorations.js`).
- [ ] Tested in both environments and at min/max zoom.
- [ ] `sw.js` cache version bumped when replacing files.