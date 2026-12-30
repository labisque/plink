import * as D from './store.js';
import { World, turn, randomQuat } from './physics.js';
import { Renderer, snapshot, look, COLORS, DAY_COLORS } from './marbles.js';
import * as A from './sound.js';
import { BASICS } from './basics.js';
import { Pinball } from './pinball.js';

const home = /(^|\.)github\.io$|^localhost$|^127\./.test(location.hostname);   // else it is the try-out page
const $ = i => document.getElementById(i), root = document.documentElement;
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
const el = (tag, props = {}, ...kids) => {
  const n = document.createElement(tag);
  for (const [k, v] of Object.entries(props)) {
    if (k === 'on') for (const e in v) n.addEventListener(e, v[e]);
    else if (k === 'css') for (const p in v) n.style.setProperty(p, v[p]);
    else if (k in n && k !== 'list' && k !== 'switch') n[k] = v; else n.setAttribute(k, v);
  }
  n.append(...kids.flat().filter(x => x !== null && x !== false && x !== undefined));
  return n;
};
const icon = (d, cls = '') => { const s = el('span'); s.innerHTML = `<svg class="${cls}" viewBox="0 0 24 24" aria-hidden="true">${d}</svg>`; return s.firstChild; };   // fixed drawings only
const CHECK = '<path d="M5 12.500l4.700 4.700L19 7.500"/>', MORE = '<path d="M5.500 12h.01M12 12h.01M18.500 12h.01" stroke-width="3.600"/>', CLOSE = '<path d="M6 6l12 12M18 6L6 18"/>', RIGHT = '<path d="M9 5l7 7-7 7"/>';
const s_ = (n, one, many = one + 's') => `${n} ${n === 1 ? one : many}`;
const fmt = (day, o) => D.dateOf(day).toLocaleDateString('en-GB', o);
const DAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];

// ---------- the pit
const world = new World(), glass = new Renderer($('glass'));
const pin = new Pinball(world, $('scroll'));
pin.onHit = (b, n, p) => A.ping(n + (b.fly?.from || 0), p.knob);
pin.onLand = (b, n) => A.land(n);
glass.onRestore = () => kick();
const water = $('water').getContext('2d');
let W = 0, H = 0, pitTop = 0, dpr = 1, running = false, before = 0, flooding = null, held = null;
const BASE = { 1: 12.5, 2: 18, 3: 26 };
const radius = m => m.k === 'steelie' ? 19 : m.k ? [21, 23, 26][D.levelOf(m.k)] : BASE[m.s || 2];

function measure() {
  const all = $('glass'), pit = $('pit');
  if (!pit.offsetHeight) return;
  W = all.offsetWidth; H = all.offsetHeight;       // not innerHeight: that can shrink with the keyboard
  dpr = Math.min(2.5, devicePixelRatio || 1);
  glass.size(W, H, dpr);
  const c = $('water'); c.width = W * Math.min(2, dpr); c.height = H * Math.min(2, dpr);
  pitTop = pit.offsetTop;
  world.x0 = pit.offsetLeft + 1; world.x1 = pit.offsetLeft + pit.offsetWidth - 1;
  world.H = H; world.lid = pitTop + 1; world.floor = pitTop + pit.offsetHeight - 2; world.corner = 42;
  const a = $('add');
  world.statics = [{ x: W / 2, y: a.offsetTop + a.offsetHeight / 2, r: a.offsetWidth / 2 + 1.5, add: true }];
  for (const b of world.bodies) { b.x = Math.min(world.x1 - b.r, Math.max(world.x0 + b.r, b.x)); b.y = Math.min(world.floor - b.r, b.y); }
  fit(); pin.clear(); kick();
}
// Many marbles in one week get a little smaller, so that the pit never overflows.
let scale = 1;
function fit() {
  const area = world.bodies.reduce((s, b) => s + (b.rec && !b.dying ? radius(b.rec) ** 2 * 4 : 0), 0), room = W * (world.floor - pitTop) * .62;
  scale = Math.min(1, Math.sqrt(room / Math.max(1, area)));
  for (const b of world.bodies) if (b.rec && !b.hold && !b.dying) b.want = radius(b.rec) * scale;
}
function put(rec, o) {
  const b = world.add({ rec, look: look(rec), r: radius(rec) * scale, heavy: rec.k === 'steelie' || rec.k === 'gold' ? 3 : 1, ...o });
  fit(); kick();
  return b;
}
world.onHit = (v, a, b, s) => {
  if (s?.add && v > 260) { const n = $('add'); n.classList.add('hit'); setTimeout(() => n.classList.remove('hit'), 90); }
  if (b.y > -20) A.clink(v, Math.min(a ? a.r : 40, b.r), !a, b.rec?.k === 'steelie' || a?.rec?.k === 'steelie');
};

let slow = 0;
function kick() { world.wake(); if (!running) { running = true; before = performance.now(); requestAnimationFrame(frame); } }
function frame(t) {
  const dt = Math.min(.034, Math.max(.001, (t - before) / 1000));
  const last = before; before = t;
  if (flooding) flow(dt);
  pin.step(dt);
  world.step(dt);
  for (const b of world.bodies) if (b.dying && b.r < 2) world.remove(b);
  paint(dt);
  if (t - last > 45 && t < showing && ++slow > 24 && dpr > 1.3) { slow = 0; dpr = Math.max(1.3, dpr * .75); glass.size(W, H, dpr); }      // an older phone: softer, not slower
  if (world.asleep && !flooding && !held && !pin.busy) { running = false; live(); return; }
  requestAnimationFrame(frame);
}
// Epic and legendary marbles stay alive while the box is at rest: a calm 24 pictures a second, none while nobody looks.
let alive = 0;
function live() {
  clearTimeout(alive);
  if (calm || running || document.hidden || !world.bodies.some(b => b.look.gem)) return;
  alive = setTimeout(() => { if (running) return; if ($('shelf').hidden) paint(.042); live(); }, $('shelf').hidden ? 42 : 400);
}
document.addEventListener('visibilitychange', () => live());
function paint(dt) {
  const list = [];
  held?.step(dt);                                  // the last step ends the hold
  if (held) list.push(held.draw());
  else for (const b of world.bodies) {
    if (b.y < -60) continue;
    const deep = root.classList.contains('wet') ? 0 : Math.min(1, Math.max(0, (b.y - pitTop) / 40));
    list.push({ x: b.x, y: b.y, r: b.r, q: b.q, look: b.look, glow: deep * .3, e: b.look.gem ? b.e = (b.e || 0) + (Math.min(1, Math.hypot(b.vx || 0, b.vy || 0) / 700) - (b.e || 0)) * Math.min(1, dt * 5) : 0 });
  }
  list.sort((a, b) => a.r - b.r);
  glass.draw(list);
  if (teller) overMarble();
}

// poke, grab and throw
let finger = null, touch = null;                  // touch: this may become a tap on one marble
$('pit').addEventListener('pointerdown', e => {
  A.unlock();
  let near = null, best = 46;
  for (const b of world.bodies) { const d = Math.hypot(b.x - e.clientX, b.y - e.clientY) - b.r; if (d < best) { best = d; near = b; } }
  if (near) { finger = near; near.grab = { x: e.clientX, y: e.clientY }; $('pit').setPointerCapture(e.pointerId); }
  touch = near && best < 14 && near !== teller ? { b: near, x: e.clientX, y: e.clientY, t: performance.now() } : null;
  hush();
  kick();
});
$('pit').addEventListener('pointermove', e => { if (finger) { finger.grab = { x: e.clientX, y: e.clientY }; world.wake(); } });
for (const n of ['pointerup', 'pointercancel']) $('pit').addEventListener(n, e => {
  if (finger) finger.grab = null;
  finger = null;
  const t = touch; touch = null;
  if (t && n === 'pointerup' && performance.now() - t.t < 400 && Math.hypot(e.clientX - t.x, e.clientY - t.y) < 12) tell(t.b);
});

