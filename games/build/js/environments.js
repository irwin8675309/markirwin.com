// ============================================================
// Build — environments.js
// Procedural, camera-aware backgrounds for both environments.
// Drawn every frame (cheap vector shapes). Parallax via camera.
// ============================================================
import { PHYSICS } from './config.js';
import { TAU } from './utils.js';

export const ENVIRONMENTS = {
  playground: { id: 'playground', name: 'Playground' },
  kingdom:    { id: 'kingdom',    name: 'Magical Kingdom' },
};

// deterministic pseudo-random so scenery is stable frame to frame
function seeded(n) {
  const x = Math.sin(n * 127.1 + 311.7) * 43758.5453;
  return x - Math.floor(x);
}

function drawCloud(ctx, x, y, s) {
  ctx.fillStyle = 'rgba(255,255,255,0.92)';
  ctx.beginPath();
  ctx.ellipse(x, y, 40 * s, 24 * s, 0, 0, TAU);
  ctx.ellipse(x + 34 * s, y + 6 * s, 30 * s, 20 * s, 0, 0, TAU);
  ctx.ellipse(x - 34 * s, y + 6 * s, 28 * s, 18 * s, 0, 0, TAU);
  ctx.ellipse(x + 6 * s, y - 14 * s, 26 * s, 20 * s, 0, 0, TAU);
  ctx.fill();
}

// Draw a parallax layer of clouds in SCREEN space. factor < 1 = farther.
function cloudLayer(ctx, cam, factor, yBase, count, spread, scale) {
  const vw = cam.vw;
  const parX = cam.x * factor;
  const minX = -220;
  for (let i = 0; i < count; i++) {
    let x = (seeded(i * 3.1) - 0.5) * spread - parX;
    x = ((x - minX) % spread + spread) % spread + minX;
    const y = yBase + seeded(i * 7.7) * 60 - 30 - (cam.y * factor * 0.15);
    drawCloud(ctx, x, y, scale * (0.7 + seeded(i) * 0.6));
  }
}

let NIGHT = false; // set per frame by drawBackground

// Where the sun (or the moon at night) is drawn, in screen pixels.
export function sunSpot(cam, envId) {
  if (envId === 'kingdom') return { x: cam.vw * 0.15 - cam.x * 0.02 * cam.zoom, y: cam.vh * 0.16, r: 38 };
  return { x: cam.vw * 0.82 - cam.x * 0.02 * cam.zoom, y: cam.vh * 0.16, r: 42 };
}

function drawSun(ctx, cam, x, y, r) {
  if (NIGHT) return; // the moon is drawn later, over the night tint
  const g = ctx.createRadialGradient(x, y, r * 0.3, x, y, r * 2.2);
  g.addColorStop(0, 'rgba(255,240,170,0.95)');
  g.addColorStop(0.5, 'rgba(255,225,120,0.5)');
  g.addColorStop(1, 'rgba(255,225,120,0)');
  ctx.fillStyle = g;
  ctx.beginPath(); ctx.arc(x, y, r * 2.2, 0, TAU); ctx.fill();
  ctx.fillStyle = '#ffe27a';
  ctx.beginPath(); ctx.arc(x, y, r, 0, TAU); ctx.fill();
}

// ---------------- Playground ----------------
function drawPlayground(ctx, cam) {
  const { vw, vh, zoom } = cam;
  // sky gradient (screen space)
  const sky = ctx.createLinearGradient(0, 0, 0, vh);
  sky.addColorStop(0, '#5ec8f2');
  sky.addColorStop(0.7, '#a9e2ff');
  sky.addColorStop(1, '#d6f2ff');
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, vw, vh);

  // sun (screen-ish, slight parallax)
  const sp = sunSpot(cam, 'playground');
  drawSun(ctx, cam, sp.x, sp.y, sp.r);

  // clouds behind
  cloudLayer(ctx, cam, 0.25, vh * 0.22, 7, 1600, 1.0);
  cloudLayer(ctx, cam, 0.45, vh * 0.34, 5, 1400, 0.7);

  // ground is drawn in world space by the game (see drawGround).
}

