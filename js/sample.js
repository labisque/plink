// A made-up list with made-up history, only for the try-out page.
export function sample(D) {
  const S = D.S, t = D.today(), from = D.plus(t, -40);
  S.sample = true;
  const add = o => { const it = D.make(o); it.created = it.kind === 'once' ? t : from; return it; };
  const list = [
    add({ title: 'Drink water', times: 3 }),
    add({ title: 'Read 20 pages', tiny: 'One page' }),
    add({ title: 'Stretch for 10 minutes', tiny: 'One stretch' }),
    add({ kind: 'break', title: 'Phone in bed', since: D.plus(t, -6) }),
    add({ kind: 'break', title: 'Energy drinks', since: D.plus(t, -23) }),
    add({ kind: 'once', title: 'Book the dentist' }),
    add({ kind: 'once', title: 'Finally fix the leaking tap', size: 3 }),
    add({ kind: 'once', title: 'Sort old photos', when: 'later' }),
  ];
  const odds = [.8, .75, .7, .9, 1], finds = ['zebra', 'planet', 'galaxy', 'steelie', 'ice'];
  for (let n = 40; n > 0; n--) {
    const day = D.plus(t, -n);
    list.slice(0, 5).forEach((it, i) => {
      if (it.kind === 'break' && day < it.since) return;
      if (Math.random() > odds[i] && n > 5) return;
      (S.log[day] ||= {})[it.id] = { n: it.times };
      for (let k = 0; k < (it.times > 1 ? 1 : 1); k++) S.marbles.push({ d: day, i: it.id, c: it.color, s: it.times > 1 ? 1 : it.size, k: 0, x: 1 + Math.floor(Math.random() * 9000) });
    });
    if (n % 8 === 3 && finds.length) S.marbles.push({ d: day, k: finds.pop(), x: n });
  }
  // a pit with something in it, also on a Monday
  const week = D.weekOf(t);
  if (S.marbles.filter(m => D.weekOf(m.d) === week).length < 9) for (const [c, k] of [[0, 0], [5, 0], [2, 0], [4, 0], [7, 0], [1, 0], [6, 0], [3, 0], [0, 'nebula']]) S.marbles.push({ d: week === t ? D.plus(t, 0) : week, c, k, s: 2, x: 11 + c * 7 });
  S.week = week;
  D.save();
}
