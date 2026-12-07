// ============================================================
// Build — game.js
// Central game object: owns the canvas, the loop, the world
// state (blocks + decorations), selection, effects and glue.
// Rendering and physics are kept separate; this ties them plus
// input results together.
// ============================================================
import Matter from './matter.js';
import { PHYSICS, CAMERA, PALETTE } from './config.js';
import { clamp, uid, pointInPoly, makeThumb, rand, TAU } from './utils.js';
import { PhysicsWorld } from './physics.js';
import { Camera } from './camera.js';
import { UndoStack } from './undo.js';
import { createBlockBody, drawBlock, drawBlockShape, BLOCK_BY_ID } from './blocks.js';
import { drawDecoration, DECOR_BY_ID, decoBounds } from './decorations.js';
import { drawBackground, drawGround, sunSpot } from './environments.js';
import { sound } from './sound.js';

const { Body, Sleeping } = Matter;

export class Game {
  constructor(canvas, decorImages) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.decorImages = decorImages; // Map id -> Image
    this.physics = new PhysicsWorld();
    this.camera = new Camera();
    this.undo = new UndoStack(60);

    this.env = 'playground';
    this.blocks = new Map();     // id -> {id, defId, body, color}
    this.decos = new Map();      // id -> {id, defId, x, y, scale, rotation}
    this.selected = null;        // {kind, id}
    this.ghost = null;           // {defId, color, x, y} while spawning
    this.particles = [];
    this.night = false;
    this.snapEnabled = true;
    this._lastInput = performance.now();
    this._wakeTimer = null;
    this.running = false;
    this._last = 0;
    this._sparkleTimer = 0;
    this._challengeTimer = 0;
    this.onChallengeWorld = null; // callback(world) each ~0.5s

