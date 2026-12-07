// ============================================================
// Build — controls.js
// Unified Pointer-Event input: drag blocks, pan, pinch-zoom,
// twist-rotate, and drag-to-spawn from the tray.
// Single finger on a block moves the block; on empty space pans.
// Two fingers pinch-zoom + pan (+ twist to rotate a selection).
// ============================================================
import { BLOCK_BY_ID } from './blocks.js';
import { PALETTE } from './config.js';
import { sound } from './sound.js';

export class Controls {
  constructor(game) {
    this.game = game;
    this.canvas = game.canvas;
    this.pointers = new Map(); // pointerId -> {x,y}
    this.mode = 'idle';        // idle | drag | pan | pinch
    this.activeId = null;      // pointer driving drag/pan
    this.last = { x: 0, y: 0 };
    this.pinch = null;
    this.spawn = null;

    this._onDown = this._onDown.bind(this);
    this._onMove = this._onMove.bind(this);
    this._onUp = this._onUp.bind(this);

    this.canvas.addEventListener('pointerdown', this._onDown);
    window.addEventListener('pointermove', this._onMove, { passive: false });
    window.addEventListener('pointerup', this._onUp);
    window.addEventListener('pointercancel', this._onUp);
    // Prevent iOS double-tap zoom / scroll during play
    this.canvas.addEventListener('touchmove', e => e.preventDefault(), { passive: false });
  }

  _pt(e) {
    const r = this.canvas.getBoundingClientRect();
    return { x: e.clientX - r.left, y: e.clientY - r.top };
  }
  _world(p) { return this.game.camera.screenToWorld(p.x, p.y); }

  // ---------- canvas pointer lifecycle ----------
  _onDown(e) {
    if (this.spawn) return; // a tray spawn is in progress
    sound.resume();
    try { this.canvas.setPointerCapture?.(e.pointerId); } catch (err) { /* ignore */ }
    const p = this._pt(e);
    this.pointers.set(e.pointerId, p);

    if (this.pointers.size === 2) {
      // second finger -> pinch (drop any in-progress block drag first)
      if (this.mode === 'drag') this.game.endDrag();
      this._beginPinch();
      return;
    }
    if (this.pointers.size > 2) return;

    // single pointer
    this.activeId = e.pointerId;
    this.last = p;
    const w = this._world(p);
    const hit = this.game.selectAt(w.x, w.y);
    if (hit) {
      this.mode = 'drag';
      this.game.beginDrag(w.x, w.y);
      sound.pick();
    } else {
      this.mode = 'pan';
      this.game.clearSelection();
      // a quick tap on the sun / moon switches between day and night
      this._sunTap = this.game.sunHit(p.x, p.y) ? { x: p.x, y: p.y } : null;
    }
  }

  _beginPinch() {
    const pts = [...this.pointers.values()];
    const a = pts[0], b = pts[1];
    const dist = Math.hypot(a.x - b.x, a.y - b.y) || 1;
    const mid = { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };
    const ang = Math.atan2(b.y - a.y, b.x - a.x);
    this.pinch = { dist, mid, ang };
    this._pinchStartDist = dist;
    this.mode = 'pinch';
    // allow twist-rotate if something is selected
    this._twisting = this.game.beginTwist();
    // a pinch on top of the selected decoration resizes it instead of zooming
    const wm = this._world(mid);
    this._resizing = this.game.beginResize(wm.x, wm.y);
  }

  _onMove(e) {
    if (this.spawn) { this._spawnMove(e); return; }
    if (!this.pointers.has(e.pointerId)) return;
    e.preventDefault?.();
    const p = this._pt(e);
    this.pointers.set(e.pointerId, p);

    if (this.mode === 'pinch' && this.pointers.size >= 2) {
      const pts = [...this.pointers.values()];
      const a = pts[0], b = pts[1];
      const dist = Math.hypot(a.x - b.x, a.y - b.y) || 1;
      const mid = { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };
      const ang = Math.atan2(b.y - a.y, b.x - a.x);
      const factor = dist / this.pinch.dist;
      if (this._resizing) {
        this.game.resizeTo(dist / this._pinchStartDist);
      } else {
        this.game.camera.zoomAt(mid.x, mid.y, factor);
        this.game.camera.panByScreen(mid.x - this.pinch.mid.x, mid.y - this.pinch.mid.y);
      }
      // twist
      if (this._twisting) {
        let da = ang - this.pinch.ang;
        while (da > Math.PI) da -= Math.PI * 2;
        while (da < -Math.PI) da += Math.PI * 2;
        this.game.twistTo(da);
      }
      this.pinch = { dist, mid, ang };
      return;
    }

    if (e.pointerId !== this.activeId) return;
    if (this.mode === 'drag') {
      const w = this._world(p);
      this.game.dragTo(w.x, w.y);
    } else if (this.mode === 'pan') {
      this.game.camera.panByScreen(p.x - this.last.x, p.y - this.last.y);
      this.last = p;
    }
  }

