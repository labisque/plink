// Everything the app knows lives on this phone. This file keeps it, counts it and merges Claude's edits.
import { FINDS } from './marbles.js';
import { GEMS } from './gems.js';

const KEY = 'plink.v1';
const blank = () => ({
  v: 1, items: [], log: {}, marbles: [], slips: {}, perfect: {}, urges: 0, week: null, saved: 0, later: 0,
  set: { sound: true, tilt: false, pinball: true }, sync: { key: null, seen: {}, at: 0 },
});
export let S = blank();

export function load() {
  try {
    const raw = localStorage.getItem(KEY);
    if (raw) { const o = JSON.parse(raw); S = { ...blank(), ...o, set: { ...blank().set, ...o.set }, sync: { ...blank().sync, ...o.sync } }; nameFinds(); return true; }
  } catch {}
  S = blank();
  return false;
}
// Another tab changed or cleared the data: take over what is stored now.
export const onOtherTab = f => addEventListener('storage', e => { if (e.key === KEY || e.key === null) { load(); f(); } });
// A marble remembers its day (d), time (h), task (i) and, as plain text, the task's name (n): a find at once, any other
// marble when its task is deleted. So a story never depends on the list.
function nameFinds() { for (const m of S.marbles) if (m.k && m.i && !m.n) { const it = byId(m.i); if (it) m.n = it.title; } }
export function save() { try { localStorage.setItem(KEY, JSON.stringify(S)); return true; } catch { return false; } }
export function replaceAll(o) {
  const b = blank(), n = { ...b, ...o };
  for (const k in b) if (b[k] && typeof b[k] === 'object' && (Array.isArray(n[k]) !== Array.isArray(b[k]) || typeof n[k] !== 'object' || !n[k])) n[k] = b[k];
  const t = today();
  n.items = n.items.filter(i => i && goodId(i.id) && i.title).map(i => ({ ...i, kind: 'build', times: 1, size: 2, color: 0, order: 0, tiny: '', since: t, ...clean(i), created: isDay(i.created) && i.created <= t ? i.created : t, done: isDay(i.done) ? i.done : null, best: i.best | 0 }));
  n.marbles = n.marbles.filter(m => m && isDay(m.d)).map(({ n: name, h, ...m }) => ({ ...m, ...(typeof name === 'string' && name ? { n: name.slice(0, 140) } : {}), ...(/^[0-2]\d:[0-5]\d$/.test(h) ? { h } : {}) }));
  for (const d in n.log) if (!isDay(d) || !n.log[d] || typeof n.log[d] !== 'object') delete n.log[d];
  for (const i in n.slips) if (!Array.isArray(n.slips[i])) delete n.slips[i];
  if (!isDay(n.week)) n.week = null;
  n.sync = { ...b.sync, ...n.sync, key: S.sync.key };            // a backup never brings or changes the key
  S = n; save();
}
// Back to the first day: list, ticks, marbles, settings and the key.
export function wipe() { try { localStorage.removeItem(KEY); } catch {} S = blank(); }
// The key stays on this phone: a backup may end up in a shared note.
// Time for a new backup file: something to lose, and a week since the last one or the last "Not now".
export const backupDue = () => {
  if (S.sample || S.marbles.length < 10) return false;
  const first = dateOf(S.marbles.reduce((a, m) => m.d < a ? m.d : a, today())).getTime();
  return now() - Math.max(+S.saved || 0, +S.later || 0, first) > 7 * 864e5;
};
export const backup = () => JSON.stringify({ ...S, sync: { ...S.sync, key: null } });

// ---------- days. A day ends at 4 in the morning, so a late evening still counts.
const DAY_ENDS = 4;
const pad = n => String(n).padStart(2, '0');
const keyOf = d => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
export const now = () => Date.now() + (window.__shift || 0);
export const today = () => { const d = new Date(now()); d.setHours(d.getHours() - DAY_ENDS); return keyOf(d); };
export const dateOf = day => new Date(day + 'T12:00');
export const plus = (day, n) => { const d = dateOf(day); d.setDate(d.getDate() + n); return keyOf(d); };
export const between = (a, b) => Math.round((dateOf(b) - dateOf(a)) / 864e5);
export const weekday = day => dateOf(day).getDay() || 7;                // Monday 1 ... Sunday 7
export const weekOf = day => plus(day, 1 - weekday(day));               // its Monday

// Pasted text can hold anything: only real days and plain ids get in.
const isDay = v => /^2\d{3}-\d\d-\d\d$/.test(v) && !isNaN(dateOf(v));
const goodId = v => /^[\w-]{1,24}$/.test(v) && !(v in {});