// ---------- where a marble came from
const when = m => {
  const day = m.d === D.today() ? 'Today' : m.d === D.plus(D.today(), -1) ? 'Yesterday' : fmt(m.d, { weekday: 'long', day: 'numeric', month: 'long', ...(m.d.slice(0, 4) === D.today().slice(0, 4) ? {} : { year: 'numeric' }) });
  return m.h ? `${day}, ${m.h}` : day;             // the oldest marbles know only their day
};
const taskOf = m => (m.k && m.n) || D.byId(m.i)?.title || m.n || '';
const how = m => {
  const name = taskOf(m);
  if (!m.i) return 'For finishing the whole day';
  if (m.u || (m.k === 'steelie' && D.byId(m.i)?.kind === 'break')) return name ? `For riding out an urge: ${name}` : 'For riding out an urge';
  return name ? `For ticking “${name}”` : 'For a task that you deleted';
};
let teller = null, tellT;                            // the marble that is telling its story
function hush() { teller = null; $('tell').hidden = true; clearTimeout(tellT); }
function tell(b) {
  const m = b.rec, n = $('tell');
  if (b.dying || b.hold || b.fly || !D.S.marbles.includes(m)) return;
  const tier = D.levelOf(m.k), f = m.k && D.all[tier].find(f => f.id === m.k);
  n.replaceChildren(el('div', {}, f
    ? [el('strong', {}, f.name, el('em', {}, '  ' + ['Rare', 'Epic', 'Legendary'][tier])), el('span', {}, how(m)), el('span', {}, when(m))]
    : [el('strong', {}, taskOf(m) || (m.i ? 'A task that you deleted' : 'A marble')), el('span', {}, when(m))]));
  n.style.setProperty('--c', f ? '#fff' : COLORS[m.c] || '#fff');
  teller = b; n.hidden = false; overMarble();
  if (!calm) b.vy = -190;                          // it hops when it is spoken to
  A.tap(); kick();
  clearTimeout(tellT); tellT = setTimeout(hush, f ? 6500 : 4500);
}
// The bubble stays over its marble, inside the screen.
function overMarble() {
  const n = $('tell'), w = n.offsetWidth, h = n.offsetHeight, x = Math.min(W - 12 - w, Math.max(12, teller.x - w / 2));
  if (teller.dying || !world.bodies.includes(teller)) return hush();
  n.style.transform = `translate(${x.toFixed(1)}px, ${Math.max(60, teller.y - teller.r - 15 - h).toFixed(1)}px)`;
  n.style.setProperty('--tail', Math.min(w - 22, Math.max(22, teller.x - x)) + 'px');
}
addEventListener('pointerdown', e => { if (teller && !$('pit').contains(e.target)) hush(); }, { capture: true, passive: true });
// On the shelf: the marble, large and alive, with every time that it was found.
function card(f, tier) {
  const n = $('card'), c = el('canvas'), found = D.S.marbles.filter(m => m.k === f.id).reverse(), size = 280, r0 = [92, 94, 62][tier], shown = look({ k: f.id, x: 5 }), from = performance.now();
  let last = 0;
  const shut = () => { n.hidden = true; n.replaceChildren(); removeEventListener('keydown', esc); }, esc = e => { if (e.key === 'Escape') shut(); };
  const turn = t => {
    if (n.hidden) return;
    if (t - last > 30) { last = t; const a = .5 + (calm ? 0 : (t - from) / 2600), k = Math.sin(a / 2); snapshot(c, [{ x: size / 2, y: size / 2, r: r0, q: [.28 * k, .94 * k, .19 * k, Math.cos(a / 2)], look: shown }], size, size, undefined, t / 1000 % 3600); }
    if (!calm) requestAnimationFrame(turn);
  };
  n.style.setProperty('--b', f.c[1] || f.c[0]);
  n.setAttribute('aria-label', f.name);
  n.replaceChildren(c, el('h2', {}, f.name), el('p', { className: 'level' }, ['Rare', 'Epic', 'Legendary'][tier] + (found.length > 1 ? `, found ${found.length} times` : '')),
    el('ul', {}, found.slice(0, 4).map(m => el('li', {}, el('strong', {}, how(m)), el('span', {}, when(m)))), found.length > 4 && el('li', {}, el('span', {}, `and ${found.length - 4} more`))),
    el('button', {}, 'Close'));
  n.onclick = shut; addEventListener('keydown', esc);
  n.hidden = false; n.scrollTop = 0; A.tap(); turn(performance.now());
}

// tilt
let moving = false;                                // the phone really sends its movements
function onTilt(e) {
  const a = e.accelerationIncludingGravity;
  if (!a || a.x === null) return;
  moving = true; $('bTilt').hidden = true;
  const turned = screen.orientation?.angle === 90 || screen.orientation?.angle === 270;
  if (turned) return;
  const gx = a.x / 9.8, gy = -a.y / 9.8;
  if (Math.hypot(gx - world.gx, gy - world.gy) > .05) { world.gx = Math.max(-1.6, Math.min(1.6, gx)); world.gy = Math.max(-1.6, Math.min(1.6, gy)); kick(); }
}
async function tilt(on) {
  removeEventListener('devicemotion', onTilt); moving = false; $('bTilt').hidden = true;
  world.gx = 0; world.gy = 1; kick();
  if (!on) return true;
  try {
    if (typeof DeviceMotionEvent === 'undefined') return false;
    if (DeviceMotionEvent.requestPermission && await DeviceMotionEvent.requestPermission() !== 'granted') return false;
    addEventListener('devicemotion', onTilt);
    return true;
  } catch { return false; }
}

// ---------- the flood, when all is done
function flood() {
  if (calm) { root.classList.add('full'); hero(); reward(); return; }
  flooding = { t: 0, bubbles: Array.from({ length: 26 }, () => ({ x: Math.random() * W, y: H + Math.random() * H * .9, r: 2 + Math.random() * 7, s: 90 + Math.random() * 190 })) };
  A.flood(); kick();
  $('scroll').scrollTo({ top: 0, behavior: 'smooth' });
}
const ease = x => x < .5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2;
function flow(dt) {
  const f = flooding, t = f.t += dt, top = H * .2, k = Math.min(2, dpr);
  const level = t < 2.1 ? H + 20 - (H + 20 - top) * ease(t / 2.1) : t < 2.5 ? top : top - (top + 90) * ease(Math.min(1, (t - 2.5) / .5));
  const amp = 16 * Math.min(1, t * 2);
  const wave = (x, o = 0) => level + amp * (Math.sin(x / 58 + t * 5.200 + o) * .7 + Math.sin(x / 31 - t * 6.700 + o * 2) * .35) + (x / W - .5) * 46 * Math.sin(t * 3.100 + 1) * Math.exp(-t * .6);
  world.surface = t < 2.6 ? wave : null;
  if (level < H * .34) root.classList.add('wet');
  water.setTransform(k, 0, 0, k, 0, 0);
  water.clearRect(0, 0, W, H);
  const body = (o, lift, alpha) => {
    water.globalAlpha = alpha; water.beginPath(); water.moveTo(0, H);
    for (let x = 0; x <= W + 8; x += 8) water.lineTo(x, wave(x, o) - lift);
    water.lineTo(W, H); water.fill();
  };
  water.fillStyle = f.color ||= dayColor();
  body(2.4, 20, .4); body(0, 0, 1);
  water.fillStyle = '#fff'; water.globalAlpha = .38;
  for (const b of f.bubbles) {
    b.y -= b.s * dt; b.x += Math.sin(t * 4 + b.r) * 16 * dt;
    if (b.y > wave(b.x) + b.r) { water.beginPath(); water.arc(b.x, b.y, b.r, 0, 7); water.fill(); }
  }
  water.globalAlpha = 1;
  if (t > 3.05) {
    flooding = null; world.surface = null;
    const pit = $('pit'); pit.classList.add('down');
    root.classList.add('full'); root.classList.remove('wet');
    water.clearRect(0, 0, W, H); hero(); theme();
    pit.offsetHeight; pit.classList.remove('down');
    setTimeout(reward, 1250);
  }
}
function reward() { reveal(D.give({ k: D.rare() }), W / 2, H + 40); D.save(); hero(); }

