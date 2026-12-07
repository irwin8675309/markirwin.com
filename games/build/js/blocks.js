// ============================================================
// Build — blocks.js
// Catalogue of building pieces + Matter body factory + renderer.
// Rendering is driven by each body's real vertices so the art
// always matches the physics shape exactly.
// ============================================================
import Matter from './matter.js';
import { PHYSICS, PALETTE } from './config.js';
import { shade, rgba, roundRect, TAU } from './utils.js';

const { Bodies, Body, Composite } = Matter;

// ---- shape helpers (local coords, roughly centred on 0,0) ----
function triVerts(w, h) {
  return [ { x: -w / 2, y: h / 2 }, { x: w / 2, y: h / 2 }, { x: 0, y: -h / 2 } ];
}
function rampVerts(w, h) {
  return [ { x: -w / 2, y: h / 2 }, { x: w / 2, y: h / 2 }, { x: w / 2, y: -h / 2 } ];
}
function halfCircleVerts(r, seg = 14) {
  const v = [];
  for (let i = 0; i <= seg; i++) {
    const a = Math.PI * (i / seg); // 0..PI
    v.push({ x: Math.cos(a) * r, y: -Math.sin(a) * r });
  }
  return v; // flat base auto-closed between last and first
}
function trapVerts(wb, wt, h) {
  return [
    { x: -wb / 2, y: h / 2 }, { x: wb / 2, y: h / 2 },
    { x: wt / 2, y: -h / 2 }, { x: -wt / 2, y: -h / 2 },
  ];
}
function hexVerts(r) {
  const v = [];
  for (let i = 0; i < 6; i++) {
    const a = (Math.PI / 3) * i - Math.PI / 2;
    v.push({ x: Math.cos(a) * r, y: Math.sin(a) * r });
  }
  return v;
}