    this.dpr = 1;
    this._bindPhysics();
    this._resize();
  }

  _bindPhysics() {
    this.physics.onCollision = (strength, x, y) => {
      sound.collision(strength);
      if (strength > 3) this._dust(x, y, strength);
      if (strength > 9 && this.env === 'kingdom') this._sparkle(x, y, 3);
    };
  }

  // ---------- sizing ----------
  _resize() {
    const w = this.canvas.clientWidth || window.innerWidth;
    const h = this.canvas.clientHeight || window.innerHeight;
    this.dpr = Math.min(window.devicePixelRatio || 1, 2.5);
    this.canvas.width = Math.round(w * this.dpr);
    this.canvas.height = Math.round(h * this.dpr);
    this.camera.resize(w, h);
  }

  resize() { this._resize(); }

  // ---------- lifecycle ----------
  start() {
    if (this.running) return;
    this.running = true;
    this._last = performance.now();
    requestAnimationFrame(this._loop);
  }
  stop() { this.running = false; }

  // Call when anything might have changed (input, edits, loading) so the
  // game leaves its low-power mode straight away.
  poke() {
    this._lastInput = performance.now();
    if (this._wakeTimer) {
      clearTimeout(this._wakeTimer);
      this._wakeTimer = null;
      requestAnimationFrame(this._loop);
    }
  }

  // "Calm" = nothing is moving, animating or being touched. The game then
  // redraws about 9 times a second instead of 60, which saves battery.
  _isCalm(now) {
    if (now - this._lastInput < 1500) return false;
    if (this.particles.length || this.ghost || this._dragBefore) return false;
    for (const o of this.blocks.values()) {
      if (!o.body.isStatic && !o.body.isSleeping) return false;
    }
    return true;
  }

  _loop = (now) => {
    if (!this.running) return;
    if (this._isCalm(now) && now - this._last < 90) {
      this._wakeTimer = setTimeout(() => { this._wakeTimer = null; requestAnimationFrame(this._loop); }, 100);
      return;
    }
    let dt = now - this._last;
    this._last = now;
    if (dt > 100) dt = 100;
    this.physics.update(dt);
    this._updateEffects(dt);
    this._ambient(dt);
    this.render();
    this._maybeChallenge(dt);
    this._notifySelection();
    requestAnimationFrame(this._loop);
  };

  // ---------- environment ----------
  setEnvironment(env) {
    this.poke();
    this.env = env;
    if (env === 'kingdom') this._sparkleBurst();
  }

  // ---------- object creation ----------
  addBlock(defId, wx, wy, colorKey, record = true, avoidOverlap = false, angle = 0) {
    this.poke();
    const def = BLOCK_BY_ID[defId];
    if (!def) return null;
    const color = colorKey ? colorKey : def.color;
    const hex = PALETTE[color] || null;
    const body = createBlockBody(def, wx, wy, hex || undefined);
    if (angle) Body.setAngle(body, angle);
    // New pieces never appear inside other pieces (that makes them pop out
    // violently): lift the piece until it has clear space.
    if (avoidOverlap) {
      this._snapBody(body, true);
      const others = this.physics.allBodies();
      for (let i = 0; i < 80 && Matter.Query.collides(body, others).length; i++) {
        Body.translate(body, { x: 0, y: -24 });
      }
      wx = body.position.x; wy = body.position.y;
    }
    this.physics.add(body);
    const id = uid();
    const obj = { id, defId, body, color };
    this.blocks.set(id, obj);
    this.selected = { kind: 'block', id };
    sound.place();
    this._dust(wx, wy + 10, 4);
    if (record) {
      const self = this;
      this.undo.push({
        undo() { self._removeBlockSilent(id); self.selected = null; },
        redo() {
          const b = createBlockBody(def, wx, wy, hex || undefined);
          if (angle) Body.setAngle(b, angle);
          self.physics.add(b);
          self.blocks.set(id, { id, defId, body: b, color });
          self.selected = { kind: 'block', id };
        },
      });
    }
    return obj;
  }

  _removeBlockSilent(id) {
    const o = this.blocks.get(id);
    if (!o) return;
    const area = { min: { ...o.body.bounds.min }, max: { ...o.body.bounds.max } };
    this.physics.remove(o.body);
    this.blocks.delete(id);
    if (this.selected && this.selected.id === id) this.selected = null;
    this.physics.wakeNear(area); // anything that was resting on it should fall
  }

  // Drop a piece into the middle of what the child is looking at
  // (used for a simple tap on a tray item).
  dropBlockInView(defId, colorKey) {
    const p = this.camera.screenToWorld(this.camera.vw / 2 + rand(-30, 30), this.camera.vh * 0.28);
    return this.addBlock(defId, p.x, p.y, colorKey, true, true);
  }
  dropDecoInView(defId) {
    const def = DECOR_BY_ID[defId];
    if (!def) return null;
    const x = this.camera.screenToWorld(this.camera.vw / 2 + rand(-60, 60), 0).x;
    // sky things float up high; everything else stands on the ground
    const y = def.cat === 'sky'
      ? this.camera.screenToWorld(0, this.camera.vh * 0.3).y
      : PHYSICS.groundY;
    return this.addDeco(defId, x, y);
  }

  // ---------- day / night ----------
  setNight(on) {
    this.night = !!on;
    this.poke();
    if (this.onNightChange) this.onNightChange(this.night);
  }
  toggleNight() { this.setNight(!this.night); sound.tap(); }
  // Is this screen point on the sun / moon?
  sunHit(sx, sy) {
    const s = sunSpot(this.camera, this.env);
    return Math.hypot(sx - s.x, sy - s.y) <= s.r * 1.35;
  }

  // ---------- sticky edges ----------
  // Nudge a (not yet moving) piece so its edges line up with nearby pieces.
  // `falling` = a new piece about to drop: only line it up sideways with the
  // piece it will land on.
  _snapBody(body, falling = false) {
    if (!this.snapEnabled) return;
    const q = Math.PI / 2;
    const rem = ((body.angle % q) + q) % q;
    if (rem > 0.05 && rem < q - 0.05) return; // only upright / sideways pieces
    const T = 26 / this.camera.zoom;
    const b = body.bounds;
    const near = (d) => Math.abs(d) < T;
    const pick = (cur, d) => (cur === null || Math.abs(d) < Math.abs(cur)) ? d : cur;
    const others = this.physics.allBodies().filter(o =>
      o !== body && o.label !== 'ground' && o.label !== 'wall');
    let dx = null, dy = null, below = null, belowGap = Infinity;
    for (const o of others) {
      const ob = o.bounds;
      const hOver = Math.min(b.max.x, ob.max.x) - Math.max(b.min.x, ob.min.x);
      const vOver = Math.min(b.max.y, ob.max.y) - Math.max(b.min.y, ob.min.y);
      const gap = ob.min.y - b.max.y; // > 0: it is below me
      if (falling) {
        if (gap >= -4 && gap < belowGap && hOver > -T) { belowGap = gap; below = ob; }
        continue;
      }
      if (vOver > 8) { // side by side: close the gap
        const l = ob.max.x - b.min.x, r = ob.min.x - b.max.x;
        if (near(l)) dx = pick(dx, l);
        if (near(r)) dx = pick(dx, r);
      }
      if (hOver > -T && near(gap)) { // sitting on top of it
        dy = pick(dy, gap);
        if (!below || Math.abs(gap) < Math.abs(below.min.y - b.max.y)) below = ob;
      }
    }
    if (below) { // line up with the piece underneath: centres first, then edges
      let ax = null;
      for (const c of [(below.min.x + below.max.x) / 2 - (b.min.x + b.max.x) / 2,
                       below.min.x - b.min.x, below.max.x - b.max.x]) {
        if (near(c)) ax = pick(ax, c);
      }
      if (ax !== null) dx = ax;
    }
    const mx = dx !== null && near(dx) ? dx : 0;
    const my = (!falling && dy !== null && near(dy)) ? dy : 0;
    if (!mx && !my) return;
    Body.translate(body, { x: mx, y: my });
    // never snap into another piece
    const hits = Matter.Query.collides(body, others);
    if (hits.some(h => (h.depth || (h.collision && h.collision.depth) || 0) > 1.5)) {
      Body.translate(body, { x: -mx, y: -my });
    }
  }

  // Make a copy of the selected piece next to it (undoable).
  duplicateSelected() {
    const sel = this.getSelected();
    if (!sel) return;
    if (this.selected.kind === 'block') {
      const b = sel.body;
      const w = b.bounds.max.x - b.bounds.min.x;
      this.addBlock(sel.defId, b.position.x + w * 0.6 + 12, b.position.y - 30, sel.color, true, true, b.angle);
    } else {
      const o = this.addDeco(sel.defId, sel.x + 70, sel.y);
      if (o) { o.scale = sel.scale; o.rotation = sel.rotation; }
    }
  }

  // Change the colour of the selected block (undoable).
  recolorSelected(colorKey) {
    this.poke();
    if (!this.selected || this.selected.kind !== 'block') return;
    const o = this.blocks.get(this.selected.id);
    if (!o || !PALETTE[colorKey] || o.color === colorKey) return;
    const before = o.color, id = o.id, self = this;
    const apply = (key) => {
      const b = self.blocks.get(id);
      if (!b) return;
      b.color = key;
      b.body.plugin = { ...(b.body.plugin || {}), color: PALETTE[key] };
    };
    apply(colorKey);
    sound.place();
    this.undo.push({ undo() { apply(before); }, redo() { apply(colorKey); } });
  }

  addDeco(defId, wx, wy, record = true) {
    this.poke();
    const def = DECOR_BY_ID[defId];
    if (!def) return null;
    const id = uid();
    const obj = { id, defId, x: wx, y: wy, scale: 1, rotation: 0 };
    this.decos.set(id, obj);
    this.selected = { kind: 'deco', id };
    sound.place();
    if (record) {
      const self = this;
      this.undo.push({
        undo() { self.decos.delete(id); if (self.selected && self.selected.id === id) self.selected = null; },
        redo() { self.decos.set(id, { ...obj }); self.selected = { kind: 'deco', id }; },
      });
    }
    return obj;
  }

  // ---------- picking ----------
  pickBlock(wx, wy) {
    let hit = null;
    // topmost = last added; iterate reverse insertion order
    const arr = [...this.blocks.values()];
    for (let i = arr.length - 1; i >= 0; i--) {
      const o = arr[i];
      const b = o.body;
      if (b.circleRadius) {
        const dx = wx - b.position.x, dy = wy - b.position.y;
        if (dx * dx + dy * dy <= (b.circleRadius + 6) * (b.circleRadius + 6)) { hit = o; break; }
      } else if (b.parts.length > 1) {
        for (const p of b.parts.slice(1)) {
          if (pointInPoly(wx, wy, p.vertices)) { hit = o; break; }
        }
        if (hit) break;
      } else if (pointInPoly(wx, wy, b.vertices)) { hit = o; break; }
    }
    return hit;
  }

  pickDeco(wx, wy) {
    let hit = null;
    const arr = [...this.decos.values()];
    for (let i = arr.length - 1; i >= 0; i--) {
      const o = arr[i];
      const img = this.decorImages.get(o.defId);
      if (!img) continue;
      const bb = decoBounds(o, img);
      if (wx >= bb.x - bb.w / 2 && wx <= bb.x + bb.w / 2 &&
          wy >= bb.y - bb.h && wy <= bb.y + 8) { hit = o; break; }
    }
    return hit;
  }

  selectAt(wx, wy) {
    const b = this.pickBlock(wx, wy);
    if (b) { this.selected = { kind: 'block', id: b.id }; return b; }
    const d = this.pickDeco(wx, wy);
    if (d) { this.selected = { kind: 'deco', id: d.id }; return d; }
    this.selected = null;
    return null;
  }

  getSelected() {
    if (!this.selected) return null;
    if (this.selected.kind === 'block') return this.blocks.get(this.selected.id) || null;
    return this.decos.get(this.selected.id) || null;
  }

  clearSelection() { this.selected = null; }

  // ---------- drag existing ----------
  beginDrag(wx, wy) {
    const sel = this.getSelected();
    if (!sel) return false;
    if (this.selected.kind === 'block') {
      this._dragOffset = { x: sel.body.position.x - wx, y: sel.body.position.y - wy };
      this._dragBefore = { x: sel.body.position.x, y: sel.body.position.y, a: sel.body.angle };
      this.physics.setStatic(sel.body, true);
      Sleeping.set(sel.body, false);
      this.physics.wakeNear(sel.body.bounds); // blocks resting on this one must notice when it moves away
    } else {
      this._dragOffset = { x: sel.x - wx, y: sel.y - wy };
      this._dragBefore = { x: sel.x, y: sel.y, r: sel.rotation };
    }
    return true;
  }

  dragTo(wx, wy) {
    const sel = this.getSelected();
    if (!sel) return;
    const nx = wx + this._dragOffset.x;
    const ny = wy + this._dragOffset.y;
    if (this.selected.kind === 'block') {
      Body.setPosition(sel.body, { x: nx, y: ny });
      Body.setVelocity(sel.body, { x: 0, y: 0 });
    } else {
      sel.x = nx; sel.y = ny;
    }
  }

  endDrag() {
    const sel = this.getSelected();
    if (!sel || !this._dragBefore) { this._dragBefore = null; return; }
    const before = this._dragBefore;
    this._dragBefore = null;
    if (this.selected.kind === 'block') {
      this._snapBody(sel.body, false);
      this.physics.setStatic(sel.body, false);
      this.physics.wakeNear(sel.body.bounds);
      const after = { x: sel.body.position.x, y: sel.body.position.y, a: sel.body.angle };
      if (Math.abs(after.x - before.x) > 1 || Math.abs(after.y - before.y) > 1 || Math.abs(after.a - before.a) > 0.01) {
        this._recordTransform(sel, before, after);
      }
    } else {
      if (Math.abs(sel.x - before.x) > 1 || Math.abs(sel.y - before.y) > 1) {
        this._recordDecoTransform(sel, before);
      }
    }
  }

  _recordTransform(sel, before, after) {
    const id = sel.id, self = this;
    const apply = (t) => {
      const o = self.blocks.get(id);
      if (!o) return;
      const old = { min: { ...o.body.bounds.min }, max: { ...o.body.bounds.max } };
      Body.setPosition(o.body, { x: t.x, y: t.y });
      Body.setAngle(o.body, t.a);
      self.physics.wakeNear(old);
      Body.setVelocity(o.body, { x: 0, y: 0 });
      Body.setAngularVelocity(o.body, 0);
      Sleeping.set(o.body, false);
    };
    this.undo.push({
      undo() { apply(before); },
      redo() { apply(after); },
    });
  }

  // `before` may hold any of x, y, r (rotation) and scale; only those are restored.
  _recordDecoTransform(sel, before) {
    const id = sel.id, self = this;
    const after = { x: sel.x, y: sel.y, rotation: sel.rotation, scale: sel.scale };
    const prev = {};
    if (before.x != null) { prev.x = before.x; prev.y = before.y; }
    if (before.r != null) prev.rotation = before.r;
    if (before.rotation != null) prev.rotation = before.rotation;
    if (before.scale != null) prev.scale = before.scale;
    this.undo.push({
      undo() { const o = self.decos.get(id); if (o) Object.assign(o, prev); },
      redo() { const o = self.decos.get(id); if (o) Object.assign(o, after); },
    });
  }

  // ---------- rotate / delete selected ----------
  rotateSelected(dir = 1) {
    const sel = this.getSelected();
    if (!sel) return;
    const step = Math.PI / 4; // 45 degrees per tap
    if (this.selected.kind === 'block') {
      const before = sel.body.angle;
      const after = before + step * dir;
      Body.setAngle(sel.body, after);
      Body.setAngularVelocity(sel.body, 0);
      Sleeping.set(sel.body, false);
      const id = sel.id, self = this;
      this.undo.push({
        undo() { const o = self.blocks.get(id); if (o) { Body.setAngle(o.body, before); Sleeping.set(o.body, false); } },
        redo() { const o = self.blocks.get(id); if (o) { Body.setAngle(o.body, after); Sleeping.set(o.body, false); } },
      });
    } else {
      const before = { r: sel.rotation };
      sel.rotation += step * dir;
      this._recordDecoTransform(sel, before);
    }
    sound.rotate();
  }

  deleteSelected() {
    this.poke();
    const sel = this.getSelected();
    if (!sel) return;
    if (this.selected.kind === 'block') {
      const id = sel.id, defId = sel.defId, color = sel.color;
      const pos = { x: sel.body.position.x, y: sel.body.position.y, a: sel.body.angle };
      this._removeBlockSilent(id);
      sound.tap();
      const self = this;
      this.undo.push({
        undo() {
          const b = createBlockBody(BLOCK_BY_ID[defId], pos.x, pos.y);
          Body.setAngle(b, pos.a); // restore the rotation it had when deleted
          // preserve colour
          b.plugin = { blockId: defId, color: PALETTE[color] || undefined };
          self.physics.add(b);
          self.blocks.set(id, { id, defId, body: b, color });
          self.selected = { kind: 'block', id };
        },
        redo() { self._removeBlockSilent(id); self.selected = null; },
      });
    } else {
      const id = sel.id;
      const copy = { ...sel };
      this.decos.delete(id);
      this.selected = null;
      sound.tap();
      const self = this;
      this.undo.push({
        undo() { self.decos.set(id, { ...copy }); self.selected = { kind: 'deco', id }; },
        redo() { self.decos.delete(id); self.selected = null; },
      });
    }
  }

  // ---------- pinch-to-resize the selected decoration ----------
  // Starts only if the pinch is on top of the selected decoration; otherwise
  // the pinch zooms the camera as usual.
  beginResize(wx, wy) {
    if (!this.selected || this.selected.kind !== 'deco') return false;
    const sel = this.getSelected();
    const img = sel && this.decorImages.get(sel.defId);
    if (!img) return false;
    const bb = decoBounds(sel, img), pad = 60;
    if (wx < bb.x - bb.w / 2 - pad || wx > bb.x + bb.w / 2 + pad ||
        wy < bb.y - bb.h - pad || wy > bb.y + pad) return false;
    this._scaleBefore = sel.scale || 1;
    return true;
  }
  resizeTo(factor) {
    const sel = this.getSelected();
    if (!sel || this._scaleBefore == null) return;
    sel.scale = clamp(this._scaleBefore * factor, 0.4, 3);
  }
  endResize() {
    const sel = this.getSelected();
    if (sel && this._scaleBefore != null && Math.abs(sel.scale - this._scaleBefore) > 0.01) {
      this._recordDecoTransform(sel, { scale: this._scaleBefore });
    }
    this._scaleBefore = null;
  }

  // ---------- picture (for sharing) ----------
  // Renders one clean frame (no selection outline) and hands back a PNG blob.
  pictureBlob() {
    return new Promise((resolve) => {
      const keep = this.selected, ghost = this.ghost;
      this.selected = null; this.ghost = null;
      this.render();
      this.canvas.toBlob((blob) => resolve(blob), 'image/png');
      this.selected = keep; this.ghost = ghost;
    });
  }

  // ---------- twist (two-finger) rotation of the selected object ----------
  beginTwist() {
    const sel = this.getSelected();
    if (!sel) return false;
    this._twistBefore = this.selected.kind === 'block' ? sel.body.angle : sel.rotation;
    return true;
  }
  twistTo(delta) {
    const sel = this.getSelected();
    if (!sel || this._twistBefore == null) return;
    if (this.selected.kind === 'block') {
      Body.setAngle(sel.body, this._twistBefore + delta);
      Body.setAngularVelocity(sel.body, 0);
      Sleeping.set(sel.body, false);
    } else {
      sel.rotation = this._twistBefore + delta;
    }
  }
  endTwist() {
    const sel = this.getSelected();
    if (sel && this._twistBefore != null) {
      if (this.selected.kind === 'block') {
        const before = this._twistBefore, after = sel.body.angle, id = sel.id, self = this;
        if (Math.abs(after - before) > 0.01) {
          this.undo.push({
            undo() { const o = self.blocks.get(id); if (o) { Body.setAngle(o.body, before); Sleeping.set(o.body, false); } },
            redo() { const o = self.blocks.get(id); if (o) { Body.setAngle(o.body, after); Sleeping.set(o.body, false); } },
          });
        }
      } else {
        this._recordDecoTransform(sel, { r: this._twistBefore });
      }
    }
    this._twistBefore = null;
  }

  // ---------- reset / knock ----------
  _clearWorld() {
    for (const o of this.blocks.values()) this.physics.remove(o.body);
    this.blocks.clear();
    this.decos.clear();
    this.selected = null;
    this.ghost = null;
  }

  // Clear everything. Undo brings the whole creation back.
  reset() {
    this.poke();
    const snapshot = this.serialize();
    const hadObjects = snapshot.blocks.length + snapshot.decos.length > 0;
    this._clearWorld();
    this.undo.clear();
    if (hadObjects) {
      const self = this;
      this.undo.push({
        undo() { self._clearWorld(); self._addFromData(snapshot); },
        redo() { self._clearWorld(); },
      });
    }
    sound.tap();
  }

  knockDown() {
    this.poke();
    const bodies = [...this.blocks.values()].map(o => o.body).filter(b => !b.isStatic);
    if (!bodies.length) return;
    for (const b of bodies) {
      Sleeping.set(b, false);
      Body.setVelocity(b, {
        x: b.velocity.x + rand(-3.2, 3.2),
        y: b.velocity.y - rand(1.5, 4.5),
      });
      Body.setAngularVelocity(b, rand(-0.22, 0.22));
    }
    sound.collapse();
  }

  // ---------- undo / redo ----------
  undoAction() { if (this.undo.undo()) sound.tap(); }
  redoAction() { if (this.undo.redo()) sound.tap(); }

  // ---------- ghost (spawn preview) ----------
  setGhost(defId, color, wx, wy) {
    if (!defId) { this.ghost = null; return; }
    this.ghost = { defId, color, x: wx, y: wy };
  }
  clearGhost() { this.ghost = null; }

  // ---------- effects ----------
  _dust(x, y, strength) {
    const n = Math.min(3 + (strength | 0), 8);
    for (let i = 0; i < n; i++) {
      this.particles.push({
        type: 'dust', x, y,
        vx: rand(-1.4, 1.4), vy: rand(-1.8, -0.3),
        life: 0, max: rand(320, 520),
        size: rand(3, 6), color: 'rgba(210,200,180,',
      });
    }
  }
  _sparkle(x, y, n) {
    for (let i = 0; i < n; i++) {
      this.particles.push({
        type: 'spark', x, y,
        vx: rand(-1.2, 1.2), vy: rand(-1.6, -0.2),
        life: 0, max: rand(500, 900),
        size: rand(2, 4), color: null,
        hue: rand(0, 360),
      });
    }
  }
  _sparkleBurst() {
    const { vw, vh } = this.camera;
    for (let i = 0; i < 18; i++) {
      const s = this.camera.screenToWorld(rand(0, vw), rand(0, vh * 0.7));
      this._sparkle(s.x, s.y, 1);
    }
  }
  // Colourful paper confetti that rains down across the whole view.
  confettiBurst() {
    const reduced = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const n = reduced ? 24 : 90;
    const { vw, vh } = this.camera;
    const k = 1 / this.camera.zoom; // keep size and speed the same on screen at any zoom
    const hues = [0, 28, 48, 130, 205, 265, 330];
    for (let i = 0; i < n; i++) {
      const p = this.camera.screenToWorld(rand(0, vw), rand(-vh * 0.25, vh * 0.1));
      this.particles.push({
        type: 'confetti', x: p.x, y: p.y,
        vx: rand(-0.6, 0.6) * k, vy: rand(0.4, 1.4) * k,
        g: 0.012 * k, vmax: 2.6 * k,
        life: -rand(0, 500), max: rand(2200, 3400), // negative life = small random delay
        w: rand(7, 12) * k, h: rand(4, 7) * k,
        phase: rand(0, TAU), rot: rand(0, TAU), spin: rand(-0.2, 0.2),
        hue: hues[(Math.random() * hues.length) | 0],
      });
    }
  }
  _ambient(dt) {
    if (this.env === 'kingdom') {
      this._sparkleTimer -= dt;
      if (this._sparkleTimer <= 0) {
        this._sparkleTimer = rand(600, 1400);
        const s = this.camera.screenToWorld(rand(0, this.camera.vw), rand(0, this.camera.vh * 0.6));
        this._sparkle(s.x, s.y, 1);
      }
    }
  }
  _updateEffects(dt) {
    const f = dt / 16.67;
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const p = this.particles[i];
      p.life += dt;
      if (p.type === 'confetti') {
        if (p.life < 0) continue; // not started yet
        p.vy = Math.min(p.vy + p.g * f, p.vmax);
        p.x += (p.vx + Math.sin(p.life * 0.006 + p.phase) * 0.7 * (p.vmax / 2.6)) * f;
        p.y += p.vy * f;
        p.rot += p.spin * f;
        if (p.life >= p.max) this.particles.splice(i, 1);
        continue;
      }
      p.x += p.vx * f;
      p.y += p.vy * f;
      p.vy += 0.03 * f;
      p.vx *= 0.98;
      if (p.life >= p.max) this.particles.splice(i, 1);
    }
  }

  // Tell the UI when the selection changes (e.g. to show the colour bar).
  _notifySelection() {
    const sel = this.getSelected();
    const key = sel ? this.selected.kind + ':' + this.selected.id + ':' + (sel.color || '') : '';
    if (key === this._selKey) return;
    this._selKey = key;
    if (this.onSelectionChange) this.onSelectionChange(sel ? { kind: this.selected.kind, color: sel.color } : null);
  }

  // ---------- challenge ----------
  _maybeChallenge(dt) {
    this._challengeTimer -= dt;
    if (this._challengeTimer <= 0) {
      this._challengeTimer = 500;
      if (this.onChallengeWorld) this.onChallengeWorld(this.getChallengeWorld());
    }
  }
  getChallengeWorld() {
    const settled = [...this.blocks.values()].every(o =>
      o.body.isSleeping ||
      (Math.hypot(o.body.velocity.x, o.body.velocity.y) < 0.4 && Math.abs(o.body.angularVelocity) < 0.03));
    return {
      settled,
      blocks: [...this.blocks.values()].map(o => ({ body: o.body, defId: o.defId })),
      decorations: [...this.decos.values()],
    };
  }

  // ---------- serialize / hydrate ----------
  serialize() {
    return {
      env: this.env,
      night: this.night ? 1 : 0,
      camera: { x: this.camera.x, y: this.camera.y, zoom: this.camera.zoom },
      blocks: [...this.blocks.values()].map(o => ({
        defId: o.defId, color: o.color,
        x: o.body.position.x, y: o.body.position.y, a: o.body.angle,
        rest: o.body.isSleeping ? 1 : 0,
      })),
      decos: [...this.decos.values()].map(o => ({
        defId: o.defId, x: o.x, y: o.y, scale: o.scale, rotation: o.rotation,
      })),
    };
  }

  load(data) {
    this.poke();
    // clear
    for (const o of this.blocks.values()) this.physics.remove(o.body);
    this.blocks.clear();
    this.decos.clear();
    this.selected = null;
    this.ghost = null;
    this.undo.clear();
    if (!data) return;
    this.env = data.env || this.env;
    this.night = !!data.night;
    if (data.camera) {
      this.camera.x = data.camera.x;
      this.camera.y = data.camera.y;
      this.camera.zoom = clamp(data.camera.zoom, CAMERA.minZoom, CAMERA.maxZoom);
      this.camera._clamp();
    }
    this._addFromData(data);
  }

  // Add the blocks and decorations from saved data (does not touch the camera
  // or the undo history).
  _addFromData(data) {
    for (const b of (data.blocks || [])) {
      const def = BLOCK_BY_ID[b.defId];
      if (!def) continue;
      const hex = PALETTE[b.color] || undefined;
      const body = createBlockBody(def, b.x, b.y, hex);
      Body.setAngle(body, b.a || 0);
      this.physics.add(body);
      // Blocks that were resting when saved come back resting, so a saved
      // tower doesn't wobble or topple just from being opened.
      if (b.rest) Sleeping.set(body, true);
      const id = uid();
      this.blocks.set(id, { id, defId: b.defId, body, color: b.color });
    }
    for (const d of (data.decos || [])) {
      if (!DECOR_BY_ID[d.defId]) continue;
      const id = uid();
      this.decos.set(id, {
        id, defId: d.defId, x: d.x, y: d.y,
        scale: d.scale || 1, rotation: d.rotation || 0,
      });
    }
  }

  thumbnail() {
    return makeThumb(this.canvas);
  }

  objectCount() { return this.blocks.size + this.decos.size; }

  // ---------- render ----------
  render() {
    const ctx = this.ctx;
    const { vw, vh } = this.camera;
    ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    // background (screen space)
    drawBackground(ctx, this.camera, this.env, this.night);

    ctx.save();
    this.camera.apply(ctx);
    drawGround(ctx, this.camera, this.env, this.night);

    // back decorations (nature + sky)
    for (const o of this.decos.values()) {
      const def = DECOR_BY_ID[o.defId];
      if (def.cat === 'nature' || def.cat === 'sky') drawDecoration(ctx, o, this.decorImages.get(o.defId));
    }

    // blocks
    for (const o of this.blocks.values()) drawBlock(ctx, o.body);

    // front decorations (build + friends)
    for (const o of this.decos.values()) {
      const def = DECOR_BY_ID[o.defId];
      if (def.cat === 'build' || def.cat === 'friends') drawDecoration(ctx, o, this.decorImages.get(o.defId));
    }

    // particles
    this._drawParticles(ctx);

    // selection highlight
    this._drawSelection(ctx);

    // ghost preview
    if (this.ghost) {
      const def = BLOCK_BY_ID[this.ghost.defId];
      const hex = PALETTE[this.ghost.color] || undefined;
      if (def) drawBlockShape(ctx, def, this.ghost.x, this.ghost.y, hex, 0, 0.55);
    }

    ctx.restore();
  }

  _drawParticles(ctx) {
    for (const p of this.particles) {
      if (p.type === 'confetti') {
        if (p.life < 0) continue;
        const t = p.life / p.max;
        ctx.save();
        ctx.globalAlpha = t > 0.8 ? (1 - t) / 0.2 : 1; // fade out at the very end
        ctx.translate(p.x, p.y);
        ctx.rotate(p.rot);
        ctx.scale(1, Math.cos(p.life * 0.012 + p.phase)); // tumbling flip
        ctx.fillStyle = `hsl(${p.hue},90%,62%)`;
        ctx.fillRect(-p.w / 2, -p.h / 2, p.w, p.h);
        ctx.restore();
        continue;
      }
      const t = p.life / p.max;
      const a = 1 - t;
      if (p.type === 'dust') {
        ctx.fillStyle = p.color + (a * 0.5).toFixed(3) + ')';
        ctx.beginPath(); ctx.arc(p.x, p.y, p.size * (1 + t), 0, TAU); ctx.fill();
      } else {
        ctx.save();
        ctx.globalAlpha = a;
        ctx.fillStyle = `hsl(${p.hue},90%,70%)`;
        ctx.translate(p.x, p.y);
        ctx.rotate(t * 4);
        const s = p.size;
        ctx.beginPath();
        ctx.moveTo(0, -s); ctx.lineTo(s * 0.35, -s * 0.35); ctx.lineTo(s, 0);
        ctx.lineTo(s * 0.35, s * 0.35); ctx.lineTo(0, s); ctx.lineTo(-s * 0.35, s * 0.35);
        ctx.lineTo(-s, 0); ctx.lineTo(-s * 0.35, -s * 0.35); ctx.closePath();
        ctx.fill();
        ctx.restore();
      }
    }
    ctx.globalAlpha = 1;
  }

  _drawSelection(ctx) {
    const sel = this.getSelected();
    if (!sel) return;
    ctx.save();
    ctx.strokeStyle = '#ffd23f';
    ctx.lineWidth = 3 / this.camera.zoom;
    ctx.setLineDash([8 / this.camera.zoom, 6 / this.camera.zoom]);
    if (this.selected.kind === 'block') {
      const b = sel.body;
      if (b.circleRadius) {
        ctx.beginPath(); ctx.arc(b.position.x, b.position.y, b.circleRadius + 6, 0, TAU); ctx.stroke();
      } else if (b.parts.length > 1) {
        for (const p of b.parts.slice(1)) {
          ctx.beginPath(); ctx.moveTo(p.vertices[0].x, p.vertices[0].y);
          for (let i = 1; i < p.vertices.length; i++) ctx.lineTo(p.vertices[i].x, p.vertices[i].y);
          ctx.closePath(); ctx.stroke();
        }
      } else {
        ctx.beginPath(); ctx.moveTo(b.vertices[0].x, b.vertices[0].y);
        for (let i = 1; i < b.vertices.length; i++) ctx.lineTo(b.vertices[i].x, b.vertices[i].y);
        ctx.closePath(); ctx.stroke();
      }
    } else {
      const img = this.decorImages.get(sel.defId);
      if (img) {
        const bb = decoBounds(sel, img);
        ctx.strokeRect(bb.x - bb.w / 2, bb.y - bb.h, bb.w, bb.h);
      }
    }
    ctx.restore();
  }
}