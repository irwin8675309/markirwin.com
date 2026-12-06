// ============================================================
// Build — decorations.js
// Non-physics decorative objects (SVG art). They can be placed,
// moved, resized, rotated and deleted but never collide.
// ============================================================
import { BASE_URL } from './config.js';
import { loadImage } from './utils.js';

// Each decoration: id, name, file, default world height, category
export const DECORATIONS = [
  { id: 'tree',     name: 'Tree',        cat: 'nature',  file: 'decorations/tree.svg',        h: 220 },
  { id: 'bush',     name: 'Bush',        cat: 'nature',  file: 'decorations/bush.svg',        h: 120 },
  { id: 'flower',   name: 'Flower',      cat: 'nature',  file: 'decorations/flower.svg',      h: 130 },
  { id: 'cloud',    name: 'Cloud',       cat: 'sky',     file: 'decorations/cloud.svg',       h: 110 },
  { id: 'star',     name: 'Star',        cat: 'sky',     file: 'decorations/star.svg',        h: 90  },
  { id: 'sparkle',  name: 'Sparkle',     cat: 'sky',     file: 'decorations/sparkle.svg',     h: 110 },
  { id: 'rainbow',  name: 'Rainbow',     cat: 'sky',     file: 'decorations/rainbow.svg',     h: 150 },
  { id: 'flag',     name: 'Flag',        cat: 'build',   file: 'decorations/flag.svg',        h: 150 },
  { id: 'window',   name: 'Window',      cat: 'build',   file: 'decorations/window.svg',      h: 120 },
  { id: 'door',     name: 'Door',        cat: 'build',   file: 'decorations/door.svg',        h: 140 },
  { id: 'tower',    name: 'Castle Tower',cat: 'build',   file: 'decorations/castle-tower.svg',h: 210 },
  { id: 'unicorn',  name: 'Unicorn',     cat: 'friends', file: 'decorations/unicorn.svg',     h: 150 },
  { id: 'horse',    name: 'Horse',       cat: 'friends', file: 'decorations/horse.svg',       h: 150 },
  { id: 'ghosty',   name: 'Ghosty',      cat: 'friends', file: 'characters/ghosty.svg',       h: 150 },
  { id: 'spin',     name: 'Spin',        cat: 'friends', file: 'characters/spin.svg',         h: 150 },
  { id: 'oakley',   name: 'Oakley',      cat: 'friends', file: 'characters/oakley.svg',       h: 150 },
];

export const DECOR_BY_ID = Object.fromEntries(DECORATIONS.map(d => [d.id, d]));

export const DECOR_CATEGORIES = [
  { id: 'friends', label: 'Friends' },
  { id: 'nature',  label: 'Nature' },
  { id: 'sky',     label: 'Sky' },
  { id: 'build',   label: 'Build' },
];

export function decorSrc(def) {
  return BASE_URL + 'assets/' + def.file;
}

// Preload all decoration images. Returns a promise.
export function preloadDecorations() {
  return Promise.all(DECORATIONS.map(d => loadImage(decorSrc(d))));
}

// Draw a placed decoration. deco = {defId, x, y, scale, rotation}
// (x,y) is the BOTTOM-CENTRE anchor in world space.
export function drawDecoration(ctx, deco, img) {
  if (!img) return;
  const def = deco.def || DECOR_BY_ID[deco.defId];
  if (!def) return;
  const h = def.h * (deco.scale || 1);
  const w = h * (img.width / img.height);
  ctx.save();
  ctx.translate(deco.x, deco.y);
  ctx.rotate(deco.rotation || 0);
  ctx.drawImage(img, -w / 2, -h, w, h);
  ctx.restore();
}

// Axis-aligned world bounds of a decoration (for hit testing / handles).
export function decoBounds(deco, img) {
  const def = deco.def || DECOR_BY_ID[deco.defId];
  const h = def.h * (deco.scale || 1);
  const w = h * (img.width / img.height);
  return { x: deco.x, y: deco.y, w, h }; // bottom-centre anchored
}