// ---- catalogue ------------------------------------------------
// shape: {type:'rect',w,h,r} | {type:'circle',r}
//      | {type:'poly',verts} | {type:'compound',parts:[{x,y,w,h,r}]}
export const BLOCKS = [
  // Squares
  { id: 'sq-s',  name: 'Small Square',  cat: 'squares',    color: 'red',      shape: { type: 'rect', w: 46, h: 46, r: 8 } },
  { id: 'sq-m',  name: 'Square',        cat: 'squares',    color: 'yellow',   shape: { type: 'rect', w: 70, h: 70, r: 10 } },
  { id: 'sq-l',  name: 'Big Square',    cat: 'squares',    color: 'blue',     shape: { type: 'rect', w: 100, h: 100, r: 14 } },
  { id: 'sq-xl', name: 'Huge Square',   cat: 'squares',    color: 'green',    shape: { type: 'rect', w: 132, h: 132, r: 16 } },
  // Rectangles
  { id: 'rc-s',  name: 'Small Brick',   cat: 'rectangles',color: 'orange',   shape: { type: 'rect', w: 84, h: 40, r: 7 } },
  { id: 'rc-m',  name: 'Brick',         cat: 'rectangles',color: 'purple',   shape: { type: 'rect', w: 124, h: 50, r: 8 } },
  { id: 'rc-l',  name: 'Long Brick',    cat: 'rectangles',color: 'turquoise',shape: { type: 'rect', w: 184, h: 46, r: 8 } },
  { id: 'rc-w',  name: 'Wide Brick',    cat: 'rectangles',color: 'pink',     shape: { type: 'rect', w: 150, h: 82, r: 10 } },
  { id: 'rc-t',  name: 'Tall Brick',    cat: 'rectangles',color: 'brown',    shape: { type: 'rect', w: 46, h: 128, r: 8 } },
  // Triangles
  { id: 'tr-s',  name: 'Small Triangle',cat: 'triangles', color: 'green',    shape: { type: 'poly', verts: triVerts(70, 62) } },
  { id: 'tr-l',  name: 'Big Triangle',  cat: 'triangles', color: 'red',      shape: { type: 'poly', verts: triVerts(120, 104) } },
  { id: 'ramp',  name: 'Ramp',          cat: 'triangles', color: 'blue',     shape: { type: 'poly', verts: rampVerts(170, 90) } },
  { id: 'roof',  name: 'Roof',          cat: 'triangles', color: 'purple',   shape: { type: 'poly', verts: triVerts(190, 96) } },
  // Round
  { id: 'ci-s',  name: 'Small Circle',  cat: 'round',     color: 'yellow',   shape: { type: 'circle', r: 26 } },
  { id: 'cyl-s', name: 'Small Cylinder',cat: 'round',     color: 'orange',   shape: { type: 'circle', r: 32 } },
  { id: 'cyl-l', name: 'Big Cylinder',  cat: 'round',     color: 'turquoise',shape: { type: 'circle', r: 50 } },
  { id: 'ball-b', name: 'Bouncy Ball',  cat: 'round',     color: 'red',      shape: { type: 'circle', r: 38 },
    physics: { restitution: 0.82, friction: 0.25, frictionAir: 0.004 } },
  { id: 'wreck', name: 'Wrecking Ball', cat: 'round',     color: 'brown',    shape: { type: 'circle', r: 62 },
    physics: { density: 0.012, restitution: 0.18, friction: 0.4 } },
  { id: 'half',  name: 'Half Circle',   cat: 'round',     color: 'pink',     shape: { type: 'poly', verts: halfCircleVerts(52) } },
  // Special
  { id: 'arch',  name: 'Arch',          cat: 'special',   color: 'brown',    shape: { type: 'compound', parts: [
      { x: -58, y: 0, w: 30, h: 110, r: 6 },
      { x: 58,  y: 0, w: 30, h: 110, r: 6 },
      { x: 0,   y: -44, w: 146, h: 30, r: 6 },
  ] } },
  { id: 'beam-s',name: 'Short Beam',    cat: 'special',   color: 'red',      shape: { type: 'rect', w: 116, h: 30, r: 6 } },
  { id: 'beam-l',name: 'Long Beam',     cat: 'special',   color: 'blue',     shape: { type: 'rect', w: 210, h: 30, r: 6 } },
  { id: 'found', name: 'Foundation',    cat: 'special',   color: 'brown',    shape: { type: 'rect', w: 270, h: 42, r: 8 } },
  { id: 'plat-s',name: 'Small Platform',cat: 'special',   color: 'green',    shape: { type: 'rect', w: 124, h: 28, r: 6 } },
  { id: 'plat-n',name: 'Narrow Platform',cat:'special',   color: 'purple',   shape: { type: 'rect', w: 168, h: 22, r: 5 } },
  { id: 'col-t', name: 'Tall Column',   cat: 'special',   color: 'yellow',   shape: { type: 'rect', w: 42, h: 168, r: 8 } },
  { id: 'col-s', name: 'Short Column',  cat: 'special',   color: 'orange',   shape: { type: 'rect', w: 46, h: 92, r: 8 } },
  { id: 'trap',  name: 'Trapezoid',     cat: 'special',   color: 'turquoise',shape: { type: 'poly', verts: trapVerts(130, 80, 78) } },
  { id: 'hex',   name: 'Hexagon',       cat: 'special',   color: 'pink',     shape: { type: 'poly', verts: hexVerts(58) } },
];

export const BLOCK_BY_ID = Object.fromEntries(BLOCKS.map(b => [b.id, b]));

export const BLOCK_CATEGORIES = [
  { id: 'squares',    label: 'Squares' },
  { id: 'rectangles', label: 'Bricks' },
  { id: 'triangles', label: 'Triangles' },
  { id: 'round',      label: 'Round' },
  { id: 'special',    label: 'Special' },
];