// A find comes to the middle, shows itself, then drops in with the others. The better it is, the more room it takes.
let showing = 0;                                   // until when the middle is taken: finds wait for each other
function reveal(rec, x, y) {
  const tier = D.levelOf(rec.k), f = D.all[tier].find(f => f.id === rec.k), n = $('found'), stage = $('stage'), now = performance.now();
  if (now < showing) { setTimeout(() => reveal(rec, x, y), showing - now + 20); return; }
  if (!D.S.marbles.includes(rec)) return;          // undone while it waited
  const wait = calm ? 0 : [0, 420, 1900][tier], show = [2100, 3100, 4600][tier];
  showing = now + wait + show + 700;
  if (tier) {                                      // the lights go out, and only the marbles still shine
    stage.style.setProperty('--a', f.c[0]); stage.style.setProperty('--b', f.c[1]);
    stage.className = tier === 2 ? 'legendary' : 'epic'; stage.hidden = false;
    A.hush(tier); if (glass.gl) glass.warm(look(rec).gem);      // made ready in the dark
    if (tier === 2 && !calm) for (const [at, v] of [[250, 120], [950, 210], [1600, 330]]) setTimeout(() => quake(v), at);
  }
  const dawn = () => { stage.classList.add('off'); setTimeout(() => { stage.hidden = true; stage.className = ''; }, 600); };
  setTimeout(() => {
    if (!D.S.marbles.includes(rec)) { dawn(); return; }
    const b = put(rec, { x: tier ? W / 2 : x, y: tier ? H + 60 : y, ghost: true });
    b.hold = { x: W / 2, y: H * .38 }; b.want = Math.min([112, 118, 104][tier], W * [.28, .3, .265][tier]); b.sx = tier === 2 ? .35 : .9; b.sy = tier === 2 ? 1.3 : 2.1;
    if (tier && !calm) { stage.classList.add('on'); quake(tier === 2 ? 620 : 330); }
    A.find(tier);
    const of = D.all[tier].length, have = D.found(tier), word = ['rare', 'epic', 'legendary'][tier];
    n.replaceChildren(el('span', {}, f.name, el('small', {}, tier ? el('b', {}, word[0].toUpperCase() + word.slice(1)) : '', tier ? `, ${have} of ${of} found` : have === of ? `All ${of} found` : `${have} of ${of} rare marbles found`)));
    n.className = word; n.hidden = false; n.style.animation = 'none'; n.offsetHeight; n.style.animation = '';
    setTimeout(() => {
      n.hidden = true; if (tier) dawn();
      if (b.dying) return;
      b.hold = null; b.sx = b.sy = 0; b.want = radius(rec) * scale; b.vy = -260; b.vx = (Math.random() - .5) * 200;
      setTimeout(() => { b.ghost = false; if (pinball()) { b.shade = f.c[0]; pin.fly(b); } fit(); kick(); }, 260); kick();
    }, show);
  }, wait);
}
// Everything in the box jumps.
function quake(v) { for (const b of world.bodies) if (!b.hold && !b.ghost && !b.fly) { b.vy = -v * (.55 + .6 * Math.random()); b.vx = (b.vx || 0) + (Math.random() - .5) * v * .5; } A.thump(v / 620); kick(); }

