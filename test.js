// Run with: node test.js
const B = require('./engine.js'), A = require('./ai.js'), assert = require('assert');
const side = (t) => B.P[t].side, rival = (s) => s === 'allied' ? 'central' : 'allied';
const crew = (types, s, level = 'veteran') => types.map((type, i) => ({ type, side: s, pilot: { name: s + i, kind: 'ai', level, style: ['balanced', 'aggressive', 'cautious'][i % 3] } }));
// One plane at a given spot. Even seats are Allied and odd seats Central, so two test planes are always enemies.
let made = 0;
const at = (type, q, r, h, x = {}) => { const g = B.newGame({ planes: crew([type], 'allied') }), seat = made++; return { ...g.planes[0], seat, side: seat % 2 ? 'central' : 'allied', q, r, h, speed: 1, last: '2S1', ...x }; };
const val = (...a) => B.shot(...a).value;
// Three shots taken from a YouPlayIt turn log.
assert.equal(val(at('HAL', 0, 0, 0), at('SE5', -3, 0, 1), 'obs', 'M'), -3);
assert.equal(val(at('HAL', 0, 0, 0), at('SE5', -1, 1, 1), 'obs', 'M'), 5);
assert.equal(val(at('AL5', 0, 0, 0), at('SE5', 2, 0, 0, { last: '1S0' }), 'fwd', 'M'), 6);
assert.deepEqual([4, 5, 9, 10, 12, 15, 16, 21, 30].map(B.hits), [[0, 0], [1, 0], [2, 0], [0, 1], [1, 1], [1, 3], [0, 4], [0, 9], [0, 9]]);
// Arcs: nothing sideways for pilots, blind spot directly astern for observers.
assert(!B.shot(at('CAM', 0, 0, 0), at('DR1', 0, 1, 0), 'fwd', 'M')); assert(!B.shot(at('CAM', 0, 0, 0), at('DR1', 4, 0, 0), 'fwd', 'M'));
assert(!B.shot(at('F2B', 0, 0, 0), at('DR1', -1, 0, 0), 'obs', 'M')); assert(B.shot(at('F2B', 0, 0, 0), at('DR1', -2, 0, 0), 'obs', 'M'));
// Tailing.
assert(B.canTail('standard', at('CAM', 0, 0, 0), at('DR1', 2, 0, 0))); assert(!B.canTail('standard', at('CAM', 0, 0, 0), at('DR1', 2, 0, 3))); assert(!B.canTail('simplified', at('CAM', 0, 0, 0), at('DR1', 2, 0, 0)));
// Move limits.
const ok = (p) => B.legal(p).ok;
assert(ok(at('SE5', 0, 0, 0, { speed: 3, last: '4S3' })).includes('32S3')); assert(!ok(at('SE5', 0, 0, 0, { speed: 3, last: '20L3' })).includes('32S3'));
assert(ok(at('SE5', 0, 0, 0, { speed: 2, last: '29S2' })).includes('29S2')); assert(!ok(at('SE5', 0, 0, 0, { speed: 2, last: '31L2' })).includes('31L2'));
assert(ok(at('CAM', 0, 0, 0, { speed: 0, last: '1S0' })).every(c => B.move(c).speed === 1)); assert.deepEqual(ok(at('CAM', 0, 0, 0, { fuel: 0 })).sort(), ['2S1', '8L1', '8R1']);
assert(ok(at('CAM', 0, 0, 0, { rudder: { dir: 'L', turns: 2 } })).every(c => B.move(c).tail === 'L')); assert.deepEqual(ok(at('CAM', 0, 0, 0, { spin: true })), ['0S2']);
assert.equal(B.deckFor('advanced').length, 27); assert.equal(B.deckFor('nokills').length, 26);
assert.throws(() => B.resolve(B.newGame({ planes: [...crew(['CAM'], 'allied'), ...crew(['DR1'], 'central')] }), [{ code: '4S3', bursts: 'MMMM', tail: 1 }, { code: '4S3', bursts: 'MMMM' }]), /cannot tail/);

