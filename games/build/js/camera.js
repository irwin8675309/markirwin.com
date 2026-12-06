// ============================================================
// Build — camera.js
// World <-> screen transforms, pan & zoom with sensible limits.
// World origin (0,0) is at ground level, x grows right, y grows
// DOWN (Matter convention). Camera stores the world point that
// appears at the centre of the viewport.
// ============================================================
import { CAMERA, PHYSICS } from './config.js';
import { clamp } from './utils.js';

export class Camera {
  constructor() {
    this.x = 0;          // world x at viewport centre
    this.y = -260;       // world y at viewport centre (above ground)
    this.zoom = CAMERA.startZoom;
    this.vw = 1; this.vh = 1; // viewport size in CSS px
    this.minZoom = CAMERA.minZoom;
    this.maxZoom = CAMERA.maxZoom;
  }

  resize(w, h) { this.vw = w; this.vh = h; this._clamp(); }

  reset() {
    this.x = 0;
    this.y = -260;
    this.zoom = CAMERA.startZoom;
    this._clamp();
  }

  worldToScreen(wx, wy) {
    return {
      x: (wx - this.x) * this.zoom + this.vw / 2,
      y: (wy - this.y) * this.zoom + this.vh / 2,
    };
  }

  screenToWorld(sx, sy) {
    return {
      x: (sx - this.vw / 2) / this.zoom + this.x,
      y: (sy - this.vh / 2) / this.zoom + this.y,
    };
  }

  // Pan by a screen-space delta (e.g. finger drag).
  panByScreen(dx, dy) {
    this.x -= dx / this.zoom;
    this.y -= dy / this.zoom;
    this._clamp();
  }

  // Zoom keeping the given screen point fixed.
  zoomAt(sx, sy, factor) {
    const before = this.screenToWorld(sx, sy);
    this.zoom = clamp(this.zoom * factor, this.minZoom, this.maxZoom);
    const after = this.screenToWorld(sx, sy);
    this.x += before.x - after.x;
    this.y += before.y - after.y;
    this._clamp();
  }

  _clamp() {
    this.zoom = clamp(this.zoom, this.minZoom, this.maxZoom);
    const hw = PHYSICS.worldHalfWidth - 200;
    this.x = clamp(this.x, -hw, hw);
    // Keep the ground reachable: don't let camera go far below ground
    // nor so high that ground leaves the view entirely.
    const halfH = this.vh / (2 * this.zoom);
    const maxY = PHYSICS.groundY + halfH - 40;          // ground near top
    const minY = PHYSICS.groundY - 2600 - halfH;        // high in the sky
    this.y = clamp(this.y, minY, maxY);
  }

  // Apply the camera transform to a canvas context (world space).
  apply(ctx) {
    ctx.translate(this.vw / 2, this.vh / 2);
    ctx.scale(this.zoom, this.zoom);
    ctx.translate(-this.x, -this.y);
  }
}