// ---------- the list
const dayColor = () => DAY_COLORS[D.dateOf(D.today()).getDay()];
function theme() {
  root.style.setProperty('--day', dayColor());
  root.classList.toggle('full', !!D.S.perfect[D.today()] && !flooding);
  document.querySelector('meta[name=theme-color]').content = getComputedStyle(document.body).backgroundColor;
}
function meta(it) {
  const p = [], done = D.isDone(it);
  if (it.kind === 'build') {
    const r = D.run(it);
    if (it.times > 1) p.push(`${Math.min(it.times, D.count(it, D.today()))} of ${it.times}`);
    if (r.now > 1) p.push(`${r.now} in a row`);
    if (D.entry(D.today(), it.id)?.tiny) p.push('tiny version');
    else if (it.tiny && !done) p.push(`or just ${it.tiny.charAt(0).toLowerCase() + it.tiny.slice(1)}`);
    else if (it.days && p.length < 2) p.push(it.days.map(d => DAYS[d - 1]).join(', '));
  } else if (it.kind === 'break') p.push(D.clear(it) ? `${s_(D.clear(it), 'day')} clear` : 'Day one');
  else { const n = D.between(it.when || it.created, D.today()); if (n > 0 && !done) p.push(`waiting ${s_(n, 'day')}`); }
  return p.join(' · ');
}
const rows = new Map();
function rowFor(it) {
  const input = el('input', { type: 'checkbox', on: { change: () => press(it, li) } });
  input.setAttribute('switch', '');              // on iPhone a tap on this control gives a real haptic tick
  const less = it.times > 1 ? el('label', { className: 'less', 'aria-label': `One less: ${it.title}` }, el('input', { type: 'checkbox', switch: '', on: { change: () => fewer(it, li) } }), icon('<path d="M6 12h12" stroke-width="3"/>')) : null;
  const ring = icon('<circle cx="12" cy="12" r="10.700" stroke-width="2.700"/>', 'ring');
  ring.firstChild.setAttribute('pathLength', '116');
  const li = el('div', { className: `row ${it.kind}`, css: { '--c': COLORS[it.color] } },
    el('span', { className: 'fill' }),
    el('label', { className: 'tap' }, input, el('span', { className: 'sock' }, it.times > 1 ? ring : null, icon(CHECK, 'ck'), it.times > 1 ? el('b') : null),
      el('span', { className: 'tx' }, el('strong', {}, it.title), el('small'))),
    less,
    it.kind === 'break' ? el('button', { className: 'urgeB', on: { click: () => urge(it) } }, 'Urge') : null,
    el('button', { className: 'side', 'aria-label': `More about ${it.title}`, on: { click: () => it.kind === 'once' ? editor(it) : details(it) } }, icon(MORE)));
  rows.set(it.id, li);
  sync(it, li);
  return li;
}
function sync(it, li) {
  const done = D.isDone(it), m = meta(it), small = li.querySelector('small');
  li.classList.toggle('done', done);
  li.querySelector('.tap input').checked = done;
  small.textContent = m; small.hidden = !m;
  if (it.times > 1) {
    const n = Math.min(it.times, D.count(it, D.today()));
    li.querySelector('.ring').style.strokeDashoffset = done ? 116 : 116 * (1 - n / it.times);
    li.querySelector('.ring').style.opacity = n && !done ? 1 : 0;
    li.querySelector('.sock b').textContent = done ? '' : it.times - n;
    li.querySelector('.ck').style.position = 'absolute';
    li.querySelector('.less').style.visibility = n ? '' : 'hidden';
  }
}
function render() {
  const v = D.visible(), box = $('list'), later = D.later();
  rows.clear();
  const part = (name, items) => items.length ? el('section', {}, el('h2', {}, name), items.map(rowFor)) : null;
  const kids = [part('Build', v.build), part('Break', v.break), part('Once', v.once)].filter(Boolean);
  if (!D.S.items.length) kids.push(el('div', { className: 'empty' },
    el('p', {}, 'Nothing here yet. Tell Claude what you want to do more, do less and get done, or tap +.'),
    el('button', { className: 'big', on: { click: basics } }, 'Add the basics'),
    D.S.sync.key ? null : el('button', { className: 'big soft', on: { click: settings } }, 'Connect to Claude')));
  if (later.length) {
    const body = el('div', { hidden: !render.open }, later.map(it => el('div', { className: 'row once' }, el('label', { className: 'tap', on: { click: e => { e.preventDefault(); it.when = null; it.created = D.today(); D.save(); A.unlock(); A.tap(); render(); toast('Moved to today'); } } },
      el('span', { className: 'sock' }, icon('<path d="M12 19V6M6 11l6-6 6 6" style="stroke:currentColor;stroke-dasharray:none"/>')), el('span', { className: 'tx' }, el('strong', {}, it.title), el('small', {}, it.when === 'later' ? 'No date' : fmt(it.when, { weekday: 'short', day: 'numeric', month: 'short' })))),
    el('button', { className: 'side', 'aria-label': `Edit ${it.title}`, on: { click: () => editor(it) } }, icon(MORE)))));
    const b = el('button', { className: 'fold', 'aria-expanded': String(!!render.open), on: { click: () => { render.open = !render.open; body.hidden = !render.open; b.setAttribute('aria-expanded', String(render.open)); } } }, icon(RIGHT), `Later (${later.length})`);
    kids.push(b, body);
  }
  if (D.backupDue()) kids.unshift(el('div', { className: 'nudge' }, el('p', {}, D.S.saved ? 'Your last backup is over a week old.' : 'Your marbles are only on this phone.'),
    el('button', { on: { click: saveFile } }, 'Save a backup'), el('button', { className: 'dimB', on: { click: () => { D.S.later = D.now(); D.save(); render(); } } }, 'Not now')));
  if (!home || D.S.sample) kids.unshift(el('div', { className: 'nudge' }, el('p', {}, 'Try a find:'),
    ...[['Epic', 'e5'], ['Legendary', 'l1']].map(([n, k]) => el('button', { on: { click: () => { A.unlock(); if (performance.now() < showing) return; const m = D.give({ k }); D.save(); hero(); reveal(m, W / 2, H + 40); } } }, n)),
    ...[['Shoot six', 6]].map(([n, k]) => el('button', { on: { click: () => {
      A.unlock();
      const from = [...document.querySelectorAll('section .sock')].map(s => s.getBoundingClientRect()).filter(r => r.top > 60 && r.bottom < pitTop);
      for (let i = 0; i < k; i++) setTimeout(() => { const r = from[Math.floor(Math.random() * from.length)]; if (r) { shoot(D.give({ c: Math.floor(Math.random() * 8), s: 2 }), r.left + 21, r.top + 21, i === 0 && k > 1 ? true : undefined); D.save(); hero(); } }, i * 170);
    } } }, n))));
  if (D.S.sample) kids.push(el('p', { className: 'note' }, 'This is a sample list. ', el('button', { on: { click: () => { D.replaceAll({}); location.reload(); } } }, 'Start empty')));
  box.replaceChildren(...kids); pin.clear();
  $('date').textContent = fmt(D.today(), { weekday: 'long', day: 'numeric', month: 'long' });
  theme(); hero(true);
}
function basics() {
  A.unlock();
  for (const b of BASICS) if (!D.byId(b.id)) D.make(b);
  D.save(); render(); A.tick(.5, 1);
  [...rows.values()].forEach((li, i) => { li.style.animationDelay = i * 45 + 'ms'; li.style.animationFillMode = 'backwards'; li.classList.add('in'); });
  toast('Added. Change or delete any of them with the dots.');
}
const thisWeek = () => D.S.marbles.filter(m => D.weekOf(m.d) === D.weekOf(D.today())).length;
let shown = null;
function hero(still) {
  const all = D.visible().all, left = all.filter(i => !D.isDone(i)).length, t = D.S.marbles.filter(m => m.d === D.today()).length;
  const num = $('num'), text = !all.length ? '0' : left ? String(left) : 'Done';
  $('word').textContent = left ? 'to go' : all.length ? '' : 'to go';
  $('sub').textContent = t ? `${s_(t, 'marble')} today, ${thisWeek()} this week` : thisWeek() ? `${s_(thisWeek(), 'marble')} this week` : '';
  $('sub').hidden = !$('sub').textContent;
  if (text === shown) return;
  const old = shown; shown = text;
  if (still || calm || old === null) { num.replaceChildren(el('span', {}, text)); return; }
  const a = el('span', { className: 'old' }, old), b = el('span', {}, text), o = { duration: 420, easing: 'cubic-bezier(.3,1.5,.5,1)' };
  num.replaceChildren(b, a);
  a.animate([{ transform: 'none' }, { transform: 'translateY(-110%)' }], { ...o, easing: 'ease-in', duration: 180, fill: 'forwards' }).onfinish = () => a.remove();
  b.animate([{ transform: 'translateY(110%)' }, { transform: 'none' }], { ...o, delay: 90, fill: 'backwards' });
}

function press(it, li) {
  A.unlock();
  const was = D.isDone(it);
  if (was && it.times > 1) {                     // full: one tap more must not take one away
    sync(it, li); A.tap();
    li.querySelector('.less').animate([{ transform: 'none' }, { transform: 'scale(1.35)' }, { transform: 'none' }], 260);
    return;
  }
  if (was) { back(D.untick(it)); A.untick(); }
  else drop(it, li, D.tick(it));
  after(it, li, was);
}
function fewer(it, li) {
  A.unlock();
  if (!D.count(it, D.today())) return;
  back(D.untick(it)); A.untick(); after(it, li, true);
}
function drop(it, li, rec) {
  const r = li?.querySelector('.sock').getBoundingClientRect(), x = r ? r.left + r.width / 2 : W / 2, y = r ? r.top + r.height / 2 : 0;
  A.tick(D.share(), rec.s);
  if (rec.k) setTimeout(() => reveal(rec, x, y), 160);
  else if (pinball()) shoot(rec, x, y, D.visible().all.every(i => D.isDone(i)) || undefined);
  else put(rec, { x, y, vx: 60 + Math.random() * 190, vy: -420 - Math.random() * 120 });
}
const pinball = () => D.S.set.pinball && !calm;
function shoot(rec, x, y, high) {
  const b = put(rec, { x, y, shade: COLORS[rec.c] });
  pin.launch(b, high); A.launch();
}
function back(rec) {
  const b = rec && world.bodies.find(b => b.rec === rec);
  if (b?.hold) $('found').hidden = true;                 // undone while it was still being shown
  if (b) { b.dying = true; b.ghost = true; b.hold = b.grab = b.fly = null; b.want = 0; b.vy = -260; }
  fit(); kick();
}
function after(it, li, was) {
  if (li?.isConnected) { li.classList.remove('go'); li.offsetHeight; li.classList.add('go'); sync(it, li); }
  hero(); theme(); pin.clear();
  const all = D.visible().all, t = D.today();
  if (!was && all.length && all.every(i => D.isDone(i)) && !D.S.perfect[t]) {
    D.S.perfect[t] = 1; D.save();
    root.classList.remove('full');
    const began = performance.now(), go = () => (pin.flying || performance.now() < showing) && performance.now() - began < 9000 ? setTimeout(go, 50) : flood();       // the last marble first plays its way down
    setTimeout(go, calm ? 0 : 620);
  }
}

