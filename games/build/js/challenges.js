// ============================================================
// Build — challenges.js
// Optional, gentle building challenges. Each has an SVG icon and
// a detector that inspects the current world. No stress, no timer.
// ============================================================
import { PHYSICS } from './config.js';

// SVG icon strings (small, friendly illustrations)
const ICONS = {
  tower: `<svg viewBox="0 0 64 64"><rect x="14" y="44" width="36" height="14" rx="3" fill="#4dabf7"/><rect x="20" y="28" width="24" height="14" rx="3" fill="#ffd23f"/><rect x="26" y="12" width="12" height="14" rx="3" fill="#ff6b6b"/><path d="M8 58h48" stroke="#8a5a34" stroke-width="4" stroke-linecap="round"/></svg>`,
  bridge: `<svg viewBox="0 0 64 64"><rect x="6" y="40" width="12" height="18" fill="#b08055"/><rect x="46" y="40" width="12" height="18" fill="#b08055"/><rect x="6" y="30" width="52" height="10" rx="3" fill="#6bd968"/><path d="M10 58h44" stroke="#8a5a34" stroke-width="4" stroke-linecap="round"/></svg>`,
  house: `<svg viewBox="0 0 64 64"><rect x="14" y="30" width="36" height="28" fill="#ffd23f"/><polygon points="10,30 32,10 54,30" fill="#ff6b6b"/><rect x="26" y="40" width="12" height="18" fill="#b08055"/><path d="M6 58h52" stroke="#8a5a34" stroke-width="4" stroke-linecap="round"/></svg>`,
  five: `<svg viewBox="0 0 64 64"><rect x="8" y="48" width="48" height="10" rx="3" fill="#4dabf7"/><rect x="12" y="38" width="16" height="10" rx="2" fill="#ff6b6b"/><rect x="30" y="38" width="16" height="10" rx="2" fill="#6bd968"/><rect x="14" y="28" width="14" height="10" rx="2" fill="#ffd23f"/><rect x="30" y="28" width="14" height="10" rx="2" fill="#b197fc"/><rect x="22" y="18" width="14" height="10" rx="2" fill="#ff9f43"/><path d="M4 58h56" stroke="#8a5a34" stroke-width="4" stroke-linecap="round"/></svg>`,
  castle: `<svg viewBox="0 0 64 64"><rect x="10" y="26" width="44" height="32" fill="#e7d6ff"/><rect x="8" y="20" width="10" height="10" fill="#d9c6f7"/><rect x="27" y="20" width="10" height="10" fill="#d9c6f7"/><rect x="46" y="20" width="10" height="10" fill="#d9c6f7"/><rect x="26" y="40" width="12" height="18" fill="#9a6435"/><path d="M4 58h56" stroke="#8a5a34" stroke-width="4" stroke-linecap="round"/></svg>`,
  ball: `<svg viewBox="0 0 64 64"><polygon points="6,44 30,24 30,44" fill="#b197fc"/><rect x="30" y="40" width="28" height="8" rx="2" fill="#6bd968"/><circle cx="22" cy="20" r="9" fill="#ff6b6b"/><path d="M4 58h56" stroke="#8a5a34" stroke-width="4" stroke-linecap="round"/></svg>`,
};

// Each challenge: id, name, text, icon, test(world) -> bool
// world = { blocks:[{body}], decorations:[...] }
export const CHALLENGES = [
  {
    id: 'tall-tower',
    name: 'Super Tower',
    text: 'Build a tower taller than the elephant!',
    icon: ICONS.tower,
    test: (w) => towerHeight(w) >= 6,
  },
  {
    id: 'five-blocks',
    name: 'Five High',
    text: 'Stack at least five blocks up high.',
    icon: ICONS.five,
    test: (w) => towerHeight(w) >= 5,
  },
  {
    id: 'bridge',
    name: 'Big Bridge',
    text: 'Make a bridge between two platforms.',
    icon: ICONS.bridge,
    test: (w) => hasBridge(w),
  },
  {
    id: 'house',
    name: 'Cozy House',
    text: 'Build a house with a roof on top.',
    icon: ICONS.house,
    test: (w) => hasRoof(w),
  },
  {
    id: 'castle',
    name: 'My Castle',
    text: 'Build a castle with towers.',
    icon: ICONS.castle,
    test: (w) => w.blocks.length >= 12 && towerHeight(w) >= 4,
  },
  {
    id: 'ball',
    name: 'Rolling Ball',
    text: 'Make something that holds a rolling ball.',
    icon: ICONS.ball,
    test: (w) => ballSupported(w),
  },
];

