// ============================================================
// Build — physics.js
// Thin wrapper around Matter.js. Owns the engine, the ground,
// and a fixed-timestep stepper. Rendering knows nothing here.
// ============================================================
import Matter from './matter.js';
import { PHYSICS } from './config.js';

const { Engine, Composite, Bodies, Body, Events, Vector } = Matter;

export class PhysicsWorld {
  constructor() {
    this.engine = Engine.create({
      gravity: { x: 0, y: PHYSICS.gravityY, scale: 0.001 },
      enableSleeping: true,
    });
    this.engine.positionIterations = 8;
    this.engine.velocityIterations = 6;
    this.engine.constraintIterations = 2;

    this.world = this.engine.world;
    this._accumulator = 0;
    this._ground = null;
    this._walls = [];

    this.onCollision = null; // callback(strength) for sounds/fx
    this._collisionHandler = (evt) => this._handleCollisions(evt);
    Events.on(this.engine, 'collisionStart', this._collisionHandler);

    this._buildGround();
  }

  _buildGround() {
    const g = PHYSICS.groundY;
    const hw = PHYSICS.worldHalfWidth;
    const t = PHYSICS.groundThickness;
    // Surface sits with its top at groundY.
    this._ground = Bodies.rectangle(0, g + t / 2, hw * 2, t, {
      isStatic: true,
      friction: 0.9,
      restitution: 0.0,
      label: 'ground',
    });
    // Invisible walls far out so things don't drift away forever.
    const wallH = 4000;
    this._walls = [
      Bodies.rectangle(-hw, g - wallH / 2 + 200, 80, wallH, { isStatic: true, label: 'wall' }),
      Bodies.rectangle(hw, g - wallH / 2 + 200, 80, wallH, { isStatic: true, label: 'wall' }),
    ];
    Composite.add(this.world, [this._ground, ...this._walls]);
  }

  _handleCollisions(evt) {
    if (!this.onCollision) return;
    let strongest = 0, px = 0, py = 0;
    for (const pair of evt.pairs) {
      const rv = Vector.magnitude(Vector.sub(pair.bodyA.velocity, pair.bodyB.velocity));
      if (rv > strongest) {
        strongest = rv;
        const c = pair.collision && pair.collision.supports && pair.collision.supports[0];
        if (c) { px = c.x; py = c.y; }
        else {
          px = (pair.bodyA.position.x + pair.bodyB.position.x) / 2;
          py = (pair.bodyA.position.y + pair.bodyB.position.y) / 2;
        }
      }
    }
    if (strongest > 1.4) this.onCollision(Math.min(strongest, 18), px, py);
  }

  add(body) { Composite.add(this.world, body); return body; }
  remove(body) { Composite.remove(this.world, body); }

  clearDynamic() {
    const all = Composite.allBodies(this.world);
    for (const b of all) {
      if (!b.isStatic && b.label !== 'ground' && b.label !== 'wall') {
        Composite.remove(this.world, b);
      }
    }
  }

  // Advance the simulation with a fixed timestep.
  update(deltaMs) {
    this._accumulator += Math.min(deltaMs, 100);
    let steps = 0;
    while (this._accumulator >= PHYSICS.fixedDelta && steps < PHYSICS.maxSubSteps) {
      Engine.update(this.engine, PHYSICS.fixedDelta);
      this._accumulator -= PHYSICS.fixedDelta;
      steps++;
    }
    if (steps === PHYSICS.maxSubSteps) this._accumulator = 0; // avoid spiral
  }

  // Freeze / unfreeze a single body while it is being dragged.
  setStatic(body, isStatic) {
    Body.setStatic(body, isStatic);
    if (!isStatic) {
      Body.setVelocity(body, { x: 0, y: 0 });
      Body.setAngularVelocity(body, 0);
    }
  }

  wake(body) {
    Matter.Sleeping.set(body, false);
  }

  // Wake every sleeping block. Matter doesn't wake blocks when the thing
  // they rest on is removed or moved away, so they would float in mid-air.
  wakeAll() {
    for (const b of Composite.allBodies(this.world)) {
      if (!b.isStatic && b.isSleeping) Matter.Sleeping.set(b, false);
    }
  }

  // Wake sleeping blocks around `bounds` (a Matter bounds object) and anything
  // touching them, so a tower loses its support properly while blocks far away
  // stay asleep. The first ring is generous; after that it follows contacts.
  wakeNear(bounds, margin = 30) {
    const all = Composite.allBodies(this.world)
      .filter(b => !b.isStatic && b.label !== 'ground' && b.label !== 'wall');
    const touches = (b, r, m) =>
      b.bounds.min.x <= r.max.x + m && b.bounds.max.x >= r.min.x - m &&
      b.bounds.min.y <= r.max.y + m && b.bounds.max.y >= r.min.y - m;
    const seen = new Set();
    const queue = [bounds];
    for (let i = 0; i < queue.length; i++) {
      const m = i === 0 ? margin : 12;
      for (const b of all) {
        if (seen.has(b.id) || !touches(b, queue[i], m)) continue;
        seen.add(b.id);
        if (b.isSleeping) Matter.Sleeping.set(b, false);
        queue.push(b.bounds);
      }
    }
  }

  allBodies() { return Composite.allBodies(this.world); }

  destroy() {
    Events.off(this.engine, 'collisionStart', this._collisionHandler);
    Composite.clear(this.world, false);
    Engine.clear(this.engine);
  }
}