// ---------- sheets
function sheet(...kids) {
  const s = $('sheet');
  s.replaceChildren(...kids.flat().filter(Boolean));
  if (s.hidden) { s.hidden = false; $('shade').hidden = false; }
  s.scrollTop = 0; s.style.transform = '';
  $('toast').hidden = true;
}
function shut() { $('sheet').hidden = true; $('shade').hidden = true; document.activeElement?.blur(); }
// Keep the sheet inside what the keyboard leaves free, and the field that is being typed in inside the sheet.
const view = window.visualViewport;
function place(h, shift) {
  const s = $('sheet'), full = $('glass').offsetHeight, up = full - h > 120;
  root.classList.toggle('typing', up);
  root.style.setProperty('--seen', shift + 'px');
  s.style.bottom = Math.max(0, full - h - shift) + 'px';
  s.style.maxHeight = up ? h - 8 + 'px' : '';
  const f = document.activeElement;
  if (up && s.contains(f) && f.matches('input,textarea')) {
    const a = s.getBoundingClientRect(), b = f.getBoundingClientRect(), foot = s.querySelector('.foot')?.offsetHeight || 0;
    if (b.bottom > a.bottom - foot - 14) s.scrollTop += b.bottom - a.bottom + foot + 14;
    else if (b.top < a.top + 40) s.scrollTop -= a.top + 40 - b.top;
  }
  return up;
}
let rising = 0;
function follow() {
  if (!view || view.scale > 1.01) return;
  if (performance.now() < rising && $('glass').offsetHeight - view.height <= 120) return;      // the keyboard is on its way
  if (place(view.height, view.offsetTop)) D.S.set.free = Math.round(view.height);
}
// The size it had last time is used at once, so that the phone has no reason to push the page up.
function ahead() { if (view && D.S.set.free && navigator.maxTouchPoints) { rising = performance.now() + 750; place(D.S.set.free, 0); setTimeout(follow, 800); } }
view?.addEventListener('resize', follow); view?.addEventListener('scroll', follow);
$('sheet').addEventListener('focusin', () => { setTimeout(follow, 60); setTimeout(follow, 400); });
$('sheet').addEventListener('focusout', () => setTimeout(() => { if (!document.activeElement?.matches('input,textarea')) { scrollTo(0, 0); follow(); } }, 80));
$('shade').addEventListener('click', shut);
addEventListener('keydown', e => { if (e.key === 'Escape') { shut(); $('shelf').hidden = true; } });
{ let y0 = null; const s = $('sheet');
  s.addEventListener('touchstart', e => { y0 = s.scrollTop <= 0 ? e.touches[0].clientY : null; }, { passive: true });
  s.addEventListener('touchmove', e => { if (y0 !== null) { const d = e.touches[0].clientY - y0; if (d > 0) s.style.transform = `translateY(${d}px)`; } }, { passive: true });
  s.addEventListener('touchend', e => { if (y0 !== null) { const d = e.changedTouches[0].clientY - y0; if (d > 110) shut(); else { s.style.transition = 'transform .25s'; s.style.transform = ''; setTimeout(() => s.style.transition = '', 260); } } y0 = null; }); }

const seg = (opts, val, set, many) => {
  const b = opts.map(([v, t, name]) => el('button', { type: 'button', 'aria-label': name || t, 'aria-pressed': String(many ? val.includes(v) : val === v), on: { click: () => {
    if (many) { val = val.includes(v) ? val.filter(x => x !== v) : [...val, v]; b.forEach((n, i) => n.setAttribute('aria-pressed', String(val.includes(opts[i][0])))); }
    else { val = v; b.forEach((n, i) => n.setAttribute('aria-pressed', String(opts[i][0] === v))); }
    A.unlock(); A.tap(); set(val);
  } } }, t));
  return el('div', { className: 'seg' }, b);
};

function times(d) {
  const few = [1, 2, 3, 4, 6, 8], box = el('input', { className: 'num', inputMode: 'numeric', pattern: '[0-9]*', maxLength: 2, placeholder: 'Other', 'aria-label': 'Another number', value: few.includes(d.times) ? '' : d.times });
  const s = seg(few.map(n => [n, String(n)]), d.times, v => { d.times = v; box.value = ''; mark(); });
  const mark = () => box.setAttribute('aria-pressed', String(!!box.value));
  box.addEventListener('input', () => {
    box.value = box.value.replace(/\D/g, '').replace(/^0+/, '');
    if (+box.value > D.MOST) { box.value = D.MOST; toast(`${D.MOST} a day at most`); }
    d.times = +box.value || 1; mark();
    s.querySelectorAll('button').forEach((b, i) => b.setAttribute('aria-pressed', String(!box.value && few[i] === d.times)));
  });
  s.append(box); s.classList.add('seven'); mark();
  return s;
}
function editor(it) {
  const fresh = !it, d = it ? { ...it } : { kind: editor.last || 'once', title: '', days: null, times: 1, size: 2, tiny: '', when: null, color: null, since: D.today() };
  const rest = el('div'), title = el('textarea', { className: 'field', rows: 1, placeholder: 'What is it?', value: d.title, 'aria-label': 'What is it?', enterKeyHint: fresh ? 'done' : 'done', on: {
    input: () => { title.style.height = 'auto'; title.style.height = title.scrollHeight + 'px'; d.title = title.value; },
    keydown: e => { if (e.key === 'Enter') { e.preventDefault(); keep(); } } } });
  const extra = () => {
    const k = d.kind, all = [1, 2, 3, 4, 5, 6, 7], tm = D.plus(D.today(), 1);
    const when = !d.when || d.when <= D.today() ? 'now' : d.when === tm ? 'tm' : 'later';
    rest.replaceChildren(...[
      k === 'once' && [el('p', { className: 'lab' }, 'When'), seg([['now', 'Today'], ['tm', 'Tomorrow'], ['later', 'Later']], when, v => { d.when = v === 'now' ? null : v === 'tm' ? tm : 'later'; })],
      k === 'build' && [el('p', { className: 'lab' }, 'Days'), seg(DAYS.map((n, i) => [i + 1, n[0], n]), d.days || all, v => { d.days = v.length ? v : all; }, true),
        el('p', { className: 'lab' }, 'Times a day'), times(d),
        el('p', { className: 'lab' }, 'Tiny version, for bad days'), el('input', { className: 'field sm', placeholder: 'One page, one push-up', value: d.tiny, 'aria-label': 'Tiny version', on: { input: e => { d.tiny = e.target.value; } } })],
      k === 'break' && [el('p', { className: 'lab' }, 'Clear since'), el('input', { className: 'field sm', type: 'date', max: D.today(), value: d.since, 'aria-label': 'Clear since', on: { input: e => { if (e.target.value) d.since = e.target.value; } } })],
      k !== 'break' && [el('p', { className: 'lab' }, 'How big a deal'), seg([[1, 'Small'], [2, 'Normal'], [3, 'Huge']], d.size, v => { d.size = v; })],
      !fresh && [el('p', { className: 'lab' }, 'Color'), el('div', { className: 'dots' }, COLORS.map((c, i) => el('button', { 'aria-label': 'Color ' + (i + 1), 'aria-pressed': String(d.color === i), css: { '--c': c }, on: { click: e => { d.color = i; [...e.currentTarget.parentNode.children].forEach((n, j) => n.setAttribute('aria-pressed', String(i === j))); } } }, el('i'))))],
    ].flat().filter(Boolean));
  };
  const keep = () => {
    d.title = title.value.trim();
    if (!d.title) { title.focus(); return; }
    A.unlock();
    if (d.color === null) delete d.color;
    if (fresh) {
      const n = D.make(d); D.S.sample = D.S.sample || undefined; D.save(); editor.last = d.kind; render(); A.tap();
      rows.get(n.id)?.classList.add('in'); rows.get(n.id)?.scrollIntoView({ block: 'nearest' });
      toast(`Added “${n.title.length > 28 ? n.title.slice(0, 27) + '…' : n.title}”`);
      d.title = title.value = ''; d.color = null; title.style.height = 'auto'; title.focus();
    } else { Object.assign(it, D.clean(d)); D.save(); render(); shut(); }
  };
  const move = n => { const g = D.visible().all.filter(x => x.kind === it.kind), i = g.indexOf(it), o = g[i + n]; if (!o) return; g.splice(i, 1); g.splice(i + n, 0, it); g.forEach((x, j) => { x.order = j + ({ build: 0, break: 1e3, once: 2e3 })[x.kind]; }); D.save(); render(); A.tap(); };
  let sure = false;
  extra();
  sheet(!fresh && el('h2', {}, 'Edit'), title,
    el('p', { className: 'lab' }, 'What kind'), seg([['build', 'Build'], ['break', 'Break'], ['once', 'Once']], d.kind, v => { d.kind = v; extra(); }), rest,
    el('div', { className: 'foot' }, el('button', { className: 'big', on: { click: keep } }, fresh ? 'Add' : 'Save')),
    !fresh && el('div', { className: 'two' }, el('button', { className: 'big soft', on: { click: () => move(-1) } }, 'Move up'), el('button', { className: 'big soft', on: { click: () => move(1) } }, 'Move down')),
    !fresh && el('button', { className: 'big red', on: { click: e => { if (!sure) { sure = true; e.target.textContent = 'Tap again to delete'; return; } D.drop(it.id); D.save(); render(); shut(); } } }, 'Delete'));
  if (fresh) { ahead(); title.focus({ preventScroll: true }); }
}

