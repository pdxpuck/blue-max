// Read a problem report: node tools/read-report.js report.txt [state.json]
// Prints every turn, flies each one again to check it, and can write the fight as saved-game JSON.
const fs = require('fs'), B = require('../engine.js'), R = require('../report.js'), S = require('../store.js'), J = JSON.stringify, same = (a, b) => require('util').isDeepStrictEqual(JSON.parse(J(a)), JSON.parse(J(b)));
R.unpack(fs.readFileSync(process.argv[2], 'utf8')).then((raw) => {
  const s = S.upgrade(raw); let bad = 0, sure = 0; const nm = (p) => p.pilot.kind === 'human' ? 'Player' : p.pilot.name;
  console.log(`${s.game.rules} rules, ${s.history.length} turns flown, board ${s.game.board.w} by ${s.game.board.h}`);
  for (const p of s.game.planes) console.log(`  ${p.seat}: ${nm(p)}, ${B.P[p.type].name}, ${p.side}${p.pilot.level ? `, ${p.pilot.level}, ${p.pilot.style}` : ''}`);
  for (const t of s.history) {
    console.log(`\nTurn ${t.turn}`); const name = (i) => nm(t.after[i]);
    if (t.rng !== undefined) { // newer reports keep the dice, so the whole turn can be flown again
      sure++; const again = B.resolve({ ...s.game, over: null, turn: t.turn, rng: t.rng, planes: t.before, ...(t.goal ? { goal: t.goal } : {}) }, t.orders).record;
      if (!same(again, t)) { bad++; console.log('  <-- FLYING THIS TURN AGAIN GIVES A DIFFERENT RESULT'); }
    }
    t.before.forEach((p, i) => {
      const o = t.orders[i], a = t.after[i]; if (!o) return; const f = B.fly(p.q, p.r, p.h, o.code);
      const good = B.legal(p).ok.includes(o.code) && f.q === a.q && f.r === a.r && (f.h === a.h || a.recovered); if (!good) bad++;
      console.log(`  ${name(i)}: ${o.code} bursts ${o.bursts}${o.tail === null ? '' : `, tailing ${name(o.tail)}`}, now at ${a.q},${a.r} heading ${a.h}. Engine ${a.engine} wings ${a.wings} fuselage ${a.fuselage} tail ${a.tail} fuel ${a.fuel}${a.jamF ? ', jammed' : ''}${a.fire ? ', on fire' : ''}${a.out ? ', out: ' + a.out : ''}${good ? '' : '  <-- MOVE DOES NOT MATCH THE RULES'}`);
    });
    for (const l of t.log) console.log(`  - ${name(l.seat)}: ${l.shot ? `fired ${l.shot.gun} ${l.shot.burst} at ${name(l.shot.target)}, value ${l.shot.value} + die ${l.shot.die}: ${l.shot.chits.map(c => c.text).join('; ') || (l.shot.late ? 'hit a plane already going down' : 'miss')}` : l.text + (l.by && l.by.length ? `, credit to ${l.by.map(name).join(' and ')}` : '') + (l.chits ? ': ' + l.chits.map(c => c.text).join('; ') : '')}`);
  }
  console.log(`\n${bad ? bad + ' things do not match the rules.' : 'Every recorded move matches the rules.'} ${sure} of ${s.history.length} turns were flown again in full.`);
  if (process.argv[3]) fs.writeFileSync(process.argv[3], J(s));
}).catch((e) => { console.error(e.message); process.exit(1); });