// ---------------- Magical Kingdom ----------------
function drawHills(ctx, cam, color, yOff, amp, factor) {
  // Screen-space rolling hills with parallax (drawBackground runs in
  // screen space, so convert world Y to screen Y per column).
  const { vw, vh } = cam;
  const parX = cam.x * factor;
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(-60, vh + 60);
  const step = 48;
  for (let sx = -60; sx <= vw + 60; sx += step) {
    const wx = (sx - vw / 2) / cam.zoom + cam.x;
    const phase = wx + parX;
    const wy = PHYSICS.groundY - yOff
      - Math.sin(phase * 0.0016) * amp
      - Math.sin(phase * 0.004 + 1.3) * amp * 0.4;
    const sy = (wy - cam.y) * cam.zoom + vh / 2;
    ctx.lineTo(sx, sy);
  }
  ctx.lineTo(vw + 60, vh + 60);
  ctx.closePath();
  ctx.fill();
}

function drawKingdom(ctx, cam) {
  const { vw, vh, zoom } = cam;
  const sky = ctx.createLinearGradient(0, 0, 0, vh);
  sky.addColorStop(0, '#8fd0ff');
  sky.addColorStop(0.5, '#c9b6ff');
  sky.addColorStop(1, '#ffe3f3');
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, vw, vh);

  // stars (twinkle in upper sky)
  ctx.save();
  for (let i = 0; i < 26; i++) {
    const sx = (seeded(i * 2.3) * vw);
    const sy = seeded(i * 5.1) * vh * 0.5;
    const tw = 0.4 + 0.6 * Math.abs(Math.sin(performance.now() * 0.001 + i));
    ctx.globalAlpha = tw * 0.8;
    ctx.fillStyle = '#fff';
    ctx.beginPath(); ctx.arc(sx, sy, 1.6 + seeded(i) * 1.6, 0, TAU); ctx.fill();
  }
  ctx.restore();

  // sun / moon glow
  const sp = sunSpot(cam, 'kingdom');
  drawSun(ctx, cam, sp.x, sp.y, sp.r);

  cloudLayer(ctx, cam, 0.25, vh * 0.24, 6, 1700, 0.9);

  // distant mountains
  ctx.save();
  const mPar = cam.x * 0.15;
  const baseY = vh * 0.62;
  ctx.fillStyle = '#b9a7e8';
  ctx.beginPath();
  ctx.moveTo(0, vh);
  for (let x = -100; x <= vw + 100; x += 90) {
    const wx = x + mPar;
    const peak = baseY - 60 - Math.abs(Math.sin(wx * 0.004)) * 90;
    ctx.lineTo(x, peak);
  }
  ctx.lineTo(vw, vh); ctx.closePath(); ctx.fill();
  // snow caps
  ctx.fillStyle = '#efe6ff';
  for (let x = -100; x <= vw + 100; x += 90) {
    const wx = x + mPar;
    const peak = baseY - 60 - Math.abs(Math.sin(wx * 0.004)) * 90;
    ctx.beginPath();
    ctx.moveTo(x, peak + 18); ctx.lineTo(x + 16, peak + 2); ctx.lineTo(x + 32, peak + 18);
    ctx.closePath(); ctx.fill();
  }
  ctx.restore();

  // rolling hills (two layers)
  drawHills(ctx, cam, '#7fce6a', 40, 40, 0.4);
  drawHills(ctx, cam, '#6bc25a', 10, 28, 0.6);

  // faint rainbow
  ctx.save();
  ctx.globalAlpha = 0.35;
  const rcx = vw * 0.5 - cam.x * 0.05 * zoom, rcy = vh * 0.7, rr = Math.min(vw, vh) * 0.5;
  const cols = ['#ff6b6b', '#ff9f43', '#ffd23f', '#6bd968', '#4dabf7', '#b197fc'];
  for (let i = 0; i < cols.length; i++) {
    ctx.strokeStyle = cols[i];
    ctx.lineWidth = 10;
    ctx.beginPath();
    ctx.arc(rcx, rcy, rr - i * 10, Math.PI, TAU);
    ctx.stroke();
  }
  ctx.restore();
}

// Public: draw background in SCREEN space.
export function drawBackground(ctx, cam, envId, night = false) {
  NIGHT = !!night;
  if (envId === 'kingdom') drawKingdom(ctx, cam);
  else drawPlayground(ctx, cam);
  if (night) drawNightSky(ctx, cam, envId);
}