function bits(it, n) {
  const slips = new Set((D.S.slips[it.id] || []).map(t => { const d = new Date(t - 4 * 36e5); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; }));
  return Array.from({ length: n }, (_, i) => {
    const day = D.plus(D.today(), i - n + 1);
    if (it.kind === 'break') return slips.has(day) ? 'slipped' : day >= (it.first || it.created) && (day >= it.since || D.count(it, day)) ? 'on' : D.count(it, day) ? 'on' : '';
    return D.count(it, day) ? 'on' : D.isDue(it, day) ? '' : 'off';
  });
}
function details(it) {
  const t = D.today(), r = D.run(it), brk = it.kind === 'break', tiny = it.tiny && !D.isDone(it);
  const fact = (n, w) => el('div', {}, el('b', {}, String(n)), el('span', {}, w));
  const week = el('div', { className: 'week', css: { '--c': COLORS[it.color] } }, Array.from({ length: 7 }, (_, i) => {
    const day = D.plus(t, i - 6), e = D.entry(day, it.id), ok = D.count(it, day) >= it.times;
    return el('button', { className: ok ? 'on' : e ? 'half' : '', 'aria-label': `${fmt(day, { weekday: 'long' })}, ${ok ? 'done' : 'not done'}`, on: { click: () => {
      A.unlock();
      if (ok) while (D.count(it, day)) back(D.untick(it, day));
      else { for (let n = 0; D.count(it, day) < it.times; n++) { const m = D.tick(it, { day }); if (D.weekOf(day) === D.weekOf(t)) put(m, { x: W * (.2 + .6 * Math.random()), y: -20 - n * 40, vy: 300 }); } A.tick(D.share(), 1); }
      if (it.created > day) { it.created = day; D.save(); }
      render(); after(it, null, day !== t || ok); details(it);
    } } }, el('i'), DAYS[D.weekday(day) - 1]);
  }));
  const lead = 7 - D.weekday(t), grid = [...bits(it, 84 - lead), ...Array(lead).fill('gone')];
  sheet(el('h2', {}, it.title),
    el('p', { className: 'lead' }, brk ? `Clear since ${fmt(it.since, { day: 'numeric', month: 'long' })}` : (it.days ? it.days.map(d => DAYS[d - 1]).join(', ') : 'Every day') + (it.times > 1 ? `, ${it.times} times` : '')),
    el('div', { className: 'facts' }, brk ? [fact(D.clear(it), 'days clear'), fact(Math.max(it.best || 0, D.clear(it)), 'best'), fact((D.S.slips[it.id] || []).length, 'slips')] : [fact(r.now, 'in a row'), fact(r.best, 'best'), fact(D.total(it), 'days done')]),
    week,
    el('div', { className: 'grid', css: { '--c': COLORS[it.color] }, role: 'img', 'aria-label': 'The last 12 weeks' }, grid.map(c => el('i', { className: c }))),
    tiny && el('button', { className: 'big', on: { click: () => { shut(); const li = rows.get(it.id); A.unlock(); drop(it, li, D.tick(it, { tiny: true })); after(it, li, false); } } }, `Count the tiny version: ${it.tiny}`),
    brk && el('button', { className: 'big', on: { click: () => { shut(); urge(it); } } }, 'Ride out an urge'),
    brk && el('button', { className: 'big soft', on: { click: () => { A.unlock(); const n = D.clear(it); back(D.slip(it)); A.slip(); render(); shut(); toast(n ? `Logged. Your ${s_(n, 'day')} still count${n === 1 ? 's' : ''}, and the marbles stay.` : 'Logged. The marbles stay.'); } } }, 'I slipped'),
    el('button', { className: 'big soft', on: { click: () => editor(it) } }, 'Edit'));
}

