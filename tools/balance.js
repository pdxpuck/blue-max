'use strict';
// Flies each scenario with computer pilots on every plane, at the scenario's own levels, and prints how often the Allied side wins, out of 100.
// Run with: node tools/balance.js [fights, default 200] [scenario ids]. It uses one process per core.
const { fork } = require('child_process'), os = require('os');
const B = require('../engine.js'), A = require('../ai.js'), S = require('../scenarios.js'), Aces = require('../aces.js');
function fly(s, seed) {
  const set = S.setup(s, null), styles = Object.keys(A.STYLES), d = B.dice(seed * 7919 + 13);
  set.planes.forEach((p, i) => { p.pilot.name = 'P' + i; p.pilot.style = styles[Math.floor(d.next() * styles.length)]; });
  set.planes = Aces.cast(set.planes, { when: S.when(s), rand: d.next });
  let g = B.newGame({ ...set, seed }); while (!g.over && g.turn < 400) g = B.resolve(g, A.plan(g, A.tails(g), undefined, d.next)).game;
  return { side: g.over ? g.over.side : null, turns: g.turn - 1, why: g.over && g.over.why, dry: g.planes.filter(p => p.fuel <= 0 && !(p.out && p.fuel > 0)).length / g.planes.length };
}
if (process.send) process.on('message', ([id, seed]) => process.send([id, fly(S.get(id), seed)]));
else {
  const n = +process.argv[2] || 200, ids = process.argv.slice(3), out = {}, jobs = [];
  const pick = S.LIST.filter(s => !ids.length || ids.includes(s.id)); for (let k = 0; k < n; k++) for (const s of pick) jobs.push([s.id, k + 1]);
  pick.forEach(s => { out[s.id] = { allied: 0, central: 0, draw: 0, turns: 0, dry: 0, why: {} }; }); let left = jobs.length;
  for (let c = 0; c < Math.max(1, os.cpus().length); c++) {
    const w = fork(__filename), next = () => jobs.length ? w.send(jobs.shift()) : w.disconnect();
    w.on('message', ([id, r]) => { out[id][r.side || 'draw']++; out[id].turns += r.turns; out[id].dry += r.dry; if (r.why) out[id].why[r.why] = (out[id].why[r.why] || 0) + 1; if (!--left) for (const s of pick) { const o = out[s.id]; console.log(s.id.padEnd(9), 'Allied', Math.round((o.allied + o.draw / 2) / n * 100), 'of 100, now', s.won, '| draws', o.draw, '| turns', Math.round(o.turns / n), '| planes out of fuel', Math.round(o.dry / n * 100) + '%', JSON.stringify(o.why)); } next(); }); next();
  }
}