// Team rules on a hand-made board: seats 0 and 1 are Allied, 2 and 3 Central. Everyone flies 2S1, one hex ahead.
const scene = (list, seed = 1, rules = 'standard') => {
  const g = B.newGame({ rules, seed, planes: list.map(p => ({ type: p.type, side: p.side, pilot: { name: p.type }, at: { q: p.q, r: p.r, h: p.h } })) });
  g.planes.forEach((p, i) => Object.assign(p, { speed: 1, last: '2S1' }, list[i].x)); return g;
};
const go = (g, tail = []) => B.resolve(g, g.planes.map((p, i) => p.out ? null : { code: p.spin ? '0S2' : '2S1', bursts: 'MMMM', tail: tail[i] === undefined ? null : tail[i] }));
const A1 = (q, r, h, x, type = 'CAM') => ({ type, side: 'allied', q, r, h, x }), C1 = (q, r, h, x, type = 'DR1') => ({ type, side: 'central', q, r, h, x });
const shots = (r) => r.record.log.filter(l => l.shot).map(l => l.shot);
{ // A friend exactly in the way blocks the shot; off the line it doesn't. An enemy in the way becomes the target instead.
  const blocked = go(scene([A1(2, 5, 0), A1(3, 5, 0), C1(5, 5, 0)])); assert.deepEqual(shots(blocked).map(s => [s.seat, s.target]), [[1, 2]]);
  assert.match(B.noShot(blocked.record, 0), /CAM was in the line of fire/);
  assert.deepEqual(shots(go(scene([A1(2, 5, 0), A1(3, 6, 0), C1(5, 5, 0)]))).map(s => [s.seat, s.target]), [[0, 2]]);
  assert.deepEqual(shots(go(scene([A1(2, 5, 0), C1(4, 5, 0), C1(5, 5, 0)]))).map(s => [s.seat, s.target]), [[0, 1]]);
  // A plane sharing the target's hex doesn't block it.
  assert.equal(shots(go(scene([A1(2, 5, 0), A1(4, 5, 0), C1(4, 5, 0)]))).filter(s => s.seat === 0).length, 1);
}
{ // Two enemies in one hex: the gun picks the better shot, here the one without deflection. Two-seaters can fire both ways.
  assert.equal(shots(go(scene([A1(2, 5, 0), C1(5, 4, 1), C1(4, 5, 0)]))).find(s => s.seat === 0).target, 2);
  assert.deepEqual(shots(go(scene([A1(6, 5, 0, {}, 'F2B'), C1(8, 5, 0), C1(4, 5, 0)]))).filter(s => s.seat === 0).map(s => [s.gun, s.target]), [['fwd', 1], ['obs', 2]]);
}
{ // The repeat-fire bonus needs the same target.
  const v = (x) => shots(go(scene([A1(2, 5, 0, { firedAt: x }), C1(4, 5, 0), C1(4, 0, 0)])))[0].value; assert.equal(v([1]) - v([2]), 1); assert.equal(v([2]), v([]));
}
{ // Everyone who hits on the last turn shares the kill, in full. Damage stops once the plane is down.
  let shared = 0, burned = 0;
  for (let k = 1; k < 400 && !(shared && burned); k++) {
    const r = go(scene([A1(2, 5, 0), A1(7, 5, 3), C1(4, 5, 0, { wings: 1, fuselage: 1, tail: 1 })], k)), hit = shots(r).filter(s => s.target === 2 && s.blue + s.red), e = r.record.log.find(l => l.end);
    if (e && hit.length === 2) { shared++; assert.deepEqual(e.by, [0, 1]); assert(r.game.planes[0].kills === 1 && r.game.planes[1].kills === 1 && r.game.planes[1].score > 25); assert(hit.every((s, i) => !s.late || !s.chits.length)); }
    // A plane that burns up later is credited to whoever set it alight.
    const f = go(scene([A1(2, 5, 3), A1(2, 8, 3), C1(12, 5, 0, { wings: 1, fuselage: 1, tail: 1, fire: true, litBy: [1] })], k)), b = f.record.log.find(l => l.end);
    if (b) { burned++; assert(b.burned); assert.deepEqual(b.by, [1]); assert.equal(f.game.planes[1].kills, 1); assert.equal(f.game.over.side, 'allied'); }
  }
  assert(shared && burned);
}
{ // Tail chains are fine, circles aren't.
  assert(!B.closesCircle([null, 2, null], 0, 1)); assert(B.closesCircle([null, 2, 0], 0, 1)); assert(B.closesCircle([1, null], 1, 0));
  const g = scene([A1(2, 5, 0), C1(4, 5, 0), A1(6, 5, 0)]); assert.equal(shots(go(g, [1, 2, null])).find(s => s.seat === 0).parts.some(p => p[0] === 'Tailing'), true);
  assert.throws(() => go(g, [2]), /cannot tail/);
}
{ // Far from every enemy, computer pilots fly to the fight. Before 1.0.1 they pointed away about one turn in five out there.
  let far = 0, away = 0; const Sc = require('./scenarios.js');
  for (let k = 1; k <= 12; k++) {
    const luck = B.dice(k * 31).next; let g = B.newGame({ ...Sc.setup(Sc.get('first'), null), seed: k });
    g.planes.forEach(p => { p.pilot = { kind: 'ai', name: 'P' + p.seat, level: 'veteran', style: ['aggressive', 'balanced', 'cautious'][p.seat % 3] }; });
    for (let t = 0; t < 12 && !g.over; t++) {
      g = B.resolve(g, A.plan(g, A.tails(g), undefined, luck)).game;
      for (const p of g.planes) {
        const e = g.planes.filter(x => x.side !== p.side && !x.out).sort((a, b) => B.dist(p, a) - B.dist(p, b))[0]; if (p.out || !e || B.dist(p, e) <= 9) continue;
        const [x, y] = B.xy(e.q - p.q, e.r - p.r); far++; if (B.ahead(p, e) / Math.hypot(x, y) < 0.45) away++;
      }
    }
  }
  assert(far > 100 && away / far < 0.1, `${away} of ${far} times pointed away from the fight`);
}
{ // Wingmen: you read friends you are behind, a leader's wingman sees the whole move, and nobody ever waits in a circle.
  const Sc = require('./scenarios.js'), pl = (type, side, q, r, h, kind = 'ai', level = 'veteran') => ({ type, side, q, r, h, pilot: { kind, name: type + q + r, level, style: 'balanced' } });
  const make = (l, rules = 'advanced') => { const g = B.newGame({ rules, seed: 3, planes: l }); l.forEach((p, i) => Object.assign(g.planes[i], { q: p.q, r: p.r, h: p.h, speed: 2, last: '3S2' })); return g; };
  const line = [pl('SE5', 'allied', 5, 5, 0, 'human'), pl('SE5', 'allied', 3, 5, 0), pl('SE5', 'allied', 7, 5, 0), pl('AL5', 'central', 14, 5, 3)], g = make(line), none = g.planes.map(() => null), k = AI0(g);
  function AI0(x) { return A.links(x, x.planes.map(() => null)); }
  assert.deepStrictEqual([k.see[0], k.see[1], k.see[2], k.see[3]], [[2], [0], [], []]); assert(!B.canTail('advanced', g.planes[0], g.planes[2]) && B.canRead('advanced', g.planes[0], g.planes[2])); assert.deepStrictEqual(AI0(make(line, 'simplified')).see, [[], [], [], []]);
  const o = A.plan(g, none, undefined, () => .5); assert(!o[0] && !o[1] && o[2] && o[3]); assert(A.plan(g, none, o.map((x, i) => i ? x : { code: '9L2', bursts: 'MMMM', tail: null }), () => .5).every(Boolean));
  const two = make([pl('SE5', 'allied', 5, 5, 0, 'human'), pl('SE5', 'allied', 5, 5, 0), pl('SE5', 'allied', 5, 5, 0, 'ai', 'ace'), pl('AL5', 'central', 18, 5, 3)]); assert.deepStrictEqual(AI0(two).lead, [null, 0, 0, null]);
  let follow = 0; for (const code of ['3S2', '9L2', '14R2', '4S3']) for (let i = 0; i < 10; i++) { const luck = B.dice(i * 7 + 1).next, x = A.plan(two, two.planes.map(() => null), two.planes.map((_, s) => s ? null : { code, bursts: 'MMMM', tail: null }), luck); follow += x[1].code === code; } assert(follow > 12, `followed ${follow} of 40`);
  for (let s = 1; s <= 6; s++) { // with a player in the fight, whoever the player can see has already chosen, and one more order finishes the turn
    const luck = B.dice(s * 17).next; let x = B.newGame({ ...Sc.setup(Sc.get('last'), 0), seed: s });
    while (!x.over && x.turn < 60) {
      const t = A.tails(x), half = A.plan(x, t, undefined, luck), me = x.planes[0], see = A.links(x, t).see[0]; if (!me.out) {
        assert(see.every(i => half[i])); const can = x.planes.filter(e => B.canTail(x.rules, me, e) && !B.closesCircle(t, 0, e.seat)); assert(can.every(e => half[e.seat])); const l = B.legal(me).ok; half[0] = { code: l[Math.floor(luck() * l.length)], bursts: 'MMMM', tail: can.length ? can[0].seat : null }; }
      const all = A.plan(x, t, half, luck); assert(all.every((q, i) => q || x.planes[i].out)); x = B.resolve(x, all).game;
    }
  }
}
{ // Scenario goals decide the winner and nothing else. Without one, the same dice give the same turn.
  const end = (goal, list, rules) => { const g = scene(list, 3, rules); g.goal = { got: [], ...goal }; const r = go(g); return [r.game.over && r.game.over.side, r.game.over && r.game.over.why, r]; };
  const far = C1(8, 9, 3), pair = [A1(5, 5, 0), far], w = (goal, l = pair) => end(goal, l).slice(0, 2);
  assert.deepEqual(w({ kind: 'hold', seat: 0, turns: 1 }), ['allied', 'hold']); assert.deepEqual(w({ kind: 'hold', seat: 0, turns: 2 }), [null, null]);
  assert.deepEqual(w({ kind: 'home', seat: 0 }, [A1(-1, 3, 3), far]), ['allied', 'home']); assert.deepEqual(w({ kind: 'hold', seat: 0, turns: 9 }, [A1(-1, 3, 3), far]), ['central', 'left']);
  assert.deepEqual(w({ kind: 'home', seat: 0 }, [A1(3, 0, 5), far]), ['central', 'left']);
  assert.deepEqual(w({ kind: 'photo', seat: 0, spots: [[9, 9]] }, [A1(-1, 3, 3), far]), ['central', 'empty']); assert.deepEqual(w({ kind: 'photo', seat: 0, spots: [[9, 9]], got: [0] }, [A1(-1, 3, 3), far]), ['allied', 'photo']);
  const snap = end({ kind: 'photo', seat: 0, spots: [[6, 6], [12, 2]] }, pair)[2]; assert.deepEqual([snap.game.goal.got, snap.record.goal.got], [[0], []]); assert.match(snap.record.log.find(l => /Photo/.test(l.text)).text, /1 of 2/);
  const plain = go(scene(pair, 3)); assert(!('goal' in plain.game) && !('goal' in plain.record)); assert.deepStrictEqual(end({ kind: 'hold', seat: 0, turns: 9 }, pair)[2].game.planes, plain.game.planes);
}
{ // Same setup, seed and orders give the same fight. A player's view leaves out what they shouldn't know.
  const g = scene([A1(2, 5, 0), C1(4, 5, 0, { engine: 2, jamF: true })], 7); assert.deepStrictEqual(go(g), go(g));
  const v = B.viewFor(g, 0); assert(!('rng' in v) && !('engine' in v.planes[1]) && !('jamF' in v.planes[1]) && v.planes[0].engine === 6); assert.equal(B.viewFor({ ...g, rules: 'simplified' }, 0).planes[1].engine, 2);
}