const copy = async (text, ok, box) => {
  try { await navigator.clipboard.writeText(text); toast(ok); }
  catch { if (box) { box.value = text; box.select(); toast('Copy it from the box'); } else toast('Copying is not allowed here'); }
};
// A backup is a plain text file. On iPhone the share sheet offers "Save to Files", which can be iCloud Drive.
async function saveFile() {
  const name = `Plink backup ${D.today()}.txt`, text = D.backup(), done = () => { D.S.saved = D.now(); D.save(); render(); toast('Backup saved'); };
  const file = new File([text], name, { type: 'text/plain' });
  if (navigator.canShare?.({ files: [file] })) {
    try { await navigator.share({ files: [file] }); done(); return true; }
    catch (e) { if (e.name === 'AbortError') { toast('No backup saved'); return false; } }
  }
  if (!home) { copy(text, 'Files are not allowed here. Copied instead.'); return false; }
  const a = el('a', { href: URL.createObjectURL(file), download: name });
  a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 60000); done();
  return true;
}
const openFile = () => {
  const input = el('input', { type: 'file', accept: '.txt,.json,text/plain,application/json', on: { change: async () => {
    const f = input.files[0]; input.value = '';
    if (f) f.size > 2e7 ? toast('That file is too big to be a backup') : take(await f.text(), true);
  } } });
  return el('label', { className: 'big soft pick' }, 'Restore from file', input);
};
function danger() {
  const m = D.S.marbles.length, n = D.S.items.length;
  sheet(el('h2', {}, 'Reset Plink?'),
    el('p', { className: 'lead' }, `This deletes ${s_(n, 'item')} and ${s_(m, 'marble')} from this phone, with every tick and streak${D.S.sync.key ? ', and disconnects Claude' : ''}. It can’t be undone.`),
    D.S.sync.key && el('p', { className: 'lead' }, 'The list on GitHub stays. To get it back, connect again with your code.'),
    el('button', { className: 'big', css: { 'margin-top': 0 }, on: { click: shut } }, 'Keep everything'),
    el('button', { className: 'big soft', on: { click: saveFile } }, 'Save a backup first'),
    el('button', { className: 'big warn', on: { click: reset } }, 'Delete everything'));
}
function restore(o) {
  const go = () => { D.replaceAll(o); location.reload(); };
  if (!D.S.items.length && !D.S.marbles.length) { go(); return; }
  const list = x => `${s_(Array.isArray(x.items) ? x.items.length : 0, 'item')} and ${s_(x.marbles.length, 'marble')}`;
  sheet(el('h2', {}, 'Replace everything?'),
    el('p', { className: 'lead' }, `This backup has ${list(o)}. It replaces the ${list(D.S)} on this phone, with every tick and streak. It can’t be undone.`),
    el('button', { className: 'big', css: { 'margin-top': 0 }, on: { click: shut } }, 'Keep what I have'),
    el('button', { className: 'big soft', on: { click: saveFile } }, 'Save a backup first'),
    el('button', { className: 'big warn', on: { click: go } }, 'Replace with the backup'));
}
let clearing = false;
function reset() {
  if (clearing) return;
  clearing = true;
  A.unlock(); shut(); $('shelf').hidden = true;
  A.drain(); world.open = true; kick();                    // the pit opens, and it all falls out
  setTimeout(() => {
    clearing = false;
    world.open = false; world.bodies = []; flooding = null; world.surface = null;
    D.wipe(); D.S.week = D.weekOf(D.today()); D.save();
    A.setSound(true); tilt(false); render.open = false; editor.last = null; shown = null;
    root.classList.remove('wet'); render(); kick();
    toast('Everything is reset');
  }, calm ? 0 : 1100);
}
function settings() {
  const sw = (name, text, on, set) => { const b = el('button', { className: 'sw', role: 'switch', 'aria-checked': String(on), on: { click: async () => { on = await set(!on); b.setAttribute('aria-checked', String(on)); } } }, el('div', {}, el('strong', {}, name), el('small', {}, text)), el('span', { className: 'knob' })); return b; };
  const box = el('textarea', { className: 'field sm', rows: 2, placeholder: 'Paste the code or list from Claude', 'aria-label': 'Paste from Claude' });
  const key = D.S.sync.key;
  sheet(el('h2', {}, 'Settings'),
    sw('Sound', 'Quiet when the iPhone is on silent', D.S.set.sound, async v => { D.S.set.sound = v; D.save(); A.setSound(v); A.unlock(); setTimeout(A.tap, 60); return v; }),
    home && sw('Tilt', 'The marbles roll when you tilt the phone. iPhone asks for permission again after each restart.', D.S.set.tilt, async v => { const ok = await tilt(v); D.S.set.tilt = v && ok; D.save(); if (v && !ok) toast('Motion is not allowed here'); return v && ok; }),
    !calm && sw('Pinball', 'A new marble bounces down your list into the box', D.S.set.pinball, async v => { D.S.set.pinball = v; D.save(); return v; }),
    el('p', { className: 'lab' }, key ? 'Connected to Claude' : 'Connect to Claude'),
    box,
    el('div', { className: 'two' }, el('button', { className: 'big', on: { click: async () => { if (!box.value.trim()) { try { box.value = await navigator.clipboard.readText(); } catch { box.focus(); return; } } take(box.value); } } }, 'Paste'),
      el('button', { className: 'big soft', css: { 'margin-top': '16px' }, on: { click: () => copy(D.forClaude(), 'Copied. Paste it to Claude.', box) } }, 'Copy for Claude')),
    key && el('button', { className: 'big soft', on: { click: () => fetchList(true) } }, 'Check for changes'),
    el('p', { className: 'lab' }, 'Backup', el('span', { className: 'when' }, D.S.saved ? `Last file ${new Date(+D.S.saved).toLocaleDateString('en-GB', { day: 'numeric', month: 'long' })}` : 'No file saved yet')),
    el('button', { className: 'big soft', css: { 'margin-top': 0 }, on: { click: async () => { if (await saveFile()) settings(); } } }, 'Save to a file'),
    el('div', { className: 'two' }, openFile(), el('button', { className: 'big soft', on: { click: () => copy(D.backup(), 'Copied. Paste it somewhere safe.', box) } }, 'Copy as text')),
    el('p', { className: 'lab red' }, 'Danger zone'),
    el('button', { className: 'big soft red2', css: { 'margin-top': 0 }, on: { click: danger } }, 'Reset Plink'));
}
const told = r => { const p = [r.added && `${r.added} added`, r.changed && `${r.changed} changed`, r.removed && `${r.removed} removed`].filter(Boolean); return p.length ? 'From Claude: ' + p.join(', ') : ''; };
async function take(text, file) {
  text = text.trim();
  try {
    if (D.looksLikeKey(text)) { const r = await D.pull(text); if (D.S.sample) { D.S.sample = undefined; D.save(); } render(); shut(); toast(told(r) || 'Connected to Claude'); return; }
    const o = JSON.parse(text.replace(/^[^{]*/, '').replace(/[^}]*$/, ''));
    if (o.v === 1 && Array.isArray(o.marbles)) { restore(o); return; }
    if (!Array.isArray(o.items)) throw 0;
    for (const i of o.items) i.id ||= D.id();
    const r = D.merge(o, true); render(); shut(); toast(told(r) || 'Nothing new');
  } catch (e) { toast(D.looksLikeKey(text) ? navigator.onLine ? 'That code does not open the list' : 'You need internet for this once' : file ? 'That file is not a Plink backup' : 'That is not a code or a list from Claude'); }
}
async function fetchList(loud) {
  if (!D.S.sync.key) return;
  try { const r = await D.pull(), t = told(r); if (t) { render(); toast(t); A.tap(); } else if (loud) toast('Nothing new from Claude'); if (loud) shut(); }
  catch { if (loud) toast(navigator.onLine ? 'The list could not be read' : 'You are offline'); }
}

let toastT;
function toast(text) { const n = $('toast'); n.textContent = text; n.hidden = true; n.offsetHeight; n.hidden = false; clearTimeout(toastT); toastT = setTimeout(() => { n.hidden = true; }, 3400); }

// ---------- an urge: hold on, literally, for a minute
const HOLD = 60;
function urge(it) {
  A.unlock();
  const box = $('urge'), area = $('uHold'), hum = A.hum();
  let t = 0, down = false, r = 16, pull = 0;
  const rec = { k: 'steelie', x: 3, c: it.color, i: it.id, n: it.title, u: 1 }, q = randomQuat(), rest = () => Math.ceil(HOLD - t);
  $('uTitle').textContent = it.title;
  $('uText').textContent = 'Press and hold. The marble grows while you hold on.';
  box.hidden = false; $('add').hidden = true;
  const c = () => { const b = area.getBoundingClientRect(); return [b.left + b.width / 2, b.top + b.height / 2, Math.min(b.width, b.height) * .42]; };
  const end = won => {
    held = null; hum.stop(); box.hidden = true; $('add').hidden = false;
    area.onpointerdown = area.onpointerup = area.onpointercancel = $('uQuit').onclick = null;
    kick();
    if (!won) return;
    const [x, y] = c(); D.S.urges++;
    const m = D.give(rec), b = put(m, { x: W / 2, y: H * .45, q, ghost: true, vy: -200 });
    D.save(); b.r = r; b.want = radius(m) * scale;
    setTimeout(() => { b.ghost = false; }, 330);
    A.find(); hero();
    toast(`Beaten. That is ${s_(D.S.urges, 'urge')} you rode out.`);
  };
  held = {
    step(dt) {
      pull += ((down ? 1 : 0) - pull) * Math.min(1, dt * 6);
      if (down) t += dt;
      const [, , max] = c(), breath = 1 + .045 * Math.sin(t * Math.PI * 2 / 10) * pull;
      r = (20 + (max - 20) * Math.pow(Math.min(1, t / HOLD), .62)) * breath * (1 + .05 * pull);
      turn(q, .25 + .5 * pull, .6 + 1.6 * pull, 0, dt);
      hum.set(t / HOLD, down);
      if (down) { const say = `Breathe ${t % 10 < 5 ? 'in' : 'out'}. ${rest()} s`; if ($('uText').textContent !== say) $('uText').textContent = say; }
      if (t >= HOLD) end(true);
    },
    draw() { const [x, y] = c(); return { x, y, r, q, look: look(rec), glow: .16 }; },
  };
  area.onpointerdown = e => { A.unlock(); down = true; area.setPointerCapture(e.pointerId); };
  area.onpointerup = area.onpointercancel = () => { if (down && t < HOLD) { down = false; $('uText').textContent = `Paused with ${rest()} s to go. Hold to carry on.`; } };
  $('uQuit').onclick = () => end(false);
  kick();
}
addEventListener('contextmenu', e => { if (!e.target.closest('textarea,input')) e.preventDefault(); });

