'use strict';
// How long a campaign pilot lasts at each difficulty, with a computer pilot of a given skill flying for the player.
// Run with: node tools/levels.js [pilots per level, default 60] [skill of the player's stand-in, default veteran]. One process per core.
const { fork } = require('child_process'), os = require('os');
const B = require('../engine.js'), A = require('../ai.js'), C = require('../campaign.js'), Levels = require('../levels.js');
function life(level, skill, s) {
  const svc = ['british', 'french', 'german', 'american'][s % 4], from = C.STARTS[svc].starts[0], l = C.choices(svc, from), c = C.start({ name: 'Lt. Test', service: svc, from, squad: l[s % l.length], seed: s, level });
  const o = { level, flown: 0, won: 0, foes: 0, mates: 0, kills: 0, end: 'peace', first: null };
  while (!c.over && o.flown < 60) {
    if (C.me(c).status !== 'fit') { if (o.first === null) o.first = o.flown; C.wait(c); continue; }
    const set = C.setup(c), mine = set.planes.find(p => p.pilot.kind === 'human').side; o.foes += set.planes.filter(p => p.side !== mine).length; o.mates += set.planes.filter(p => p.side === mine).length;
    set.planes = set.planes.map(p => p.pilot.kind === 'human' ? { ...p, pilot: { ...p.pilot, kind: 'ai', level: skill, style: 'balanced' } } : p);
    let g = B.newGame(set); const h = [], luck = B.dice(s * 999 + o.flown).next; while (!g.over && g.turn < 300) { const r = B.resolve(g, A.plan(g, A.tails(g), undefined, luck)); g = r.game; h.push(r.record); }
    C.finish(c, set, g, h); o.flown++; o.won += c.after && c.after.won ? 1 : 0;
  }
  o.kills = C.me(c).kills; if (c.over === 'dead') o.end = 'dead'; else if (o.flown >= 60) o.end = 'long'; return o;
}
if (process.send) process.on('message', (a) => process.send(life(...a)));
else {
  const n = +process.argv[2] || 60, skill = process.argv[3] || 'veteran', jobs = [], out = []; for (let s = 1; s <= n; s++) for (const l of Levels.ORDER) jobs.push([l, skill, s]);
  let left = jobs.length;
  for (let k = 0; k < Math.max(1, os.cpus().length); k++) {
    const w = fork(__filename), next = () => jobs.length ? w.send(jobs.shift()) : w.disconnect();
    w.on('message', (o) => { out.push(o); if (!--left) for (const l of Levels.ORDER) { const q = out.filter(x => x.level === l), sum = (f) => q.reduce((t, x) => t + f(x), 0), m = q.map(x => x.flown).sort((a, b) => a - b), fl = sum(x => x.flown);
      console.log(l.padEnd(8), 'missions flown: half last', m[Math.floor(m.length / 2)], 'or more, a quarter', m[Math.floor(m.length * .75)], '| killed', (100 * sum(x => x.end === 'dead') / fl).toFixed(0) + '% of missions | won', (100 * sum(x => x.won) / fl).toFixed(0) + '% | planes', (sum(x => x.mates) / fl).toFixed(1), 'against', (sum(x => x.foes) / fl).toFixed(1), '| victories per mission', (sum(x => x.kills) / fl).toFixed(2), '| war survived', sum(x => x.end !== 'dead'), 'of', q.length); } next(); }); next();
  }
}
