// A small rigid-circle solver. Positions first, then velocities, in many tiny steps:
// that keeps a deep pile calm and still lets a dropped marble bounce.
export const STEPS = 8;

export class World {
  constructor() {
    this.bodies = [];
    this.statics = [];          // round obstacles: {x, y, r}
    this.x0 = 0; this.x1 = 390; // left and right wall
    this.H = 844;
    this.floor = 844;
    this.corner = 48;           // its round lower corners
    this.g = 2500;
    this.gx = 0; this.gy = 1;   // direction of gravity, changed by tilting the phone
    this.open = false;          // the trap door
    this.lid = null;            // the upper edge of the tray: closed from inside while the phone is tilted
    this.surface = null;        // x => y of the liquid, while a day floods
    this.onHit = null;
    this.flight = null;         // pinball: {pull, touch(b, h)} for marbles with b.fly
    this.quiet = 0;
  }
  wake() { this.quiet = 0; }
  get asleep() { return this.quiet > 45; }

  add(b) {
    const body = Object.assign({ vx: 0, vy: 0, w: 0, q: randomQuat(), heavy: 1, hold: null, grab: null }, b);
    body.m = body.r * body.r * body.heavy;
    this.bodies.push(body);
    this.wake();
    return body;
  }
  remove(b) {
    const i = this.bodies.indexOf(b);
    if (i >= 0) this.bodies.splice(i, 1);
    this.wake();
  }

  step(dt) {
    const h = dt / STEPS;
    for (let s = 0; s < STEPS; s++) this.sub(h);
    let top = 0;
    for (const b of this.bodies) {
      top = Math.max(top, b.vx * b.vx + b.vy * b.vy);
      if (b.hold || b.grab) top = 1e6;
      if (b.want !== undefined && Math.abs(b.want - b.r) > .05) { b.r += (b.want - b.r) * Math.min(1, dt * (b.dying ? 12 : 6)); b.m = b.r * b.r * b.heavy; top = 1e6; }
      spin(b, dt);
    }
    if (this.surface) top = 1e6;
    this.quiet = top < 90 ? this.quiet + 1 : 0;
    if (this.asleep) for (const b of this.bodies) b.vx = b.vy = b.w = 0;
    if (this.open) this.bodies = this.bodies.filter(b => b.y < this.H + 200);
  }