// ---------- the shelf
function jar(list, w, h) {
  const j = new World(); j.x1 = w; j.H = h; j.floor = h - 4; j.corner = 30;
  const k = Math.min(.8, Math.sqrt(w * h * .62 / list.reduce((s, m) => s + radius(m) ** 2 * 4, 1)));
  list.forEach((m, i) => j.add({ x: 20 + (i * 37) % (w - 40), y: h - 20 - i * 9, r: radius(m) * k, look: look(m) }));
  for (let i = 0; i < 260 && !j.asleep; i++) j.step(1 / 60);
  const c = el('canvas'); snapshot(c, j.bodies.map(b => ({ x: b.x, y: b.y, r: b.r, q: b.q, look: b.look, glow: .3 })), w, h);
  return c;
}
function shelf() {
  A.unlock(); A.tap();
  const all = D.S.marbles, weeks = new Map(), have = new Map();
  for (const m of all) { const w = D.weekOf(m.d); weeks.set(w, [...(weeks.get(w) || []), m]); if (m.k) have.set(m.k, (have.get(m.k) || 0) + 1); }
  const jars = [...weeks].sort((a, b) => b[0].localeCompare(a[0])).slice(0, 16);
  const cw = Math.min(520, innerWidth - 68), cell = cw / 4;
  const grid = tier => {
    const list = D.all[tier], rows = Math.ceil(list.length / 4), c = el('canvas'), at = i => [pad + cell * (i % 4 + .5), pad + cell * (Math.floor(i / 4) + .5)], big = [.4, .38, .27][tier], pad = tier === 2 ? cell * .14 : 0;
    snapshot(c, list.flatMap((f, i) => { const [x, y] = at(i); return have.has(f.id) ? [{ x, y, r: cell * big, q: [.2, .1, .3, .92], look: look({ k: f.id, x: 5 + i }) }] : tier ? [] : [{ x, y, r: cell * .3, q: [.2, .1, .3, .92], alpha: .16, look: { kind: 4, a: '#8a8a94', b: '#44444c', seed: 1 } }]; }), cw + 2 * pad, cell * rows + 2 * pad); if (pad) c.style.margin = `${-pad}px`;
    if (tier) {                                    // what is still to be found stays a secret
      const g = c.getContext('2d'), k = c.width / (cw + 2 * pad); g.scale(k, k); g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = `800 ${cell * .27}px Unbounded`; g.lineWidth = 1.5;
      list.forEach((f, i) => { if (have.has(f.id)) return; const [x, y] = at(i); g.strokeStyle = tier === 2 ? '#7d6a35' : '#4c4666'; g.fillStyle = tier === 2 ? '#a68c45' : '#6d6492'; g.setLineDash([4, 5]); g.beginPath(); g.arc(x, y, cell * .3, 0, 7); g.stroke(); g.fillText('?', x, y + 1); });
    }
    c.addEventListener('click', e => { const b = c.getBoundingClientRect(), f = list[Math.floor((e.clientX - b.left - pad) / cell) + 4 * Math.floor((e.clientY - b.top - pad) / cell)]; if (f && have.has(f.id)) card(f, tier); else if (f) toast(f.id === 'steelie' ? 'Ride out an urge to get this one' : 'Not found yet'); });
    c.setAttribute('role', 'img'); c.setAttribute('aria-label', 'Found: ' + (list.filter(f => have.has(f.id)).map(f => f.name).join(', ') || 'none yet'));
    return [el('h2', {}, ['Rare', 'Epic', 'Legendary'][tier], el('small', {}, `${D.found(tier)} of ${list.length}`)), el('div', { className: 'finds' }, c)];
  };
  const page = $('shelf'), habits = D.S.items.filter(i => i.kind !== 'once');
  page.replaceChildren(
    el('div', { className: 'bar' }, el('button', { 'aria-label': 'Close', on: { click: () => { page.hidden = true; A.tap(); } } }, icon(CLOSE))),
    el('h1', {}, String(all.length)),
    el('p', { className: 'cap' }, all.length === 1 ? 'marble so far' : 'marbles so far'),
    ...(jars.length ? [el('h2', {}, 'Weeks'), el('div', { className: 'jars' }, jars.map(([w, l]) => el('div', { className: 'jar' }, el('div', {}, jar(l, 142, 176)), el('strong', {}, s_(l.length, 'marble')), el('small', {}, w === D.weekOf(D.today()) ? 'This week' : `${fmt(w, { day: 'numeric', month: 'short' })} to ${fmt(D.plus(w, 6), { day: 'numeric', month: 'short' })}`))))] : []),
    ...grid(2), ...grid(1), ...grid(0),
    ...(habits.length ? [el('h2', {}, 'Habits', el('small', {}, 'Last 4 weeks')), el('div', { className: 'lines' }, habits.map(it => el('button', { className: 'line', css: { '--c': COLORS[it.color] }, on: { click: () => details(it) } }, el('strong', {}, it.title), el('span', {}, it.kind === 'break' ? `${s_(D.clear(it), 'day')} clear` : `${D.run(it).now} in a row`), el('div', { className: 'bits' }, bits(it, 28).map(c => el('i', { className: c }))))))] : []));
  page.hidden = false; page.scrollTop = 0;
}

// ---------- start
$('add').addEventListener('click', () => { A.unlock(); A.tap(); editor(); });
$('bShelf').addEventListener('click', shelf);
$('bTilt').addEventListener('click', async () => { if (!await tilt(true)) toast('Motion stays off until you reopen Plink'); });
$('bSet').addEventListener('click', () => { A.unlock(); A.tap(); settings(); });
addEventListener('pointerdown', () => A.unlock(), { capture: true, passive: true });

function pour(week) {
  const list = D.S.marbles.filter(m => D.weekOf(m.d) === week);
  list.forEach((rec, i) => world.add({ rec, look: look(rec), r: radius(rec), heavy: rec.k === 'steelie' || rec.k === 'gold' ? 3 : 1, x: 34 + Math.random() * (W - 68), y: calm ? world.floor - 40 - i * 6 : -30 - i * 15 }));
  fit(); for (const b of world.bodies) b.r = b.want || b.r;
  if (calm) for (let i = 0; i < 300 && !world.asleep; i++) world.step(1 / 60);
  kick();
}
// On Monday the pit opens and last week goes to the shelf.
function newWeek() {
  const w = D.weekOf(D.today()), old = D.S.week;
  D.S.week = w; D.save();
  if (!old || old === w || !world.bodies.length) return false;
  const n = world.bodies.length;
  setTimeout(() => {
    world.open = true; A.drain(); kick();
    setTimeout(() => { world.open = false; world.bodies = []; pour(w); toast(`New week. ${s_(n, 'marble')} moved to the shelf.`); }, 1100);
  }, calm ? 0 : 2300);
  return true;
}
let current = null;
function check() {
  if (current !== D.today()) { const first = current === null; current = D.today(); shown = null; render(); if (first) { const w = D.S.week || D.weekOf(current); pour(w); } newWeek(); }
}
document.addEventListener('visibilitychange', () => { if (!document.hidden) { check(); fetchList(); kick(); } });
D.onOtherTab(() => { world.bodies = []; shown = null; shut(); render(); pour(D.S.week || D.weekOf(D.today())); });
setInterval(check, 30000);
addEventListener('resize', measure);
// iPhone reports the free strip at the bottom late, with no resize event: measure whenever the tray itself changes.
if (window.ResizeObserver) { const ro = new ResizeObserver(() => measure()); ro.observe($('pit')); ro.observe($('glass')); }
for (const t of [100, 500, 1000, 2500]) setTimeout(measure, t);

async function start() {
  const kept = D.load();
  if (!kept && (!home || location.search === '?sample')) { const { sample } = await import('./sample.js'); sample(D); }
  A.setSound(D.S.set.sound);
  await document.fonts.ready.catch?.(() => {});
  measure(); check();
  if (D.S.set.tilt) {                               // never ask at launch: listen, and offer the button if nothing comes
    addEventListener('devicemotion', onTilt);
    setTimeout(() => { $('bTilt').hidden = moving || !D.S.set.tilt; }, 1200);
  }
  if (home) { fetchList(); if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(() => {}); navigator.storage?.persist?.().catch(() => {}); }
}
start();
if (location.hostname === 'localhost') window.__plink = { D, world, urge, flood, take, pin, shoot, reveal, merge: D.merge, render, check, get held() { return held; } };