  _onUp(e) {
    if (this.spawn && e.pointerId === this.spawn.pointerId) { this._spawnUp(e, e.type === 'pointercancel'); return; }
    if (!this.pointers.has(e.pointerId)) return;
    this.pointers.delete(e.pointerId);

    if (this.mode === 'pinch') {
      if (this._resizing) { this.game.endResize(); this._resizing = false; }
      if (this._twisting) { this.game.endTwist(); this._twisting = false; }
      if (this.pointers.size === 1) {
        // continue as a pan with the remaining finger
        const [id, p] = [...this.pointers.entries()][0];
        this.activeId = id;
        this.last = p;
        this.mode = 'pan';
        this.pinch = null;
      } else {
        this.mode = 'idle';
        this.pinch = null;
      }
      return;
    }

    if (e.pointerId === this.activeId) {
      if (this.mode === 'pan' && this._sunTap) {
        const up = this._pt(e);
        if (Math.hypot(up.x - this._sunTap.x, up.y - this._sunTap.y) < 10) this.game.toggleNight();
      }
      this._sunTap = null;
      if (this.mode === 'drag') this.game.endDrag();
      this.mode = 'idle';
      this.activeId = null;
    }
  }

  // ---------- tray spawn (drag a new block into the world) ----------
  startSpawn(defId, colorKey, e) {
    sound.resume();
    this.spawn = {
      defId, color: colorKey || BLOCK_BY_ID[defId].color,
      pointerId: e.pointerId, startX: e.clientX, startY: e.clientY,
      moved: false, overCanvas: false,
    };
    this.game.setGhost(defId, this.spawn.color, 0, 0);
    this.game.ghost = null; // hidden until it enters the canvas
  }

  _spawnMove(e) {
    if (!this.spawn || e.pointerId !== this.spawn.pointerId) return;
    e.preventDefault?.();
    const dx = e.clientX - this.spawn.startX, dy = e.clientY - this.spawn.startY;
    if (Math.abs(dx) + Math.abs(dy) > 8) this.spawn.moved = true;
    const r = this.canvas.getBoundingClientRect();
    const bar = document.getElementById('bottom-bar');
    const barTop = bar ? bar.getBoundingClientRect().top : r.bottom - 90;
    const inside = e.clientX >= r.left && e.clientX <= r.right &&
                   e.clientY >= r.top && e.clientY < Math.min(r.bottom, barTop); // not over the tray
    this.spawn.overCanvas = inside && this.spawn.moved;
    if (this.spawn.overCanvas) {
      const w = this.game.camera.screenToWorld(e.clientX - r.left, e.clientY - r.top);
      this.game.setGhost(this.spawn.defId, this.spawn.color, w.x, w.y);
    } else {
      this.game.clearGhost();
    }
  }

  _spawnUp(e, cancelled = false) {
    if (!this.spawn || e.pointerId !== this.spawn.pointerId) return;
    const s = this.spawn;
    this.spawn = null;
    this.game.clearGhost();
    if (cancelled) return; // e.g. the browser took the touch to scroll the tray
    if (s.overCanvas) {
      const r = this.canvas.getBoundingClientRect();
      const w = this.game.camera.screenToWorld(e.clientX - r.left, e.clientY - r.top);
      if (s.kind === 'deco') this.game.addDeco(s.defId, w.x, w.y);
      else this.game.addBlock(s.defId, w.x, w.y, s.color, true, true);
    } else if (!s.moved) {
      // A simple tap (no drag) drops the piece into the middle of the view.
      if (s.kind === 'deco') this.game.dropDecoInView(s.defId);
      else this.game.dropBlockInView(s.defId, s.color);
    }
  }

  // used by UI to spawn decorations
  startSpawnDeco(defId, e) {
    sound.resume();
    this.spawn = {
      defId, kind: 'deco', color: null,
      pointerId: e.pointerId, startX: e.clientX, startY: e.clientY,
      moved: false, overCanvas: false,
    };
    this.game.ghost = null;
  }

  destroy() {
    this.canvas.removeEventListener('pointerdown', this._onDown);
    window.removeEventListener('pointermove', this._onMove);
    window.removeEventListener('pointerup', this._onUp);
    window.removeEventListener('pointercancel', this._onUp);
  }
}