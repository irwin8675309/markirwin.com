// ============================================================
// Build — utils.js
// Small math / colour / canvas helpers shared across modules.
// ============================================================

export const clamp = (v, lo, hi) => v < lo ? lo : (v > hi ? hi : v);
export const lerp = (a, b, t) => a + (b - a) * t;
export const rand = (a, b) => a + Math.random() * (b - a);
export const randInt = (a, b) => (a + Math.random() * (b - a + 1)) | 0;
export const TAU = Math.PI * 2;

export function shade(hex, percent) {
  // percent > 0 lightens, < 0 darkens
  const h = hex.replace('#', '');
  const full = h.length === 3 ? h.split('').map(c => c + c).join('') : h;
  let r = parseInt(full.slice(0, 2), 16);
  let g = parseInt(full.slice(2, 4), 16);
  let b = parseInt(full.slice(4, 6), 16);
  const t = percent < 0 ? 0 : 255;
  const p = Math.abs(percent) / 100;
  r = Math.round((t - r) * p + r);
  g = Math.round((t - g) * p + g);
  b = Math.round((t - b) * p + b);
  return `rgb(${r},${g},${b})`;
}

export function rgba(hex, alpha) {
  const h = hex.replace('#', '');
  const full = h.length === 3 ? h.split('').map(c => c + c).join('') : h;
  const r = parseInt(full.slice(0, 2), 16);
  const g = parseInt(full.slice(2, 4), 16);
  const b = parseInt(full.slice(4, 6), 16);
  return `rgba(${r},${g},${b},${alpha})`;
}

// Rounded-rect path (works even where ctx.roundRect is missing)
export function roundRect(ctx, x, y, w, h, r) {
  r = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

// Load an image (SVG or PNG) once and cache it.
const _imgCache = new Map();
export function loadImage(src) {
  if (_imgCache.has(src)) return _imgCache.get(src);
  const p = new Promise((resolve) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => resolve(null);
    img.src = src;
  });
  _imgCache.set(src, p);
  return p;
}

// Generate a data-URL thumbnail from the current canvas.
export function makeThumb(canvas, w = 240, h = 180) {
  try {
    const c = document.createElement('canvas');
    c.width = w; c.height = h;
    const g = c.getContext('2d');
    g.fillStyle = '#dff1ff';
    g.fillRect(0, 0, w, h);
    const scale = Math.min(w / canvas.width, h / canvas.height);
    const dw = canvas.width * scale, dh = canvas.height * scale;
    g.drawImage(canvas, (w - dw) / 2, (h - dh) / 2, dw, dh);
    return c.toDataURL('image/png');
  } catch (e) {
    return '';
  }
}

// Deep-ish clone for plain data objects
export function clone(obj) {
  return JSON.parse(JSON.stringify(obj));
}

// A tiny UUID generator (no external deps)
export function uid() {
  return 'o' + Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
}

// Point-in-polygon test (for picking blocks by their vertices)
export function pointInPoly(px, py, verts) {
  let inside = false;
  for (let i = 0, j = verts.length - 1; i < verts.length; j = i++) {
    const xi = verts[i].x, yi = verts[i].y;
    const xj = verts[j].x, yj = verts[j].y;
    const intersect = ((yi > py) !== (yj > py)) &&
      (px < (xj - xi) * (py - yi) / (yj - yi) + xi);
    if (intersect) inside = !inside;
  }
  return inside;
}