// ---- body factory --------------------------------------------
export function createBlockBody(def, x, y, colorHex) {
  const base = {
    friction: PHYSICS.friction,
    frictionStatic: PHYSICS.frictionStatic,
    restitution: PHYSICS.restitution,
    frictionAir: PHYSICS.frictionAir,
    density: PHYSICS.density,
    slop: 0.02,
    ...(def.physics || {}), // some pieces (balls) are bouncier or heavier
  };
  const s = def.shape;
  let body;
  if (s.type === 'rect') {
    body = Bodies.rectangle(x, y, s.w, s.h, {
      ...base, chamfer: { radius: s.r || 4 },
    });
  } else if (s.type === 'circle') {
    body = Bodies.circle(x, y, s.r, base, 24);
  } else if (s.type === 'poly') {
    body = Bodies.fromVertices(x, y, [s.verts], base, true);
  } else if (s.type === 'compound') {
    const parts = s.parts.map(p =>
      Bodies.rectangle(x + p.x, y + p.y, p.w, p.h, {
        ...base, chamfer: { radius: p.r || 4 },
      })
    );
    body = Body.create({ ...base, parts });
  }
  body.plugin = { blockId: def.id, color: colorHex || PALETTE[def.color] };
  return body;
}

// ---- renderer -------------------------------------------------
// Draw one physics body in world space (caller sets camera transform).
export function drawBlock(ctx, body) {
  const color = (body.plugin && body.plugin.color) || '#cccccc';
  const parts = body.parts.length > 1 ? body.parts.slice(1) : [body];
  const top = shade(color, 26);
  const bot = shade(color, -18);
  const edge = shade(color, -32);

  for (const part of parts) {
    const b = part.bounds;
    const grad = ctx.createLinearGradient(0, b.min.y, 0, b.max.y);
    grad.addColorStop(0, top);
    grad.addColorStop(1, bot);

    ctx.beginPath();
    if (part.circleRadius) {
      ctx.arc(part.position.x, part.position.y, part.circleRadius, 0, TAU);
    } else {
      const v = part.vertices;
      ctx.moveTo(v[0].x, v[0].y);
      for (let i = 1; i < v.length; i++) ctx.lineTo(v[i].x, v[i].y);
      ctx.closePath();
    }
    ctx.fillStyle = grad;
    ctx.lineJoin = 'round';
    ctx.lineWidth = 4;
    ctx.strokeStyle = edge;
    ctx.fill();
    ctx.stroke();

    // glossy highlight
    ctx.save();
    ctx.clip();
    ctx.globalAlpha = 0.28;
    ctx.fillStyle = '#ffffff';
    const hw = (b.max.x - b.min.x) * 0.5;
    ctx.beginPath();
    ctx.ellipse(part.position.x, b.min.y + (b.max.y - b.min.y) * 0.28,
      hw * 0.7, (b.max.y - b.min.y) * 0.16, 0, 0, TAU);
    ctx.fill();
    ctx.restore();
    ctx.globalAlpha = 1;
  }
}

