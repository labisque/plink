#!/usr/bin/env node
// Reads and changes the encrypted list that the app on the phone picks up.
//   PLINK_KEY=plink-... node tools/list.mjs show
//   ... add  '{"kind":"build","title":"Read","tiny":"One page"}'      (one item, or an array)
//   ... basics                                                     the everyday habits from js/basics.js
//   ... edit <id> '{"title":"Read 10 pages"}'
//   ... rm   <id> [<id> ...]
//   ... adopt '<the JSON from "Copy for Claude">'    takes over items that were made on the phone
//   node tools/list.mjs key      makes a new key and an empty list
//   node tools/list.mjs pack     after a change to the app's code: gives it a new version
import fs from 'node:fs';
import path from 'node:path';
import { createHash, randomBytes, createCipheriv, createDecipheriv } from 'node:crypto';

const ROOT = path.join(import.meta.dirname, '..'), FILE = path.join(ROOT, 'list.enc.json');
const [cmd, ...args] = process.argv.slice(2);
const die = m => { console.error(m); process.exit(1); };

const keyOf = k => /^plink-[\w-]{43}$/.test(k || '') ? Buffer.from(k.slice(6), 'base64url') : die('Set PLINK_KEY to the code that starts with "plink-".');
function read(key) {
  const b = JSON.parse(fs.readFileSync(FILE, 'utf8')), all = Buffer.from(b.data, 'base64url'), d = createDecipheriv('aes-256-gcm', key, Buffer.from(b.iv, 'base64url'));
  d.setAuthTag(all.subarray(-16));
  return JSON.parse(Buffer.concat([d.update(all.subarray(0, -16)), d.final()]).toString());
}
// The file is public. Padding to full blocks hides how long the list is and how much an edit changed.
const BLOCK = 8192;
function write(doc, key) {
  const text = Buffer.from(JSON.stringify(doc)), full = Buffer.alloc(Math.ceil(text.length / BLOCK) * BLOCK, ' ');
  text.copy(full);
  const iv = randomBytes(12), c = createCipheriv('aes-256-gcm', key, iv);
  const data = Buffer.concat([c.update(full), c.final(), c.getAuthTag()]);
  fs.writeFileSync(FILE, JSON.stringify({ v: 1, iv: iv.toString('base64url'), data: data.toString('base64url') }) + '\n');
}

const KINDS = ['build', 'break', 'once'], DAY = /^\d{4}-\d\d-\d\d$/;
const RULES = {
  kind: v => KINDS.includes(v), title: v => typeof v === 'string' && v.trim() && v.length <= 140, tiny: v => typeof v === 'string' && v.length <= 120,
  days: v => v === null || Array.isArray(v) && v.length && v.every(d => d >= 1 && d <= 7), times: v => Number.isInteger(v) && v >= 1 && v <= 30,
  size: v => [1, 2, 3].includes(v), color: v => Number.isInteger(v) && v >= 0 && v <= 7, when: v => v === null || v === 'later' || DAY.test(v),
  since: v => DAY.test(v), order: v => Number.isFinite(v),
};
function valid(o) {
  for (const [k, v] of Object.entries(o)) { if (!RULES[k]) die(`Unknown field "${k}". Fields: ${Object.keys(RULES).join(', ')}`); if (!RULES[k](v)) die(`Bad value for "${k}": ${JSON.stringify(v)}`); }
  return o;
}
const json = t => { try { return JSON.parse(t); } catch { die('That is not JSON.'); } };

if (cmd === 'key') {
  if (fs.existsSync(FILE) && args[0] !== '--again') die('There is a list already. A new key locks the phone out until the new code is pasted there. To go on: key --again');
  const raw = randomBytes(32); write({ v: 1, items: [] }, raw);
  console.log('plink-' + raw.toString('base64url'));
} else if (cmd === 'pack') {
  const sw = path.join(ROOT, 'sw.js'), src = fs.readFileSync(sw, 'utf8'), h = createHash('sha256');
  for (const f of [...src.matchAll(/'([\w./-]+\.\w+)'/g)].map(m => m[1]).filter(f => f !== 'list.enc.json' && fs.existsSync(path.join(ROOT, f)))) h.update(fs.readFileSync(path.join(ROOT, f)));
  const v = 'plink-' + h.digest('hex').slice(0, 10);
  fs.writeFileSync(sw, src.replace(/VERSION = '[^']*'/, `VERSION = '${v}'`)); console.log(v);
} else {
  const key = keyOf(process.env.PLINK_KEY), doc = read(key), live = () => doc.items.filter(i => !i.deleted);
  const get = id => live().find(i => i.id === id) || die(`No item "${id}". Run show.`);
  if (cmd === 'add') {
    for (const o of [json(args[0])].flat()) {
      valid(o); if (!o.title || !o.kind) die('An item needs a kind and a title.');
      const it = { id: randomBytes(4).toString('hex').slice(0, 6), rev: 1, ...o }; doc.items.push(it); console.log('added', it.id, it.title);
    }
  } else if (cmd === 'basics') {
    const { BASICS } = await import('../js/basics.js');
    for (const b of BASICS) if (!doc.items.some(i => i.id === b.id)) { doc.items.push({ rev: 1, ...b }); console.log('added', b.id, b.title); }
  } else if (cmd === 'edit') { const it = get(args[0]); Object.assign(it, valid(json(args[1])), { rev: it.rev + 1 }); console.log('changed', it.id, it.title); }
  else if (cmd === 'rm') for (const id of args) { const it = get(id), i = doc.items.indexOf(it); doc.items[i] = { id, rev: it.rev + 1, deleted: true }; console.log('removed', id, it.title); }
  else if (cmd === 'adopt') {
    const t = args[0], o = json(t.slice(t.indexOf('{')));
    for (const p of o.items) {
      const f = Object.fromEntries(Object.entries(p).filter(([k, v]) => RULES[k] && RULES[k](v))), it = doc.items.find(i => i.id === p.id);
      if (!it) { doc.items.push({ id: p.id, rev: Math.max(1, p.rev), ...f }); console.log('took over', p.id, p.title); }
      else if (!it.deleted && it.rev <= p.rev) Object.assign(it, f);
    }
    for (const it of live()) if (!o.items.some(p => p.id === it.id)) console.log('not on the phone (deleted there, or not picked up yet):', it.id, it.title);
  } else if (cmd !== 'show') die('Commands: show, add, basics, edit, rm, adopt, key, pack');
  if (cmd !== 'show') write(doc, key); else console.log(live().length ? live().map(i => JSON.stringify(i)).join('\n') : 'The list is empty.');
}