// ---- detectors ------------------------------------------------
// Approximate "stack height": max number of blocks resting above the
// ground within a vertical column band.
function towerHeight(world) {
  const blocks = world.blocks.filter(b => b.body && !b.body.isStatic);
  if (!blocks.length) return 0;
  // bucket blocks by x into columns of ~70px
  const cols = new Map();
  for (const b of blocks) {
    const key = Math.round(b.body.position.x / 70);
    if (!cols.has(key)) cols.set(key, []);
    cols.get(key).push(b);
  }
  let best = 0;
  for (const arr of cols.values()) {
    // count distinct vertical levels (cluster by y)
    const ys = arr.map(b => b.body.position.y).sort((a, b) => a - b);
    let levels = 0, lastY = -Infinity;
    for (const y of ys) {
      if (y - lastY > 40) { levels++; lastY = y; }
    }
    if (levels > best) best = levels;
  }
  return best;
}

function hasBridge(world) {
  // A long-ish horizontal block spanning two supports: find a block
  // whose width > 120 and which has blocks beneath both its ends.
  const blocks = world.blocks.filter(b => b.body && !b.body.isStatic);
  for (const b of blocks) {
    const bd = b.body.bounds;
    const w = bd.max.x - bd.min.x;
    const h = bd.max.y - bd.min.y;
    if (w > 120 && w > h * 1.6) {
      const leftX = bd.min.x + 10, rightX = bd.max.x - 10;
      const y = bd.max.y;
      const lb = blocks.some(o => o !== b &&
        o.body.bounds.max.x > leftX - 20 && o.body.bounds.min.x < leftX + 20 &&
        Math.abs(o.body.bounds.max.y - y) < 40);
      const rb = blocks.some(o => o !== b &&
        o.body.bounds.max.x > rightX - 20 && o.body.bounds.min.x < rightX + 20 &&
        Math.abs(o.body.bounds.max.y - y) < 40);
      if (lb && rb) return true;
    }
  }
  return false;
}

function hasRoof(world) {
  // A triangle/roof block resting on top of other blocks.
  const blocks = world.blocks.filter(b => b.body && !b.body.isStatic);
  for (const b of blocks) {
    const id = b.defId;
    if (id === 'roof' || id === 'tr-l' || id === 'tr-s') {
      const below = blocks.some(o => o !== b &&
        o.body.bounds.max.y <= b.body.bounds.min.y + 30 &&
        o.body.bounds.max.y > b.body.bounds.min.y - 60 &&
        o.body.position.x > b.body.bounds.min.x - 40 &&
        o.body.position.x < b.body.bounds.max.x + 40);
      if (below && b.body.position.y < PHYSICS.groundY - 60) return true;
    }
  }
  return false;
}

function ballSupported(world) {
  // A circle resting above ground on top of other blocks (not the floor).
  const blocks = world.blocks.filter(b => b.body && !b.body.isStatic);
  for (const b of blocks) {
    if (b.body.circleRadius) {
      const speed = Math.hypot(b.body.velocity.x, b.body.velocity.y);
      if (b.body.position.y < PHYSICS.groundY - (b.body.circleRadius + 20) && speed < 6) {
        const onBlock = blocks.some(o => o !== b &&
          !o.body.circleRadius &&
          Math.abs(o.body.bounds.max.y - (b.body.position.y + b.body.circleRadius)) < 30 &&
          o.body.position.x > b.body.bounds.min.x - 30 &&
          o.body.position.x < b.body.bounds.max.x + 30);
        if (onBlock) return true;
      }
    }
  }
  return false;
}