  sub(h) {
    const B = this.bodies, g = this.g, contacts = [];
    for (const b of B) {
      if (b.hold) {
        const k = Math.min(1, h * 7);
        b.px = b.x; b.py = b.y;
        b.x += (b.hold.x - b.x) * k; b.y += (b.hold.y - b.y) * k;
        b.vx = b.vy = 0;
        continue;
      }
      let ax = this.gx * g, ay = this.gy * g;
      if (b.fly) { ax = 0; ay = this.flight.pull; }
      if (this.surface) {
        const under = Math.min(1, Math.max(0, (b.y + b.r - this.surface(b.x)) / (2 * b.r)));
        if (under) {
          ay -= g * 1.75 * under / Math.sqrt(b.heavy);
          const drag = Math.exp(-3.2 * under * h);
          b.vx *= drag; b.vy *= drag;
        }
      }
      if (b.grab) {
        ax = (b.grab.x - b.x) * 900 - b.vx * 42;
        ay = (b.grab.y - b.y) * 900 - b.vy * 42;
      }
      b.vx += ax * h; b.vy += ay * h;
      const v = Math.hypot(b.vx, b.vy);
      if (v > 3200) { b.vx *= 3200 / v; b.vy *= 3200 / v; }
      b.px = b.x; b.py = b.y;
      b.x += b.vx * h; b.y += b.vy * h;
    }

    // marble against marble: sweep along x
    for (let i = 1; i < B.length; i++) {
      const b = B[i]; let j = i - 1;
      while (j >= 0 && B[j].x - B[j].r > b.x - b.r) { B[j + 1] = B[j]; j--; }
      B[j + 1] = b;
    }
    for (let i = 0; i < B.length; i++) {
      const a = B[i];
      if (a.ghost || a.hold) continue;
      for (let j = i + 1; j < B.length; j++) {
        const b = B[j];
        if (b.x - b.r > a.x + a.r) break;
        if (b.ghost || b.hold) continue;
        const dx = b.x - a.x, dy = b.y - a.y, R = a.r + b.r, d2 = dx * dx + dy * dy;
        if (d2 >= R * R || d2 === 0) continue;
        const d = Math.sqrt(d2), nx = dx / d, ny = dy / d, M = a.m + b.m, over = R - d;
        contacts.push({ a, b, nx, ny, pre: (b.vx - a.vx) * nx + (b.vy - a.vy) * ny });
        a.x -= nx * over * b.m / M; a.y -= ny * over * b.m / M;
        b.x += nx * over * a.m / M; b.y += ny * over * a.m / M;
      }
    }

    // the "+" button and the walls
    const C = this.corner, L = this.x0, R = this.x1, F = this.floor, T = this.lid, shut = T !== null && (this.gx !== 0 || this.gy !== 1);
    for (const b of B) {
      if (b.hold) continue;
      if (!b.ghost) for (const s of this.statics) {
        const dx = b.x - s.x, dy = b.y - s.y, R = b.r + s.r, d2 = dx * dx + dy * dy;
        if (d2 >= R * R || d2 === 0) continue;
        const d = Math.sqrt(d2);
        this.wall(contacts, b, dx / d, dy / d, R - d, s);
      }
      if (b.x < L + b.r) this.wall(contacts, b, 1, 0, L + b.r - b.x);
      if (b.x > R - b.r) this.wall(contacts, b, -1, 0, b.x - R + b.r);
      if (this.gy < 0 && b.y < b.r) this.wall(contacts, b, 0, 1, b.r - b.y);
      if (this.open) continue;
      if (this.surface || b.grab || b.ghost) b.inside = false;
      else if (T !== null && b.y - b.r > T) b.inside = true;       // it came in from above
      if (shut && b.inside) {
        if (b.y < T + b.r) this.wall(contacts, b, 0, 1, T + b.r - b.y);
        if (b.y < T + C && (b.x < L + C || b.x > R - C) && b.r < C) {
          const dx = (b.x < L + C ? L + C : R - C) - b.x, dy = T + C - b.y, d = Math.hypot(dx, dy);
          if (d > C - b.r && d > 0) this.wall(contacts, b, dx / d, dy / d, d - C + b.r);
        }
      }
      if (b.y > F - b.r) this.wall(contacts, b, 0, -1, b.y - F + b.r);
      if (b.y > F - C && (b.x < L + C || b.x > R - C) && b.r < C) {
        const cx = b.x < L + C ? L + C : R - C, cy = F - C, dx = cx - b.x, dy = cy - b.y, d = Math.hypot(dx, dy);
        if (d > C - b.r && d > 0) this.wall(contacts, b, dx / d, dy / d, d - C + b.r);
      }
    }

    for (const b of B) if (!b.hold) { b.vx = (b.x - b.px) / h; b.vy = (b.y - b.py) / h; if (b.fly) this.flight.touch(b, h); }

    // bounce, friction and spin
    for (const c of contacts) {
      const { a, b, nx, ny, pre } = c;
      const ia = a ? 1 / a.m : 0, ib = 1 / b.m, im = ia + ib;
      const rvx = b.vx - (a ? a.vx : 0), rvy = b.vy - (a ? a.vy : 0);
      const vn = rvx * nx + rvy * ny;
      const e = pre < -70 ? .46 : 0;
      const p = (Math.max(-e * pre, 0) - vn) / im;
      const tx = -ny, ty = nx;
      const slip = rvx * tx + rvy * ty - (b.w * b.r + (a ? a.w * a.r : 0));
      const f = Math.max(-.22 * Math.abs(p), Math.min(.22 * Math.abs(p), -slip / (im * 3)));
      b.vx += (nx * p + tx * f) * ib; b.vy += (ny * p + ty * f) * ib;
      b.w -= 2 * f * ib / b.r;
      if (a) {
        a.vx -= (nx * p + tx * f) * ia; a.vy -= (ny * p + ty * f) * ia;
        a.w -= 2 * f * ia / a.r;
      }
      if (pre < -110 && this.onHit) this.onHit(-pre, a, b, c.s);
    }
    const calm = Math.exp(-.35 * h);
    for (const b of B) { b.vx *= calm; b.vy *= calm; b.w *= calm; }
  }

  wall(contacts, b, nx, ny, over, s) {
    contacts.push({ a: null, b, nx, ny, s, pre: b.vx * nx + b.vy * ny });
    b.x += nx * over; b.y += ny * over;
  }
}

export function randomQuat() {
  const a = Array.from({ length: 4 }, () => Math.random() * 2 - 1), l = Math.hypot(...a) || 1;
  return a.map(v => v / l);
}

// Turn the marble as if it also rolled along the back wall, so its inside is seen from all sides.
export function spin(b, dt) {
  const k = .55 / b.r;
  turn(b.q, b.vy * k + (b.sx || 0), b.vx * k + (b.sy || 0), -b.w, dt);
}
export function turn(q, wx, wy, wz, dt) {
  const [x, y, z, w] = q, h = dt / 2;
  q[0] = x + h * (wx * w + wy * z - wz * y);
  q[1] = y + h * (wy * w + wz * x - wx * z);
  q[2] = z + h * (wz * w + wx * y - wy * x);
  q[3] = w - h * (wx * x + wy * y + wz * z);
  const l = Math.hypot(q[0], q[1], q[2], q[3]) || 1;
  for (let i = 0; i < 4; i++) q[i] /= l;
}