{ // The tutorial's scripted turns: every move is legal, both lessons' shots hit, the tailing hint is right and the fight goes on.
  const T = require('./tutorial.js'), want = T.CARDS.filter(c => c.want).map(c => c.want); let g = B.newGame(T.setup); const got = [];
  want.forEach((code, i) => {
    const tail = i === 3 ? 1 : null; if (tail) assert.equal(B.move(T.FOE[i + 1]).tail, 'L');
    const r = B.resolve(g, [{ code, bursts: 'MMMM', tail }, { code: T.FOE[i + 1], bursts: 'SSSS', tail: null }]); g = r.game; got.push(shots(r).filter(s => s.seat === 0 && s.blue + s.red).length); assert.equal(shots(r).filter(s => s.seat === 1).length, 0);
  });
  assert.deepEqual(got, [0, 0, 1, 1]); assert(!g.over); assert(T.CARDS[T.CARDS.length - 1].free);
}
{ // Starting positions: formations and zones keep the sides apart, and scattered planes never share a hex.
  for (const [name, b] of Object.entries(B.BOARDS)) for (const n of [1, 2, 3, 6, 9]) {
    const [a, c] = ['allied', 'central'].map(s => B.zone(b, n, s)); assert(a.length >= n + 12 && c.length >= n + 12 && a.every(h => B.onBoard(b, h.q, h.r))); assert(a.every(h => c.every(k => B.dist(h, k) > 3)), name + n);
    for (let seed = 1; seed < 9; seed++) {
      const planes = [...crew(Array(n).fill('CAM'), 'allied'), ...crew(Array(n).fill('DR1'), 'central')], f = B.newGame({ board: name, seed, place: 'free', planes });
      assert.equal(new Set(f.planes.map(p => p.q + ',' + p.r)).size, 2 * n); assert(f.planes.every(p => B.onBoard(f.board, p.q, p.r)));
      const g = B.newGame({ board: name, seed, place: 'area', planes }); assert(g.planes.every(p => (p.side === 'allied' ? a : c).some(h => h.q === p.q && h.r === p.r)), `${name} ${n}`);
    }
  }
}
{ // Pilot names: surnames are unique across every list, never repeat in a fight, and stay away for several fights.
  const N = require('./names.js'), every = Object.values(N.LISTS).flatMap(l => l.names), last = (n) => n.split(' ').pop(); assert.equal(new Set(every).size, every.length); assert(every.length > 200);
  const d = B.dice(5), types = ['SE5', 'CAM', 'S13', 'N28', 'SP7', 'DR1', 'DV7', 'AL5', 'PF3', 'SS3']; let recent = [];
  for (let k = 0; k < 300; k++) {
    const r = N.deal(types, recent, d.next), l = r.names.map(last); assert.equal(new Set(l).size, types.length); assert(!l.some(n => recent.slice(-40).includes(n)));
    assert(N.LISTS.american.names.includes(l[3])); assert(l.slice(5).every(n => N.LISTS.german.names.includes(n))); recent = r.recent; assert(recent.length <= 60);
  }
  const nine = N.deal(Array(9).fill('N28'), N.LISTS.american.names.slice(), d.next).names; assert.equal(new Set(nine.map(last)).size, 9);
}
{ // Scenarios: planes exist, belong to their side, were at the front by then, and start on separate hexes on the map.
  const Sc = require('./scenarios.js'), Ac = require('./aces.js'); assert.equal(Sc.LIST.length, 12); assert.equal(new Set(Sc.LIST.map(s => s.id)).size, 12);
  for (const s of Sc.LIST) {
    const all = Sc.types(s), when = Sc.when(s); assert(/^191[78]-(0[1-9]|1[0-2])$/.test(when) && s.won >= 0 && s.won <= 100, s.id);
    all.forEach((t, i) => { assert.equal(side(t), i < s.allied.length ? 'allied' : 'central', s.id); assert(Object.values(B.P[t].by).some(([a, b]) => a <= when && b >= when), `${s.id}: ${t} was not at the front`); });
    for (const [i, id] of Object.entries(s.aces || {})) assert(Ac.flew(all[i], when).some(a => a.id === id), `${s.id}: ${id} was not there`);
    if (s.starts) assert.equal(s.starts.length, all.length);
    for (let k = 0; k < all.length; k++) {
      const set = Sc.setup(s, k), g = B.newGame({ ...set, seed: k }); assert.equal(set.planes.filter(p => p.pilot.kind === 'human').length, 1); assert.equal(new Set(g.planes.map(p => p.q + ',' + p.r)).size, all.length);
      for (const board of Sc.boards(s)) { const x = B.newGame({ ...Sc.setup(s, k, { board }), seed: k }); assert.equal(x.board.w, B.BOARDS[board].w); assert(x.planes.every(p => B.onBoard(x.board, p.q, p.r)) && (!x.goal || (x.goal.spots || []).every(([q, r]) => B.onBoard(x.board, q, r)))); }
      assert.equal(!!g.goal, !!s.goal); assert(s.fuel >= 1 && Sc.boards(s)[0] && Sc.boards(s).includes(s.board) && Sc.goalText(g.goal, g.planes, k));
      assert(g.planes.every(p => B.onBoard(g.board, p.q, p.r) && B.legal(p).ok.length)); if (s.starts) assert(g.planes.every((p, i) => p.h === s.starts[i][2] && p.r === s.starts[i][1]));
    }
  }
}

