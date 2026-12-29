// A tick as pinball: the circle fires its marble up, and it comes down over the page itself.
// Titles are planks, circles and buttons are bumpers. Each throws a marble once, then lets it pass in front.
const range = document.createRange(), rand = (a, b) => a + Math.random() * (b - a), clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const PULL = 2900;                                 // gravity in flight, the same however the phone is held

export class Pinball {
  constructor(world, box) {
    this.world = world; this.box = box; this.pins = null; this.loose = new Map(); this.sparks = []; this.lift = 0;
    this.onHit = this.onLand = null;
    world.flight = { pull: PULL, touch: (b, h) => this.touch(b, h) };
  }
  get busy() { return this.loose.size > 0 || this.sparks.length > 0; }
  get flying() { return this.world.bodies.some(b => b.fly && !b.dying); }
  clear() { this.pins = null; }                    // the page changed: measure again at the next need

  // Everything solid that is on the screen. y counts from the top of the list, so scrolling needs no new measuring.
  find() {
    const pins = [], up = this.box.getBoundingClientRect().top - this.box.scrollTop;
    const plank = (el, r, cut, row, text = el) => { if (r.width > 8) pins.push({ el, row, text, x0: r.left + 6, x1: r.right - 6, y: r.top + r.height * cut - up, r: 0, mid: (r.left + r.right) / 2 }); };
    const words = n => { range.selectNodeContents(n); return range.getBoundingClientRect(); };
    const knob = (el, row, big) => { if (!el || el.style.visibility === 'hidden') return; const r = el.getBoundingClientRect(); pins.push({ el, row, x0: r.left + r.width / 2, x1: r.left + r.width / 2, y: r.top + r.height / 2 - up, r: big || r.width / 2, mid: r.left + r.width / 2, knob: true }); };
    const num = this.box.querySelector('#num'), word = this.box.querySelector('#word');
    plank(num, num.getBoundingClientRect(), .19, null); if (word.textContent) plank(word, words(word), .3, null);
    for (const h of this.box.querySelectorAll('section h2, .nudge p')) plank(h, words(h), .1, null);
    for (const li of this.box.querySelectorAll('section .row')) {
      const s = li.querySelector('strong');
      plank(li.querySelector('.tx'), words(s), Math.min(.2, 4.4 / s.offsetHeight), li, s);
      knob(li.querySelector('.sock'), li); knob(li.querySelector('.less'), li); knob(li.querySelector('.side svg'), li, 13);
      const u = li.querySelector('.urgeB'); if (u) plank(u, u.getBoundingClientRect(), .04, li, null);
    }
    return pins;
  }

  // How high it goes: mostly over a few rows, now and then right up to the big number.
  launch(b, high = Math.random() < .22) {
    const top = this.box.getBoundingClientRect().top + 24, end = this.to(), y0 = b.y;
    let peak = high ? top - 40 : Math.min(y0 - rand(60, 150), end - 270);
    peak = Math.max(top - 40, Math.min(peak, y0 - 60));
    this.fly(b);
    b.vy = -Math.sqrt(2 * PULL * (y0 - peak)); b.vx = this.aim(b, b.vy, peak + 24) ?? rand(80, 260);
  }
  // Real pinball has a pin everywhere, a list has holes: so a marble is sent towards something that it can reach.
  aim(b, vy, below = b.y + 34, side = 0) {
    const end = this.to(), R = b.r, can = [];
    for (const p of this.pins ||= this.find()) {
      const y = p.y + this.lift - (R + p.r) * .85;
      if (b.fly.hit.has(p.el) || p.y + this.lift > end || y < below || y > below + 190) continue;
      const T = (-vy + Math.sqrt(Math.max(0, vy * vy + 2 * PULL * (y - b.y)))) / PULL, x = p.knob ? p.x0 + rand(-.6, .6) * p.r : rand(p.x0, p.x1), vx = (x - b.x) / T;
      if (Math.abs(vx) < 440) can.push({ vx, w: (1 / (30 + y - below)) * (p.knob ? .8 : 1) * (side && vx * side < 0 ? .3 : 1) * (.35 + Math.abs(x - b.x) / 130) });
    }
    if (!can.length) return null;
    let k = Math.random() * can.reduce((s, c) => s + c.w, 0);
    return can.find(c => (k -= c.w) <= 0)?.vx ?? can[0].vx;
  }
  fly(b) { b.fly = { t: 0, n: 0, hit: new Set() }; }
  to() { return this.world.lid - 6; }