// ---------- items
export const id = () => Math.random().toString(36).slice(2, 8);
export function make(o) {
  const used = S.items.map(i => i.color);
  const color = [0, 5, 2, 4, 7, 1, 6, 3].sort((a, b) => used.filter(c => c === a).length - used.filter(c => c === b).length)[0];
  const it = {
    id: id(), kind: 'build', title: '', color, days: null, times: 1, size: 2, tiny: '', when: null,
    since: today(), created: today(), order: S.items.length, done: null, ...clean(o),
  };
  S.items.push(it);
  return it;
}
export const MOST = 30;                                                  // times a day
const FIELDS = {
  id: String, kind: v => ['build', 'break', 'once'].includes(v) ? v : 'build', title: v => String(v).slice(0, 140),
  color: v => ((v | 0) % 8 + 8) % 8, times: v => Math.min(MOST, Math.max(1, v | 0)), size: v => Math.min(3, Math.max(1, v | 0)),
  tiny: v => String(v || '').slice(0, 120), order: Number,
  days: v => Array.isArray(v) && v.length && v.length < 7 ? [...new Set(v.map(Number))].filter(d => d >= 1 && d <= 7).sort() : null,
  when: v => v === 'later' || isDay(v) ? v : null,
  since: v => isDay(v) ? v : today(),
};
export function clean(o) {
  const r = {};
  for (const k in FIELDS) if (o[k] !== undefined) r[k] = FIELDS[k](o[k]);
  return r;
}
export const byId = i => S.items.find(x => x.id === i);
export function drop(i) {
  const it = byId(i);
  if (it) for (const m of S.marbles) if (m.i === i && !m.n) m.n = it.title;
  S.items = S.items.filter(x => x.id !== i);
}

export const entry = (day, i) => S.log[day]?.[i];
export const count = (it, day) => entry(day, it.id)?.n || 0;
export const isDone = (it, day = today()) => it.kind === 'once' ? !!it.done : count(it, day) >= it.times;
export const isDue = (it, day) => day >= it.created && (!it.days || it.days.includes(weekday(day)));

export function visible(day = today()) {
  const on = S.items.filter(it => it.kind === 'once'
    ? it.done ? it.done === day : it.when !== 'later' && (!it.when || it.when <= day)
    : isDue(it, day)).sort((a, b) => a.order - b.order);
  return { build: on.filter(i => i.kind === 'build'), break: on.filter(i => i.kind === 'break'), once: on.filter(i => i.kind === 'once'), all: on };
}
export const later = (day = today()) => S.items.filter(i => i.kind === 'once' && !i.done && (i.when === 'later' || i.when > day))
  .sort((a, b) => String(a.when).localeCompare(String(b.when)));
export const share = (day = today()) => {
  const all = visible(day).all;
  if (!all.length) return 0;
  return all.reduce((s, it) => s + (it.kind === 'once' ? +!!it.done : Math.min(1, count(it, day) / it.times)), 0) / all.length;
};

// ---------- doing things
const seed = () => 1 + Math.floor(Math.random() * 9000);
const clock = () => { const d = new Date(now()); return pad(d.getHours()) + ':' + pad(d.getMinutes()); };
export function give(o) { const m = { d: today(), h: clock(), x: seed(), ...o }; S.marbles.push(m); return m; }

// One tick gives one marble. Now and then it is a find: 1 in 20 for a finished habit, however many ticks that takes.
export function tick(it, { day = today(), tiny = false } = {}) {
  const e = (S.log[day] ||= {})[it.id] ||= { n: 0 };
  e.n = tiny ? it.times : e.n + 1;
  if (tiny) e.tiny = 1; else delete e.tiny;
  if (it.kind === 'once') it.done = day;
  const h = chance(day + it.id + e.n), lucky = day === today() && h % (20 * it.times) === 0;
  const k = lucky ? pick(tierOf(chance(it.id + e.n + day) / 2 ** 31, .01, .09), h) : 0;
  const m = give({ d: day, i: it.id, c: it.color, s: tiny ? 1 : it.times > 1 ? 1 : it.size, k, ...(k ? { n: it.title } : {}) });
  save();
  return m;
}
export function untick(it, day = today()) {
  const e = entry(day, it.id);
  if (!e) return null;
  e.n = e.tiny ? 0 : Math.max(0, e.n - 1); delete e.tiny;
  if (!e.n) delete S.log[day][it.id];
  if (it.kind === 'once') it.done = null;
  let j = S.marbles.length - 1;
  while (j >= 0 && !(S.marbles[j].i === it.id && S.marbles[j].d === day)) j--;
  const m = j >= 0 ? S.marbles.splice(j, 1)[0] : null;
  save();
  return m;
}
// The luck of a tick is fixed for the day: undo and tick again gives the same marble back.
function chance(text) { let h = 2166136261; for (const c of text) h = Math.imul(h ^ c.charCodeAt(0), 16777619); h ^= h >>> 13; return Math.imul(h, 1540483477) >>> 1; }
// 0 rare, 1 epic, 2 legendary
export const tierOf = (u, legendary, epic) => u < legendary ? 2 : u < legendary + epic ? 1 : 0;
export const all = [FINDS, GEMS.filter(g => g.tier === 1), GEMS.filter(g => g.tier === 2)];
export const levelOf = k => k ? Math.max(0, all.findIndex(l => l.some(f => f.id === k))) : -1;
export const found = tier => all[tier].filter(f => S.marbles.some(m => m.k === f.id)).length;
// New ones come first, repeats only once that level is complete.
function pick(tier, h = Math.floor(Math.random() * 1e9)) {
  const have = new Set(S.marbles.map(m => m.k).filter(Boolean)), rest = all[tier].filter(f => !have.has(f.id) && f.id !== 'steelie' && !f.hidden);
  const pool = rest.length ? rest : all[tier].filter(f => !f.hidden);
  return pool[(h >>> 7) % pool.length].id;
}
// The find of a finished day. The legendary chance starts at 2% and grows by half a point with each finished day that
// brought none; after 30 of them it is certain.
export function dry(day = today()) {
  const last = S.marbles.reduce((l, m) => m.d > l && levelOf(m.k) === 2 ? m.d : l, '');
  return Object.keys(S.perfect).filter(d => d > last && d < day).length;
}
export function rare() { const n = dry(); return pick(tierOf(Math.random(), n >= 30 ? 1 : .02 + .005 * n, .2)); }
export function slip(it) {
  (S.slips[it.id] ||= []).push(now());
  it.best = Math.max(it.best || 0, clear(it));
  it.since = today();
  const had = entry(today(), it.id) ? untick(it) : null;
  save();
  return had;
}
export const clear = it => Math.max(0, between(it.since, today()));      // days without it