{ // Real aces: known planes on their own side, dates that fit the plane, the pilot's life and the squadrons, and safe lookups.
  const Ac = require('./aces.js'), N = require('./names.js'), invented = Object.values(N.LISTS).flatMap(l => l.names), date = /^191[78]-\d\d$/; assert(Ac.LIST.length >= 30); assert.equal(new Set(Ac.LIST.map(a => a.id)).size, Ac.LIST.length);
  for (const a of Ac.LIST) {
    assert(a.kills > 4 && A.STYLES[a.style] && a.bio && a.country && !/[<>&"`]/.test(a.name) && !invented.includes(Ac.last(a)), a.id); const types = Object.entries(a.planes); assert(types.length && a.units.length);
    for (const [, f, t] of a.units) assert(date.test(f) && date.test(t) && f <= t, a.id);
    for (const [type, x] of types) {
      const at = (m) => Object.entries(B.P[type].by).some(([s, [f, t]]) => f <= m && t >= m && (s === 'german') === (a.service === 'german')); assert(at(x.from) && at(x.to), `${a.id}: ${type} dates`); assert(date.test(x.from) && x.from <= x.to && (!a.died || x.to <= a.died.slice(0, 7)), `${a.id}: ${type}`);
      assert(a.units.some(([, f, t]) => f <= x.from && t >= x.from), `${a.id}: no squadron for ${type}`); if (x.paint) assert(x.look && Object.keys(x.paint).every(k => 'wftcbs'.includes(k) || k === 'face'), a.id);
    }
  }
  for (const id of ['constructor', '__proto__', '', undefined, 5, {}]) assert.equal(Ac.get(id), null); assert.equal(Ac.plane('voss', 'constructor'), null);
  const d = B.dice(3), ai = (type, level, more) => ({ type, side: side(type), pilot: { kind: 'ai', level, ...more } }), me = (type, more) => ({ type, side: side(type), pilot: { id: 'me', name: 'You', kind: 'human', ...more } }); let guests = 0;
  for (let k = 0; k < 400; k++) {
    const l = Ac.cast([me('DR1', { pick: 'voss' }), ...Array(8).fill(0).map(() => ai('DR1', 'ace')), ai('CAM', 'veteran'), ai('SE5', 'ace', { pick: 'mccudden' }), ai('SE5', 'ace')], { rand: d.next }), ids = l.map(p => p.pilot.ace).filter(Boolean);
    assert.equal(new Set(ids).size, ids.length); assert.equal(l[0].pilot.ace, 'voss'); assert.equal(l[0].pilot.name, 'You'); assert.equal(l[9].pilot.ace, undefined); assert.equal(l[10].pilot.name, 'Maj. James McCudden'); assert(l[11].pilot.ace);
    const g = Ac.cast([me('CAM'), ai('DR1', 'veteran')], { when: '1917-09', guests: true, rand: d.next }), p = g[1].pilot; if (p.guest) { guests++; assert(['voss', 'richthofen', 'wolff'].includes(p.ace) && p.level === 'ace'); }
    const again = Ac.cast(g, { when: '1917-09', rand: d.next })[1].pilot; assert.equal(again.level, 'veteran'); assert.equal(again.ace, undefined); // the guest doesn't come back when the fight is flown again
  }
  assert(guests > 25 && guests < 80); assert.equal(Ac.cast([ai('SS1', 'ace')])[0].pilot.ace, undefined); assert.equal(Ac.cast([ai('DR1', 'ace')], { when: '1917-01' })[0].pilot.ace, undefined);
  { // Göring is only ever an enemy, whatever a setup asks for.
    let met = 0; const him = (p) => p.pilot.ace === 'goring', types = Object.keys(Ac.get('goring').planes);
    for (const t of types) { assert(!Ac.flew(t).some(a => a.id === 'goring') && Ac.flew(t, null, true).some(a => a.id === 'goring')); assert(him(Ac.cast([me('CAM'), ai(t, 'ace', { pick: 'goring' })])[1])); }
    for (let k = 0; k < 300; k++) for (const t of types) {
      assert(!Ac.cast([me(t, { pick: 'goring' }), ...Array(5).fill(0).map(() => ai(t, 'ace', { pick: 'goring' }))], { rand: d.next }).some(him)); assert(!Ac.cast([ai(t, 'ace', { pick: 'goring' })], { rand: d.next }).some(him));
      met += Ac.cast([me('CAM'), ai(t, 'ace')], { rand: d.next }).some(him);
    }
    assert(met > 50);
  }
  const fixed = ai('DR1', 'ace', { fixed: true, name: 'X' }); assert.deepStrictEqual(Ac.cast([fixed], { guests: true, rand: () => 0 })[0], fixed);
}
{ // Versions: numbers go down the list, the built page is whole, and a changed page needs a higher number.
  const V = require('./version.js'), Bd = require('./tools/build.js'); assert(/^\d+\.\d+\.\d+$/.test(V.NOW) && V.NEWS.every((n, i) => n.what.length && (!i || V.newer(V.NEWS[i - 1].v, n.v))));
  assert(V.newer('0.10.0', '0.9.9') && V.newer('1.0.0', '0.9.9') && !V.newer('0.9.0', '0.9.0') && !V.newer('0.9.0', '0.9.1') && !V.newer(undefined, '0.9.0') && !V.newer('<b>', '0.9.0'));
  const page = Bd.page(); assert(page.includes("v: '" + V.NOW + "'") && page.includes('function checkNewer'));
  assert(Bd.refuse('new', '0.9.0', { v: '0.9.0', html: 'old' }) && Bd.refuse('new', '0.8.0', { v: '0.9.0', html: 'old' })); assert.equal(Bd.refuse('new', '0.9.1', { v: '0.9.0', html: 'old' }), ''); assert.equal(Bd.refuse('same', '0.9.0', { v: '0.9.0', html: 'same' }), ''); assert.equal(Bd.refuse('new', '0.9.0', null), '');
}
const J0 = (x) => JSON.parse(JSON.stringify(x));
{ // Campaigns: every ace has a squadron here, planes fit their dates, the war runs to the Armistice, and fates follow the dice.
  const C = require('./campaign.js'), Ac = require('./aces.js'), ok = (type, m, service) => { const w = B.P[type].by[service]; return w && w[0] <= m && w[1] >= m; };
  for (const [id, s] of Object.entries(C.SQUADS)) if (!s.far) for (let day = 0; day < C.END; day += 30) { const m = C.month(day); if (C.active(id, m)) assert(ok(C.squadType(id, m), m, s.service), `${id} ${m} ${C.squadType(id, m)}`); }
  assert.equal(C.say(0), '1 January 1917'); assert.equal(C.say(C.END), '11 November 1918'); assert.equal(C.dayOf('1918-04'), 455);
  const check = (c) => {
    const m = C.month(c.day), x = c.mission; assert.equal(new Set(c.roster.map(e => e.id)).size, c.roster.length); assert(c.roster.length < 420 && JSON.stringify(c).length < 120000); if (!x) return;
    const set = C.setup(c), you = set.planes.filter(p => p.pilot.kind === 'human'), g = B.newGame(set); assert.equal(you.length, 1); assert.equal(you[0].pilot.id, c.flying); assert.equal(new Set(x.planes.map(p => p.id)).size, x.planes.length);
    for (const p of set.planes) { assert.equal(side(p.type), p.side); assert(Object.values(B.P[p.type].by).some(([a, b]) => a <= m && b >= m), `${p.type} ${m}`); assert(p.pilot.ace !== 'goring' || p.side !== you[0].side); assert(p.pilot.fixed && C.get(c, p.pilot.id).status === 'fit'); }
    if (g.goal) assert(B.P[g.planes[g.goal.seat].type].obs && g.goal.spots.every(([q, r]) => B.onBoard(g.board, q, r)));
  };
  let kinds = new Set(), n = 0;
  for (const service of Object.keys(C.STARTS)) for (const from of C.STARTS[service].starts) {
    const l = C.choices(service, from); assert(l.length);
    for (const squad of l) {
      const c = C.start({ name: 'Lt. Test', service, from, squad, seed: 7 + n++ }), again = C.start({ name: 'Lt. Test', service, from, squad, seed: 6 + n }); assert.deepStrictEqual(c, again); // the same seed is the same war
      assert.equal(C.month(c.day), from); if (service === 'german') assert(!c.roster.some(e => e.ace === 'goring')); else assert(c.roster.some(e => e.ace === 'goring')); assert(!C.acesIn(squad, from).some(t => /ring$/.test(t)));
      check(c); if (squad !== l[n % l.length]) continue; let d = J0(c); assert(C.upgrade(d)); while (!d.over) { if (d.mission) kinds.add(d.mission.kind); C.rest(d); check(d); } assert.equal(d.over, 'peace'); assert(C.leaders(d)[0].kills > 20 && C.leaders(d)[0].kills < 160);
      if (from === '1917-01' && service === 'american') assert.equal(C.me(d).service, 'american');
      d = J0(c); C.me(d).status = 'hospital'; C.me(d).back = d.day + 40; const w = C.mates(d)[0]; assert(C.standIn(d, w.id) && d.flying === w.id); check(d); const day = d.day; C.wait(d); assert(d.flying === d.me && C.me(d).status === 'fit' && d.day >= day + 30); check(d);
      d = J0(c); C.me(d).status = 'prison'; C.me(d).back = null; C.wait(d); assert.equal(d.over, 'peace');
    }
  }
  assert.equal(kinds.size, 5); assert.equal(C.upgrade({ v: 2 }), null); assert.equal(C.upgrade(null), null); void Ac;
  // Fates. The west half is Allied ground.
  const p = (o) => ({ side: 'allied', q: 2, r: 0, engine: 5, fuel: 9, wounded: false, out: null, ...o }), roll = (k) => ({ die: () => k, n: () => 0 }), F = (o, k, b) => C.fate(p(o), 20, b, roll(k)).end;
  for (let k = 1; k < 7; k++) { assert.equal(F({ out: 'exploded' }, k), 'dead'); assert.equal(F({ out: 'pilot' }, k), 'dead'); assert.equal(F({}, k), 'fit'); assert.equal(F({ out: 'home', engine: 0 }, k), 'fit'); assert.equal(F({ q: 15, engine: 0 }, k), k < 5 ? 'prison' : 'fit'); assert.equal(F({ engine: 0 }, k), k < 2 ? 'hospital' : 'fit');
    assert.equal(F({ out: 'shot' }, k), k < 3 ? 'dead' : k < 6 ? 'hospital' : 'fit'); assert.equal(F({ out: 'shot' }, k, true), k < 4 ? 'dead' : k < 6 ? 'hospital' : 'fit'); assert.equal(F({ out: 'shot', q: 15 }, k), k < 3 ? 'dead' : 'prison'); assert.equal(F({ out: 'shot', q: 15, side: 'central' }, 4), 'hospital'); }
  // A few fights flown for real, each counted once.
  const c = C.start({ name: 'Lt. Test', service: 'british', from: '1917-09', squad: 'n8', seed: 3 }); let flown = 0;
  while (flown < 6 && !c.over) {
    if (!c.mission) { C.wait(c); continue; } const set = C.setup(c); set.planes.forEach(q => { if (q.pilot.kind === 'human') q.pilot = { ...q.pilot, kind: 'ai', level: 'ace', style: 'balanced' }; });
    let g = B.newGame(set); const h = [], luck = B.dice(flown).next, sum = () => c.roster.reduce((s, e) => s + e.sorties, 0), was = sum(); while (!g.over) { const r = B.resolve(g, A.plan(g, A.tails(g), undefined, luck)); g = r.game; h.push(r.record); }
    const kept = J0(c); assert(C.finish(c, set, g, h)); assert(!C.finish(c, set, g, h)); assert.equal(sum(), was + set.planes.length); assert(c.log.length && c.after.fate); const twin = J0(kept); C.finish(twin, set, g, h); assert.deepStrictEqual(J0(twin), J0(c)); check(c); flown++; if (c.over === 'dead') { C.enlist(c, 'Lt. Next', 'n8'); check(c); }
  }
  { // Accounts: a kind of save travels as one text, comes back the same, and a full browser keeps what it had. Two lists of battles join up.
    const St = require('./store.js'), box = new Map(); let room = Infinity; const was = global.localStorage;
    Object.defineProperty(global, 'localStorage', { configurable: true, writable: true, value: { getItem: (k) => box.has(k) ? box.get(k) : null, setItem: (k, v) => { if (String(v).length > room) throw new Error('full'); box.set(k, String(v)); }, removeItem: (k) => box.delete(k) } });
    const told = []; St.watch((k) => told.push(k)); St.keepCampaign({ day: 3 }); box.set('blue-max-mission', '{"m":1}'); const t = St.bundle('campaign'); assert(!St.blank('campaign', t)); St.wipe('campaign'); assert(St.blank('campaign', St.bundle('campaign')) && !box.size);
    assert(St.unbundle('campaign', t)); assert.equal(St.bundle('campaign'), t); assert.deepStrictEqual(St.campaign(), { day: 3 }); room = 20; assert(!St.unbundle('campaign', JSON.stringify(['x'.repeat(50), null]))); assert.equal(St.bundle('campaign'), t); room = Infinity;
    assert(!St.unbundle('campaign', 'junk')); assert.equal(St.bundle('campaign'), t); St.level('ace'); St.level('ace'); St.dropMission(); assert.deepStrictEqual(told, ['campaign', 'fight', 'campaign']); assert(St.blank('fight', St.bundle('fight')));
    const l = (...ids) => JSON.stringify([JSON.stringify(ids.map(i => ({ id: 'b' + i, at: i })))]); assert.equal(St.join(l(3, 1), l(4, 1, 2)), l(4, 3, 2, 1)); assert(St.blank('battles', l()) && !St.blank('battles', l(1)) && St.blank('battles', '[null]'));
    St.watch(null); Object.defineProperty(global, 'localStorage', { configurable: true, writable: true, value: was });
  }
  { // Difficulty: enemies, numbers, rules and crashes follow the level, changing it never deals a new mission, and old campaigns are veteran.
    const L = require('./levels.js'), mk = (level, seed = 5) => C.start({ name: 'Lt. Test', service: 'british', from: '1917-09', squad: 'b56', seed, level }), foes = (x) => { const s = C.setup(x), me = s.planes.find(p => p.pilot.kind === 'human').side; return { n: s.planes.filter(p => p.side !== me).length, s, me }; };
    for (let s = 1; s <= 20; s++) {
      const x = mk('veteran', s), was = J0(x.mission), v = foes(x); C.me(x).sorties = 9; assert(!C.setLevel(x, 'veteran') && !C.setLevel(x, 'general')); assert(C.setLevel(x, 'cadet')); check(x); const e = foes(x); assert(x.mission.kind === was.kind && x.mission.n === was.n && x.mission.day === was.day); assert(e.s.rules === 'nokills' && e.s.campaign.level === 'cadet' && v.s.rules === 'advanced');
      for (const p of e.s.planes) assert.equal(p.pilot.kind === 'human' || p.pilot.level, p.pilot.kind === 'human' || (p.side === e.me ? C.get(x, p.pilot.id).level : L.foe('cadet', C.get(x, p.pilot.id).level))); assert(e.s.planes.length - e.n === 1 || e.n < e.s.planes.length - e.n || x.mission.kind === 'intercept');
      C.setLevel(x, 'ace'); check(x); assert(foes(x).n >= e.n); C.setLevel(x, 'cadet'); assert.deepStrictEqual(foes(x).s.planes.map(p => p.pilot.name), e.s.planes.map(p => p.pilot.name)); }
    for (let k = 1; k < 7; k++) for (const [l, need] of [['cadet', 2], ['veteran', 3], ['ace', 4], [undefined, 3]]) { const f = (b) => C.fate({ side: 'allied', q: 2, r: 0, engine: 5, fuel: 9, out: 'shot' }, 20, b, { die: () => k, n: () => 0 }, l).end; assert.equal(f(false) === 'dead', k < need); assert.equal(f(true) === 'dead', k < need + 1); }
    const old = J0(mk('veteran')); delete old.level; delete old.easiest; delete old.mission.from; assert.equal(C.upgrade(old).level, 'veteran'); assert(C.setLevel(old, 'cadet')); check(old); assert.equal(L.easier('ace', 'cadet'), 'cadet'); assert.equal(L.easier(undefined, 'ace'), 'veteran');
    const Sc2 = require('./scenarios.js'), one = Sc2.setup(Sc2.get('alone'), 0, { level: 'cadet' }), low = L.shift('cadet', one.planes); assert(one.rules === 'nokills' && low[3].pilot.level === 'veteran' && low[1].pilot.level === one.planes[1].pilot.level); assert.deepStrictEqual(L.unshift(low), one.planes); assert.equal(Sc2.setup(Sc2.get('alone'), null).rules, 'advanced');
  }
  { // Medals follow the country, the date and the count, once each. Offers move you only when you say yes.
    const at = (service, squad, from, kills) => { const x = C.start({ name: 'Lt. Test', service, from, squad, seed: 5 }), e = C.me(x); const l = []; for (let k = 0; k < kills; k++) { const t = C.credit(x, e); if (t) l.push(e.kills + ' ' + t); } return l; };
    assert.deepStrictEqual(at('german', 'j2', '1917-01', 20), ['1 the Iron Cross, 2nd Class', '4 the Iron Cross, 1st Class', '12 the House Order of Hohenzollern', '16 the Pour le M\u00e9rite, the Blue Max']);
    assert(/^20 the Pour/.test(at('german', 'j2', '1917-09', 40)[3])); assert(/^25 the Pour/.test(at('german', 'j2', '1918-04', 40)[3]));
    assert.deepStrictEqual(at('british', 'b60', '1917-01', 20), ['5 the Military Cross', '12 a bar to the Military Cross', '20 the Distinguished Service Order']); assert(/^5 the Distinguished Service Cross/.test(at('british', 'n8', '1917-09', 5)[0]));
    assert.deepStrictEqual(at('american', 'a94', '1918-04', 9), ['2 the Distinguished Service Cross', '5 an oak leaf cluster to the Distinguished Service Cross', '9 an oak leaf cluster to the Distinguished Service Cross']); assert.equal(at('french', 'f3', '1917-01', 60).length, 4);
    const x = C.start({ name: 'Lt. Test', service: 'german', from: '1917-09', squad: 'j2', seed: 5 }), old = J0(x); x.offer = { squad: 'j11', day: x.day, by: 'a-richthofen' }; const no = J0(x);
    assert(C.answer(x, true)); assert.equal(C.me(x).squad, 'j11'); assert(x.mission && !x.offer); check(x); C.answer(no, false); assert(C.me(no).squad === 'j2' && !no.offer && no.mission); assert(!C.answer(no, true));
    delete old.tally; delete old.offer; delete old.top; old.roster.forEach(e => delete e.medals); C.me(old).kills = 5; const lines = old.news.length; assert(C.upgrade(old)); assert.deepStrictEqual(C.me(old).medals.map(q => q.id), ['ek2', 'ek1']); assert.equal(old.news.length, lines); check(old);
  }
  console.log('Campaign check passed.');
}
// Whole fights with every plane, rule set and several sizes. resolve() throws on any illegal move.
// Each one is also replayed from its records, and its report has to rebuild it exactly.
const R = require('./report.js'), St = require('./store.js'), J = (x) => JSON.parse(JSON.stringify(x));
const T = Object.keys(B.P), al = T.filter(t => side(t) === 'allied'), ce = T.filter(t => side(t) === 'central'), pickN = (l, k, n) => Array.from({ length: n }, (_, i) => l[(k + i) % l.length]);
const sizes = [[1, 1, 200], [2, 2, 24], [1, 3, 16], [4, 4, 8], [9, 9, 2]]; let n = 0, total = 0, last = null; const done = [], seen = {}, whys = {}, Sf = require('./scenarios.js'), fights = [];
for (const [a, c, count] of sizes) for (let i = 0; i < count; i++) fights.push([a, c, { rules: ['simplified', 'standard', 'advanced', 'nokills'][i % 4], seed: i, fuel: 1 + (i % 7 === 6), planes: [...crew(pickN(al, i, a), 'allied', i % 3 ? 'veteran' : 'rookie'), ...crew(pickN(ce, i * 3, c), 'central', i % 5 ? 'veteran' : 'ace')] }]);
for (const s of Sf.LIST) for (let i = 0; i < (s.goal ? 24 : 1); i++) { const set = Sf.setup(s, null); set.planes.forEach((p, k) => { p.pilot.name = 'P' + k; p.pilot.style = 'balanced'; }); fights.push([s.allied.length, s.central.length, { ...set, seed: i + 1 }]); }
for (const [a, c, setup] of fights) {
  let g = B.newGame(setup); assert.equal(new Set(g.planes.map(p => p.q + ',' + p.r)).size, a + c); assert(g.planes.every(p => B.onBoard(g.board, p.q, p.r)));
  const history = [], luck = B.dice(setup.seed + 99).next; // the same fights every time
  while (!g.over && g.turn < 300) {
    const r = B.resolve(g, A.plan(g, A.tails(g), undefined, luck)); g = r.game; history.push(r.record); r.record.log.forEach(l => { const t = l.shot ? 'shot' : l.text.replace(/[.(].*/, '').trim(); seen[t] = (seen[t] || 0) + 1; });
  }
  for (const p of g.planes) { assert(p.score >= 0); for (const k of ['engine', 'wings', 'fuselage', 'tail', 'fuel']) assert(p[k] >= 0); }
  for (const r of history) assert.deepStrictEqual(J(B.resolve({ ...g, over: null, turn: r.turn, rng: r.rng, planes: r.before, ...(r.goal ? { goal: r.goal } : {}) }, r.orders).record), J(r));
  if (g.over) { const s = B.summary(g); assert(s.finished && s.pilots.length === a + c && ['allied', 'central', null].includes(s.winner)); if (g.over.why) whys[setup.goal.kind + ' ' + g.over.why] = (whys[setup.goal.kind + ' ' + g.over.why] || 0) + 1; else assert(!g.planes.some(p => p.side === 'allied' && !p.out) || !g.planes.some(p => p.side === 'central' && !p.out)); }
  total++; n += !!g.over; last = { v: 2, seat: 0, setup, game: g, history, sel: null, bursts: 'MMMM', tail: null, tails: [], orders: [] }; if (g.over && total % 5 === 0) done.push(last);
}
assert.equal(n, total);
assert.deepStrictEqual(J(St.upgrade(J(R.slim(last)))), J(last));
// Saved battles: whatever the game writes reads back unchanged, and damaged or hostile ones are refused or made harmless.
const Bt = require('./battles.js');
(async () => {
  // Moving: every save arrives unchanged from the old address, nothing here is lost without asking, and a link made by somebody else can't bring markup.
  const M = require('./moving.js'), C = require('./campaign.js'), J0 = JSON.stringify, St = require('./store.js'), box = new Map(), was = global.localStorage; Object.defineProperty(global, 'localStorage', { configurable: true, writable: true, value: { getItem: (k) => box.has(k) ? box.get(k) : null, setItem: (k, v) => box.set(k, String(v)), removeItem: (k) => box.delete(k) } });
  const never = () => { throw new Error('asked'); }, war = C.start({ name: "Lt. O'Test", service: 'french', from: '1917-01', squad: C.choices('french', '1917-01')[0], seed: 7, level: 'cadet' }); for (let i = 0; i < 25 && !war.over; i++) (war.mission ? C.rest : C.wait)(war);
  const l = (...ids) => JSON.stringify(ids.map(i => ({ id: 'b' + i, at: i, title: 'Max & "Co"'.replace(/"/g, ''), data: 'BM1:ab+/=' }))); assert(!M.any(M.all())); St.keepCampaign(war); St.level('ace'); box.set('blue-max-battles', l(2, 1)); box.set('blue-max-duel', JSON.stringify({ history: [1], setup: { brief: war.mission } }));
  { const f = box.get('blue-max-duel'); box.set('blue-max-duel', J0({ ...JSON.parse(f), draft: { text: '<b>"it broke"' } })); assert.equal(JSON.parse(JSON.parse((await M.read(await M.pack(M.all())))[1])[0]).draft, undefined); box.set('blue-max-duel', f); }
  const sent = M.all(), link = await M.pack(sent); assert(M.any(sent) && /^[\w.-]+$/.test(link)); box.clear(); assert.deepStrictEqual(await M.take(link, never), ['campaign', 'fight', 'battles']); assert.deepStrictEqual(M.all(), sent); assert.deepStrictEqual(await M.take(link, never), []);
  St.keepCampaign({ day: 1 }); box.set('blue-max-battles', l(3, 1)); assert.deepStrictEqual(await M.take(link, async () => 'here'), ['battles']); assert.equal(St.campaign().day, 1); assert.deepStrictEqual(JSON.parse(box.get('blue-max-battles')).map(b => b.id), ['b3', 'b2', 'b1']); assert.deepStrictEqual(await M.take(link, async () => 'account'), ['campaign']); assert.equal(St.campaign().day, war.day);
  const evil = async (x) => assert.rejects(async () => M.take(await M.pack(x), never)), keep = M.all(); for (const bad of ['<img src=x onerror=alert(1)>', 'a" onclick="x', 'a`b']) { await evil([JSON.stringify([JSON.stringify({ name: bad }), null]), sent[1], sent[2]]); await evil([JSON.stringify([JSON.stringify({ [bad]: 1 }), null]), sent[1], sent[2]]); await evil([sent[0], JSON.stringify([null, bad]), sent[2]]); }
  await evil(['[]']); await evil('x'); await assert.rejects(M.take(link.slice(0, -40), never)); await assert.rejects(M.take('', never)); assert.deepStrictEqual(M.all(), keep); Object.defineProperty(global, 'localStorage', { configurable: true, writable: true, value: was }); console.log('Moving check passed.');
})().catch((e) => { console.error(e); process.exit(1); });
(async () => {
  for (const b of done) {
    const s = await Bt.read(Bt.fromLink(Bt.toLink(await Bt.pack(b, { title: 'T', by: 'Me', at: 5 })))); assert.deepStrictEqual(s.history, J(b.history)); assert.deepStrictEqual(s.game, J(b.game)); assert.equal(s.by, 'Me');
  }
  const b = done[0], bad = async (f) => { const x = J(b); f(x); return Bt.read(await R.pack(x)); };
  const x = await bad(s => { s.title = '<img src=x onerror=alert(1)>'; s.game.planes[0].pilot.name = '<b>"x"</b>'; s.game.planes[0].jamF = '<i>'; s.setup.tutorial = true; });
  assert(!/[<>]/.test(JSON.stringify(x))); assert.equal(x.setup.tutorial, undefined);
  for (const f of [s => { s.game.board.w = 1e6; }, s => { s.game.planes[0].type = 'constructor'; }, s => { s.history[0].after.pop(); }, s => { s.history[0].orders[0].code = '99S9'; }, s => { s.game.over = null; }, s => { s.seat = 77; }, s => { s.history[0].paths[0] = [['1', 2]]; }, s => { delete s.game.planes[0].pilot; }]) await assert.rejects(bad(f));
  await assert.rejects(Bt.read('BM1:abcd')); await assert.rejects(Bt.read('hello')); assert.throws(() => Bt.fromLink('1.<b>'));
  console.log('Saved battles check passed:', done.length, 'fights.');
})().catch((e) => { console.error(e); process.exit(1); });
R.pack(last).then(async (p) => {
  assert.deepStrictEqual(await R.unpack(p), J(last)); assert.deepStrictEqual(await R.unpack('Hello\n> ' + p.replace(/(.{70})/g, '$1\n> ') + '\n'), J(last));
  console.log(`Report check passed: ${last.game.planes.length} planes, ${last.history.length} turns in ${p.length} characters.`);
}).catch((e) => { console.error(e); process.exit(1); });
console.log('All checks passed.', n, 'of', total, 'fights finished.', seen, whys); assert(whys['hold hold'] && whys['home home'] && Object.keys(seen).some(k => /Photographed.*2 of 2/.test(k)));