// Deep blue tint, twinkling stars and a moon over the daytime scenery.
function drawNightSky(ctx, cam, envId) {
  const { vw, vh } = cam;
  ctx.fillStyle = 'rgba(14,20,78,0.58)';
  ctx.fillRect(0, 0, vw, vh);
  const t = performance.now() * 0.001;
  ctx.save();
  ctx.fillStyle = '#fff';
  for (let i = 0; i < 70; i++) {
    const sx = seeded(i * 4.7 + 1) * vw;
    const sy = seeded(i * 9.3 + 2) * vh * 0.62;
    ctx.globalAlpha = (0.35 + 0.65 * Math.abs(Math.sin(t * 0.9 + i * 1.7))) * 0.9;
    ctx.beginPath(); ctx.arc(sx, sy, 1 + seeded(i * 1.9) * 1.8, 0, TAU); ctx.fill();
  }
  ctx.restore();
  const m = sunSpot(cam, envId);
  const glow = ctx.createRadialGradient(m.x, m.y, m.r * 0.5, m.x, m.y, m.r * 2.6);
  glow.addColorStop(0, 'rgba(235,240,255,0.5)');
  glow.addColorStop(1, 'rgba(235,240,255,0)');
  ctx.fillStyle = glow;
  ctx.beginPath(); ctx.arc(m.x, m.y, m.r * 2.6, 0, TAU); ctx.fill();
  ctx.fillStyle = '#f6f3e4';
  ctx.beginPath(); ctx.arc(m.x, m.y, m.r, 0, TAU); ctx.fill();
  ctx.fillStyle = 'rgba(190,190,205,0.55)';
  for (const [dx, dy, rr] of [[-0.35, -0.2, 0.2], [0.25, 0.1, 0.26], [-0.1, 0.4, 0.14]]) {
    ctx.beginPath(); ctx.arc(m.x + dx * m.r, m.y + dy * m.r, rr * m.r, 0, TAU); ctx.fill();
  }
}

// Ground drawn in WORLD space (camera transform already applied).
export function drawGround(ctx, cam, envId, night = false) {
  const left = cam.x - cam.vw / (2 * cam.zoom) - 200;
  const right = cam.x + cam.vw / (2 * cam.zoom) + 200;
  const gy = PHYSICS.groundY;
  const bottom = gy + 2000;

  if (envId === 'kingdom') {
    // grass with a soft top highlight
    const g = ctx.createLinearGradient(0, gy, 0, gy + 300);
    g.addColorStop(0, '#7cc95a');
    g.addColorStop(0.15, '#6ab84a');
    g.addColorStop(1, '#4f8f37');
    ctx.fillStyle = g;
    ctx.fillRect(left, gy, right - left, bottom - gy);
    // top grass fringe
    ctx.fillStyle = '#8fd66a';
    ctx.fillRect(left, gy - 6, right - left, 10);
  } else {
    const g = ctx.createLinearGradient(0, gy, 0, gy + 300);
    g.addColorStop(0, '#8fd66a');
    g.addColorStop(0.15, '#7cc95a');
    g.addColorStop(1, '#5aa841');
    ctx.fillStyle = g;
    ctx.fillRect(left, gy, right - left, bottom - gy);
    ctx.fillStyle = '#9ee07a';
    ctx.fillRect(left, gy - 6, right - left, 10);
  }

  // little grass tufts / flowers for texture
  const startI = Math.floor(left / 90);
  const endI = Math.ceil(right / 90);
  for (let i = startI; i <= endI; i++) {
    const x = i * 90 + seeded(i) * 40;
    if (envId === 'kingdom') {
      if (seeded(i * 3.3) > 0.6) {
        ctx.fillStyle = ['#ff8fb1', '#ffd23f', '#b197fc', '#ff6b6b'][i % 4 & 3];
        ctx.beginPath(); ctx.arc(x, gy - 8, 4, 0, TAU); ctx.fill();
      }
    } else {
      ctx.strokeStyle = 'rgba(90,168,65,0.55)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(x, gy); ctx.lineTo(x - 3, gy - 9);
      ctx.moveTo(x, gy); ctx.lineTo(x + 3, gy - 8);
      ctx.stroke();
    }
  }

  if (night) {
    ctx.fillStyle = 'rgba(14,20,78,0.42)';
    ctx.fillRect(left, gy - 10, right - left, bottom - gy + 10);
  }
}