// A run survives one missed day. Two in a row end it.
export function run(it, end = today()) {
  let n = 0, missed = 0, best = 0, live = null, first = true;
  for (let d = end, days = 0; d >= it.created && days < 4000; d = plus(d, -1), days++) {
    if (!isDue(it, d)) continue;
    if (count(it, d) >= it.times) { n++; missed = 0; }
    else if (!(first && d === end)) {
      if (++missed === 2) { live ??= n; best = Math.max(best, n); n = 0; }
    }
    first = false;
  }
  return { now: live ?? n, best: Math.max(best, n) };
}
export const total = it => Object.values(S.log).reduce((s, d) => s + (d[it.id] ? 1 : 0), 0);

// ---------- Claude's edits: an encrypted list beside the app. The newest edit of an item wins.
const b64 = s => Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/')), c => c.charCodeAt(0));
export const looksLikeKey = t => /^plink-[\w-]{43}$/.test(t.trim());
async function open(box, key) {
  const k = await crypto.subtle.importKey('raw', b64(key.trim().slice(6)), 'AES-GCM', false, ['decrypt']);
  const plain = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: b64(box.iv) }, k, b64(box.data));
  return JSON.parse(new TextDecoder().decode(plain));
}
export async function pull(key = S.sync.key) {
  if (!key) return null;
  const was = S;
  const r = await fetch('list.enc.json?t=' + Date.now(), { cache: 'no-store' });
  if (!r.ok) throw new Error('no list ' + r.status);
  const doc = await open(await r.json(), key);
  if (S !== was) return { added: 0, changed: 0, removed: 0 };      // reset or replaced while it was loading
  S.sync.key = key.trim(); S.sync.at = now();
  return merge(doc);
}
// Text that was pasted is no authority: its revisions are not kept, so Claude's next edit still counts.
export function merge(doc, pasted = false) {
  const res = { added: 0, changed: 0, removed: 0 };
  for (const r of doc.items || []) {
    if (!r || !goodId(r.id) || !(r.deleted || r.title)) continue;
    if (!pasted) {
      if ((r.rev || 0) <= (S.sync.seen[r.id] || 0)) continue;
      S.sync.seen[r.id] = r.rev;
    }
    const mine = byId(r.id);
    if (r.deleted) { if (mine) { drop(r.id); res.removed++; } continue; }
    const c = clean(r), known = (S.sync.since ||= {});
    const last = (S.slips[r.id] || []).at(-1), slipped = last && keyOf(new Date(last - DAY_ENDS * 36e5));
    if (mine && (known[r.id] === r.since || slipped > r.since)) delete c.since;      // a slip on the phone moved this date: keep it
    known[r.id] = r.since;
    if (mine) { Object.assign(mine, c); res.changed++; }
    else { make(c); res.added++; }
  }
  save();
  return res;
}
// What the person hands to Claude: the list as it is on the phone, and what was done.
export function forClaude() {
  const items = S.items.map(({ order, created, ...i }) => ({ ...i, rev: S.sync.seen[i.id] || 0,
    ...(i.kind === 'build' ? { run: run(i).now, best: run(i).best } : i.kind === 'break' ? { daysClear: clear(i), slips: (S.slips[i.id] || []).length } : {}) }));
  const names = Object.fromEntries(S.items.map(i => [i.id, i.title])), done = {};
  for (let n = 0; n < 14; n++) {
    const d = plus(today(), -n), l = S.log[d];
    if (l) done[d] = Object.entries(l).filter(([i]) => names[i]).map(([i, e]) => names[i] + (e.tiny ? ' (tiny version)' : e.n > 1 ? ` x${e.n}` : ''));
  }
  return 'My Plink list and the last 14 days:\n' + JSON.stringify({ today: today(), marbles: S.marbles.length, items, done });
}
