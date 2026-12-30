// Read a problem report: node tools/read-report.js report.txt [state.json]
// Prints every turn, checks each recorded move against the rules, and can write the duel as saved-game JSON.
const fs = require('fs'), B = require('../engine.js'), R = require('../report.js');
R.unpack(fs.readFileSync(process.argv[2], 'utf8')).then((s) => {
  const nm = ['Player', s.foeName]; let bad = 0;
  console.log(`${B.P[s.opts.you].name} against ${s.foeName} (${s.opts.level}, ${s.style}) in ${B.P[s.opts.foe].name}, ${s.opts.rules} rules, ${s.history.length} turns flown`);
  for (const t of s.history) {
    console.log(`\nTurn ${t.turn}`);
    t.before.forEach((p, i) => {
      const o = t.orders[i], f = B.fly(p.q, p.r, p.h, o.code), a = t.after[i];
      const good = B.legal(p).ok.includes(o.code) && f.q === a.q && f.r === a.r && (f.h === a.h || a.recovered); if (!good) bad++;
      console.log(`  ${nm[i]}: ${o.code} bursts ${o.bursts}, now at ${a.q},${a.r} heading ${a.h}. Engine ${a.engine} wings ${a.wings} fuselage ${a.fuselage} tail ${a.tail} fuel ${a.fuel}${a.jamF ? ', jammed' : ''}${a.fire ? ', on fire' : ''}${a.out ? ', out: ' + a.out : ''}${good ? '' : '  <-- MOVE DOES NOT MATCH THE RULES'}`);
    });
    for (const l of t.log) console.log(`  - ${nm[l.seat]}: ${l.shot ? `fired ${l.shot.gun} ${l.shot.burst}, value ${l.shot.value} + die ${l.shot.die}: ${l.shot.chits.map(c => c.text).join('; ') || 'miss'}` : l.text + (l.chits ? ': ' + l.chits.map(c => c.text).join('; ') : '')}`);
  }
  console.log(`\n${bad ? bad + ' moves do not match the rules.' : 'Every recorded move matches the rules.'}`);
  if (process.argv[3]) fs.writeFileSync(process.argv[3], JSON.stringify(s));
}).catch((e) => { console.error(e.message); process.exit(1); });