  touch(b, h) {
    const f = b.fly; f.t += h;
    if (b.vy > 0 && b.y > this.world.lid + b.r * .4) { b.fly = null; this.onLand?.(b, f.n); return; }
    if (b.ghost || b.dying || b.hold || f.t > 3) return;
    const from = this.box.offsetTop - 10, end = this.to();
    for (const p of this.pins ||= this.find()) {
      const y = p.y + this.lift; if (y < from || y > end || Math.abs(y - b.y) > 80 || f.hit.has(p.el)) continue;
      const dx = b.x - clamp(b.x, p.x0, p.x1), dy = b.y - y, R = b.r + p.r, d2 = dx * dx + dy * dy;
      if (d2 >= R * R || d2 === 0) continue;
      const d = Math.sqrt(d2), vn = (b.vx * dx + b.vy * dy) / d;
      if (dy / d > -.2 || vn >= 0) continue;       // solid from above only
      f.hit.add(p.el); f.n++;
      const off = p.knob ? dx / R : clamp((b.x - p.mid) / Math.max(20, (p.x1 - p.x0) / 2), -1, 1);
      // a plank tips under the marble, a bumper throws it; both lean a little towards the middle of the screen
      const mid = (this.world.x0 + this.world.x1) / 2, lean = (mid - b.x) / mid;
      const a = p.knob ? clamp(Math.atan2(dx, -dy) + lean * .45, -.8, .8) + rand(-.12, .12) : off * .2 + lean * .1 + rand(-.17, .17);
      const nx = Math.sin(a), ny = -Math.cos(a), into = b.vx * nx + b.vy * ny;
      const out = clamp(-into * .52, p.knob ? 430 : 290, p.knob ? 580 : 470);
      b.vx = clamp(b.vx + nx * (out - into), -480, 480); b.vy += ny * (out - into);
      if (Math.random() < .9) b.vx = this.aim(b, b.vy, undefined, p.knob ? Math.sign(nx) : 0) ?? b.vx;
      this.jolt(p, b, p.knob ? off : off * .5 + clamp(b.vx / 260, -.6, .6), Math.min(1.25, -vn / 620)); this.onHit?.(b, f.n, p, -vn);
    }
  }

  jolt(p, b, off, k) {
    const s = this.loose.get(p.el) || { y: 0, vy: 0, a: 0, va: 0, z: 0, vz: 0, glow: 0 };
    s.p = p; s.color = b.shade || '#fff'; s.glow = 1;
    if (p.knob) { s.vz -= 6.5 * k; s.vy += 90 * k; } else { s.vy += 250 * k; s.va += off * 150 * k; }
    this.loose.set(p.el, s);
    const r = p.el.getBoundingClientRect(); p.el.style.transformOrigin = p.knob ? '' : `${p.mid - r.left}px 50%`;
    if (!p.row) return;
    p.row.classList.add('jolt');
    const q = p.row.getBoundingClientRect(), i = document.createElement('i'), w = document.createElement('span');
    w.className = 'spark'; i.style.cssText = `left:${b.x - q.left}px;top:${Math.min(q.height, Math.max(0, b.y + b.r - q.top))}px;background:${p.row.classList.contains('done') ? '#fff' : s.color}`;
    w.append(i); p.row.querySelector('.fill').after(w); this.sparks.push({ w, i, t: 0 });
  }

  step(dt) {
    this.lift = this.box.offsetTop - this.box.scrollTop;
    for (const s of this.sparks) { s.t += dt / .55; const e = 1 - (1 - Math.min(1, s.t)) ** 3; s.i.style.transform = `scale(${.1 + e})`; s.w.style.opacity = .6 * (1 - Math.min(1, s.t)) ** 1.3; if (s.t >= 1) s.w.remove(); }
    this.sparks = this.sparks.filter(s => s.t < 1);
    for (const [el, s] of this.loose) {
      for (let i = 0, h = dt / 4; i < 4; i++) {
        s.vy += (-700 * s.y - 13 * s.vy) * h; s.y += s.vy * h;
        s.va += (-620 * s.a - 11 * s.va) * h; s.a += s.va * h;
        s.vz += (-900 * s.z - 15 * s.vz) * h; s.z += s.vz * h;
      }
      s.glow = Math.max(0, s.glow - dt / .5);
      const { p } = s, still = !s.glow && Math.abs(s.y) + Math.abs(s.vy) / 26 + Math.abs(s.a) + Math.abs(s.va) / 25 + 20 * (Math.abs(s.z) + Math.abs(s.vz) / 30) < .25;
      const done = p.row?.classList.contains('done'), ink = p.text || (p.row ? null : el);
      if (still) { el.style.translate = el.style.rotate = el.style.scale = el.style.transformOrigin = el.style.boxShadow = ''; if (ink) ink.style.color = ''; this.loose.delete(el); if (p.row && ![...this.loose.values()].some(o => o.p.row === p.row)) p.row.classList.remove('jolt'); continue; }
      el.style.translate = `0 ${s.y.toFixed(2)}px`; el.style.rotate = `${s.a.toFixed(2)}deg`; el.style.scale = (1 + s.z).toFixed(3);
      if (ink) ink.style.color = s.glow ? `color-mix(in srgb, ${done ? '#fff' : s.color} ${Math.round(s.glow * 78)}%, ${done ? '#111113' : 'var(--ink)'})` : '';
      if (p.knob && el.classList.contains('sock')) el.style.boxShadow = s.glow ? `0 0 0 ${(9 * (1 - s.glow)).toFixed(1)}px color-mix(in srgb, ${s.color} ${Math.round(s.glow * 90)}%, transparent), inset 0 0 0 21px color-mix(in srgb, ${s.color} ${Math.round(s.glow * 80)}%, transparent)` : '';
    }
  }
}
