// All sound is made here, with no files. Ticks climb a scale through the day, so the last one lands home.
let ctx, out, wet, last = 0, on = true, asked = -1e4;
const SCALE = [0, 2, 4, 7, 9, 12, 14, 16, 19, 21, 24];

export const setSound = v => { on = v; };

// iPhones allow sound only after a touch, and pause it when the app goes away.
export function unlock() {
  if (!on) return;
  asked = performance.now();
  if (!ctx) {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    try { if (navigator.audioSession) navigator.audioSession.type = 'ambient'; } catch {}   // plays along with music
    ctx = new AC();
    const lim = ctx.createDynamicsCompressor();
    lim.threshold.value = -14; lim.ratio.value = 5; lim.attack.value = .002; lim.release.value = .16;
    out = ctx.createGain(); out.gain.value = .8;
    out.connect(lim); lim.connect(ctx.destination);
    const room = ctx.createConvolver(), n = ctx.sampleRate * 1.5 | 0, buf = ctx.createBuffer(2, n, ctx.sampleRate);
    for (let c = 0; c < 2; c++) {
      const d = buf.getChannelData(c);
      for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / n, 3.4);
    }
    room.buffer = buf;
    wet = ctx.createGain(); wet.gain.value = .22;
    wet.connect(room); room.connect(out);
  }
  if (ctx.state !== 'running') ctx.resume().catch(() => {});
}
// The first sound is asked for while the phone still wakes its speaker up: let it wait for that.
const ready = () => on && ctx && (ctx.state === 'running' || performance.now() - asked < 600);

function tone(freq, { at = 0, len = .5, vol = .2, type = 'sine', to = 0, attack = .002, room = 1 } = {}) {
  const t = ctx.currentTime + at, o = ctx.createOscillator(), g = ctx.createGain();
  o.type = type; o.frequency.setValueAtTime(freq, t);
  if (to) o.frequency.exponentialRampToValueAtTime(to, t + len);
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(vol, t + attack);
  g.gain.exponentialRampToValueAtTime(0.0001, t + len);
  o.connect(g); g.connect(out);
  if (room) { const s = ctx.createGain(); s.gain.value = room; g.connect(s); s.connect(wet); }
  o.start(t); o.stop(t + len + .02);
}
const root = () => 261.63 * Math.pow(2, [0, 2, -3, 4, -1, 5, 1][new Date().getDay()] / 12);   // each weekday has its own key
const note = i => root() * Math.pow(2, i / 12);

// A wooden bar with a glass edge
function bar(f, vol = .3, at = 0) {
  tone(f, { vol, len: .75, at });
  tone(f * 3.98, { vol: vol * .32, len: .22, at });
  tone(f * 9.1, { vol: vol * .1, len: .06, at, room: .3 });
}
export function tick(share, size = 2) {
  if (!ready()) return;
  bar(note(SCALE[Math.round(Math.min(1, Math.max(0, share)) * (SCALE.length - 1))]), .3);
  tone(size > 2 ? 90 : 150, { vol: size > 2 ? .5 : .22, len: .14, to: 50, room: 0 });
}
// Pinball: every bounce is the next step of the scale, and the box answers with a chord
export function launch() { if (ready()) { tone(140, { to: 560, len: .17, vol: .13, type: 'triangle', room: .5 }); tone(70, { to: 40, len: .1, vol: .4, room: 0 }); } }
export function ping(n, knob) {
  if (!ready()) return;
  const f = note(SCALE[Math.min(SCALE.length - 1, n)]);
  bar(f, knob ? .13 : .2);
  if (knob) { tone(f * 2, { vol: .07, len: .5, type: 'triangle', room: 1.2 }); tone(1900, { to: 700, len: .03, vol: .08, room: .2 }); }
  else tone(170, { to: 80, len: .07, vol: .16, room: .1 });
}
export function land(n) { if (ready() && n > 2) [0, 7, 12, 16].forEach((k, i) => tone(note(k), { at: i * .025, vol: .075, len: .9, attack: .004, type: 'triangle', room: 1.2 })); }
export function untick() { if (ready()) tone(420, { vol: .16, len: .16, to: 190, room: .4 }); }

