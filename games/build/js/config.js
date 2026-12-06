// ============================================================
// Build — config.js
// Global constants, base-path detection, colour palette.
// ============================================================

// Base URL of the app (works in a GitHub Pages subdirectory).
// main.js lives in  <base>/js/main.js  so the app root is one level up.
export const BASE_URL = new URL('../', import.meta.url).href;

export const STORAGE = {
  dbName: 'build-game',
  dbVersion: 1,
  storeCreations: 'creations',
  storeMeta: 'meta',
  autosaveKey: 'autosave',
};

// Physics tuning ------------------------------------------------
export const PHYSICS = {
  gravityY: 1.0,
  // fixed timestep (ms) — 60 Hz keeps behaviour consistent across devices
  fixedDelta: 1000 / 60,
  maxSubSteps: 5,
  // default material properties for blocks
  friction: 0.55,
  frictionStatic: 0.9,
  restitution: 0.12,
  frictionAir: 0.012,
  density: 0.0022,
  // world extents (ground extends well beyond the screen)
  groundY: 0,
  worldHalfWidth: 6000,
  groundThickness: 400,
};

export const CAMERA = {
  minZoom: 0.35,
  maxZoom: 2.6,
  startZoom: 1,
};

// Colour palette — bright, cheerful toy colours ----------------
// Each entry: base hex. Light/dark shades are derived at runtime.
export const PALETTE = {
  red:      '#ff6b6b',
  orange:   '#ff9f43',
  yellow:   '#ffd23f',
  green:    '#6bd968',
  blue:     '#4dabf7',
  purple:   '#b197fc',
  pink:     '#ff8fb1',
  turquoise:'#3fd0c9',
  white:    '#f4f7fb',
  brown:    '#b08055',
};

export const PALETTE_ORDER = [
  'red', 'orange', 'yellow', 'green', 'blue',
  'purple', 'pink', 'turquoise', 'white', 'brown',
];

// Suggested creation names (child friendly, no typing required)
export const SUGGESTED_NAMES = [
  'My Castle', 'Super Tower', 'Unicorn House',
  'Big Bridge', 'My Crazy Building', 'Rainbow House',
  'Tall Tower', 'Kitty Castle',
];

// A small curated colour rotation so a "random colour" feels varied
export function randomColorKey() {
  return PALETTE_ORDER[(Math.random() * PALETTE_ORDER.length) | 0];
}