// Draw a block shape at world coords (no physics body) — used for the
// translucent drag preview. (x,y) is the centre; rotation in radians.
export function drawBlockShape(ctx, def, x, y, colorHex, rotation = 0, alpha = 0.6) {
  const color = colorHex || PALETTE[def.color];
  const s = def.shape;
  const top = shade(color, 26), bot = shade(color, -18), edge = shade(color, -32);
  let w, h;
  if (s.type === 'rect') { w = s.w; h = s.h; }
  else if (s.type === 'circle') { w = h = s.r * 2; }
  else if (s.type === 'poly') {
    const xs = s.verts.map(v => v.x), ys = s.verts.map(v => v.y);
    w = Math.max(...xs) - Math.min(...xs); h = Math.max(...ys) - Math.min(...ys);
  } else {
    const minx = Math.min(...s.parts.map(p => p.x - p.w / 2));
    const maxx = Math.max(...s.parts.map(p => p.x + p.w / 2));
    const miny = Math.min(...s.parts.map(p => p.y - p.h / 2));
    const maxy = Math.max(...s.parts.map(p => p.y + p.h / 2));
    w = maxx - minx; h = maxy - miny;
  }
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.translate(x, y);
  ctx.rotate(rotation);
  const grad = ctx.createLinearGradient(0, -h / 2, 0, h / 2);
  grad.addColorStop(0, top); grad.addColorStop(1, bot);
  ctx.lineJoin = 'round'; ctx.lineWidth = 4; ctx.strokeStyle = edge;
  const paint = () => { ctx.fillStyle = grad; ctx.fill(); ctx.stroke(); };
  if (s.type === 'rect') { roundRect(ctx, -s.w / 2, -s.h / 2, s.w, s.h, s.r || 4); paint(); }
  else if (s.type === 'circle') { ctx.beginPath(); ctx.arc(0, 0, s.r, 0, TAU); paint(); }
  else if (s.type === 'poly') {
    ctx.beginPath(); ctx.moveTo(s.verts[0].x, s.verts[0].y);
    for (let i = 1; i < s.verts.length; i++) ctx.lineTo(s.verts[i].x, s.verts[i].y);
    ctx.closePath(); paint();
  } else {
    for (const p of s.parts) { roundRect(ctx, p.x - p.w / 2, p.y - p.h / 2, p.w, p.h, p.r || 4); paint(); }
  }
  ctx.restore();
  ctx.globalAlpha = 1;
}

// Draw a block preview into a small canvas (for the tray).
export function renderBlockPreview(def, size = 60) {
  const c = document.createElement('canvas');
  c.width = size; c.height = size;
  const ctx = c.getContext('2d');
  const color = PALETTE[def.color];
  // compute local bounds
  const s = def.shape;
  let w, h;
  if (s.type === 'rect') { w = s.w; h = s.h; }
  else if (s.type === 'circle') { w = h = s.r * 2; }
  else if (s.type === 'poly') {
    const xs = s.verts.map(v => v.x), ys = s.verts.map(v => v.y);
    w = Math.max(...xs) - Math.min(...xs);
    h = Math.max(...ys) - Math.min(...ys);
  } else {
    const xs = s.parts.map(p => p.x), ys = s.parts.map(p => p.y);
    const minx = Math.min(...s.parts.map(p => p.x - p.w / 2));
    const maxx = Math.max(...s.parts.map(p => p.x + p.w / 2));
    const miny = Math.min(...s.parts.map(p => p.y - p.h / 2));
    const maxy = Math.max(...s.parts.map(p => p.y + p.h / 2));
    w = maxx - minx; h = maxy - miny;
  }
  const scale = Math.min((size - 12) / w, (size - 12) / h);
  ctx.translate(size / 2, size / 2);
  ctx.scale(scale, scale);

  const top = shade(color, 26), bot = shade(color, -18), edge = shade(color, -32);
  const grad = ctx.createLinearGradient(0, -h / 2, 0, h / 2);
  grad.addColorStop(0, top); grad.addColorStop(1, bot);
  ctx.lineJoin = 'round'; ctx.lineWidth = 5 / scale; ctx.strokeStyle = edge;

  const paint = () => { ctx.fillStyle = grad; ctx.fill(); ctx.stroke(); };

  if (s.type === 'rect') {
    roundRect(ctx, -s.w / 2, -s.h / 2, s.w, s.h, s.r || 4); paint();
  } else if (s.type === 'circle') {
    ctx.beginPath(); ctx.arc(0, 0, s.r, 0, TAU); paint();
  } else if (s.type === 'poly') {
    ctx.beginPath(); ctx.moveTo(s.verts[0].x, s.verts[0].y);
    for (let i = 1; i < s.verts.length; i++) ctx.lineTo(s.verts[i].x, s.verts[i].y);
    ctx.closePath(); paint();
  } else {
    for (const p of s.parts) {
      roundRect(ctx, p.x - p.w / 2, p.y - p.h / 2, p.w, p.h, p.r || 4); paint();
    }
  }
  return c;
}