// Run with: node test.js
const B = require('./engine.js'), A = require('./ai.js'), assert = require('assert');
const at = (type, q, r, h, x = {}) => { const g = B.newGame({ you: type, foe: type }); return { ...g.planes[0], q, r, h, speed: 1, last: '2S1', ...x }; };
const val = (...a) => B.shot(...a).value;
// Three shots copied from the YouPlayIt turn log in JT's screenshot.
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
// Whole duels with every plane and rule set. resolve() throws on any illegal move.
const T = Object.keys(B.P); let n = 0, seen = {};
for (let i = 0; i < 400; i++) {
  let g = B.newGame({ you: T[i % 19], foe: T[(i * 7 + i / 19 | 0) % 19], rules: ['simplified', 'standard', 'advanced', 'nokills'][i % 4] });
  while (!g.over && g.turn < 200) { const r = B.resolve(g, [0, 1].map(s => A.choose(g, s, i % 3 ? 'veteran' : 'rookie', 'balanced', null))); g = r.game; r.record.log.forEach(l => seen[l.text] = (seen[l.text] || 0) + 1); }
  for (const p of g.planes) for (const k of ['engine', 'wings', 'fuselage', 'tail', 'fuel']) assert(p[k] >= 0);
  n += !!g.over;
}
// A problem report rebuilds the exact duel, even after a mail program has wrapped and quoted it.
const R = require('./report.js'); let g = B.newGame({ you: 'CAM', foe: 'DR1' }); const history = [];
while (!g.over && g.turn < 200) { const r = B.resolve(g, [0, 1].map(s => A.choose(g, s, 'veteran', 'balanced', null))); g = r.game; history.push(r.record); }
const S = { v: 1, opts: { you: 'CAM', foe: 'DR1' }, game: g, bursts: 'MMMM', sel: null, foeName: 'Test', style: 'balanced', foeOrder: null, history }, J = (x) => JSON.parse(JSON.stringify(x));
R.pack(S).then(async (p) => {
  assert.deepStrictEqual(await R.unpack(p), J(S)); assert.deepStrictEqual(await R.unpack('Hello\n> ' + p.replace(/(.{70})/g, '$1\n> ') + '\n'), J(S));
  console.log(`Report check passed: ${history.length} turns in ${p.length} characters.`);
}).catch((e) => { console.error(e); process.exit(1); });
console.log('All checks passed.', n, 'of 400 duels finished.', seen);