// Glass on glass: smaller marbles ring higher, harder hits ring louder.
export function clink(speed, r, soft, metal) {
  if (!ready()) return;
  const now = ctx.currentTime;
  if (now - last < .014) return;
  last = now;
  const v = Math.min(1, (speed - 110) / 1300), vol = .012 + .13 * v * v, f = (soft ? 620 : 2300) * (18 / r) * (.94 + Math.random() * .12);
  if (soft) { tone(f, { vol: vol * 1.7, len: .07, to: f * .7, room: .4 }); return; }
  tone(f, { vol, len: metal ? .3 : .075, room: .7 });
  tone(f * 1.61, { vol: vol * .6, len: metal ? .22 : .05, room: .7 });
  tone(f * 2.42, { vol: vol * .3, len: .03, room: .3 });
}
export function flood() {
  if (!ready()) return;
  tone(46, { vol: .5, len: 2.6, to: 150, attack: .5, room: .2 });
  [0, 4, 7, 11, 14, 16, 19, 23, 24, 28, 31].forEach((n, i) => bar(note(n), .17, .25 + i * .15));
  [0, 7, 12, 16, 19, 24].forEach(n => tone(note(n - 12), { at: 2.05, vol: .13, len: 2.8, attack: .02, type: 'triangle', room: 1.4 }));
}
// Before an epic or a legendary marble: a breath, or a heart that beats three times in the dark
export function hush(tier) { if (!ready()) return; tone(note(-12), { to: note(tier === 2 ? 0 : -5), len: tier === 2 ? 2 : .6, vol: .1, attack: tier === 2 ? 1.6 : .35, type: 'triangle', room: 2 }); }
export function thump(k) { if (!ready()) return; tone(92, { to: 34, len: .3, vol: .3 + .35 * k, room: .4 }); tone(60, { to: 30, at: .14, len: .3, vol: .2 + .2 * k, room: .4 }); }
export function find(tier = 0) {
  if (!ready()) return;
  if (tier) {
    const run = tier === 2 ? [0, 7, 12, 16, 19, 24, 28, 31, 36, 40, 43, 48] : [7, 12, 16, 19, 23, 26, 31, 35];
    run.forEach((n, i) => { bar(note(n), .13, i * (tier === 2 ? .085 : .06)); if (tier === 2) tone(note(n), { at: i * .085, vol: .035, len: 1.8, type: 'triangle', room: 2.4 }); });
    for (const n of tier === 2 ? [-12, 0, 7, 16, 24] : [0, 7, 14, 23]) tone(note(n), { at: tier === 2 ? 1.05 : .5, vol: .06, len: tier === 2 ? 3 : 1.9, attack: .12, type: 'triangle', room: 2.2 });
    return;
  }
  [12, 19, 24, 28, 31, 36].forEach((n, i) => bar(note(n), .13, i * .07));
  tone(note(36), { at: .45, vol: .05, len: 1.7, attack: .2, room: 2 });
}
export function drain() { if (ready()) tone(240, { vol: .3, len: .9, to: 40, room: .6 }); }
export function tap() { if (ready()) tone(900, { vol: .05, len: .035, room: .1 }); }
export function slip() { if (ready()) { tone(196, { vol: .2, len: .8, room: 1 }); tone(233, { at: .16, vol: .14, len: .9, room: 1 }); } }

// A low hum that opens up while an urge is held
export function hum() {
  if (!ready()) return { set() {}, stop() {} };
  const g = ctx.createGain(), lp = ctx.createBiquadFilter(), os = [0, 7, 12.06].map(n => {
    const o = ctx.createOscillator(); o.type = 'sawtooth'; o.frequency.value = note(n - 24); o.connect(lp); o.start(); return o;
  });
  lp.type = 'lowpass'; lp.frequency.value = 160; g.gain.value = 0.0001;
  lp.connect(g); g.connect(out); g.connect(wet);
  return {
    set(share, held) {
      const t = ctx.currentTime;
      g.gain.setTargetAtTime(held ? .035 + .05 * share : .0001, t, .25);
      lp.frequency.setTargetAtTime(160 + 1500 * share * share, t, .2);
    },
    stop() { const t = ctx.currentTime; g.gain.setTargetAtTime(.0001, t, .12); os.forEach(o => o.stop(t + .9)); },
  };
}
