// Blue Max duel: AI pilots. They only use what a human opponent could see:
// position, heading, last maneuvers, smoke, fire and spins. Never your hidden damage or your chosen move.
const AI = (() => {
  const B = typeof BM !== 'undefined' ? BM : require('./engine.js');
  const PILOTS = {
    rookie: { label: 'Rookie', heat: 3.2, rounds: 0, look: 0 },
    veteran: { label: 'Veteran', heat: 1.1, rounds: 3, look: 0 },
    ace: { label: 'Ace', heat: 0.7, rounds: 5, look: 1 },
  };
  // fear: how much a shot taken counts against a shot given.
  const STYLES = { aggressive: 0.7, balanced: 1, cautious: 1.45 };

  // Expected harm of a shot at a given combat value, averaged over the die.
  const HARM = [0];
  for (let v = 1; v <= 30; v++) {
    let t = 0;
    for (let d = 1; d <= 6; d++) { const [b, r] = B.hits(v + d); t += b * 2.4 + r * 6.2; }
    HARM.push(t / 6);
  }

  // The enemy as seen from outside: undamaged except for what shows.
  function seen(p, open) {
    if (open) return p;
    const d = B.P[p.type];
    return { ...p, engine: d.engine, wings: d.wings, fuselage: d.fuselage, tail: d.tail, fuel: 60, fwd: d.fwd,
      obs: d.obs, jamF: false, jamO: false, noRestricted: false, noFast: false, graze: null, rudder: null, obsOut: 0 };
  }
  function options(g, p) {
    return B.legal(p).ok.map(code => {
      const m = B.move(code), f = B.fly(p.q, p.r, p.h, code);
      return { ...p, q: f.q, r: f.r, h: f.h, prev: p.last, last: code, speed: m.speed, tailLetter: m.tail,
        recovered: false, graze: null, off: f.path.some(([q, r]) => !B.onBoard(g.board, q, r)) };
    });
  }
  function fire(a, b, tail) {
    let t = 0;
    for (const gun of ['fwd', 'obs']) { const s = B.shot(a, b, gun, 'M', tail); if (s && s.value > 0) t += HARM[Math.min(30, s.value)]; }
    return t;
  }
  // Room to fly: how close the plane is to running out of map.
  function room(g, p) {
    if (p.off) return -60;
    let bad = 0;
    for (const [turn, w] of [[0, 1], [-1, 1], [1, 1]]) {
      const [x, y] = B.DIR[B.mod(p.h + turn)];
      for (let k = 1; k <= 3; k++) if (!B.onBoard(g.board, p.q + x * k, p.r + y * k)) { bad += w * (4 - k); break; }
    }
    return bad >= 8 ? -16 : -bad * 0.7;
  }
  // Who has the better position, from a's side. Positive is good for a.
  function position(a, b) {
    const d = B.dist(a, b);
    if (!d) return a.h === b.h ? (b.speed - a.speed) * 0.8 : 0;
    const [x, y] = B.xy(b.q - a.q, b.r - a.r), n = Math.hypot(x, y);
    const nose = B.ahead(a, b) / n, theirs = B.ahead(b, a) / n; // 1 = dead ahead
    const near = d <= 6 ? 1 : 6 / d;
    return near * (2.6 * nose - 2.6 * theirs) - Math.max(0, d - 4) * 0.35;
  }
  // Out of fuel or engine: stop circling and head for the home edge, which counts as an honorable exit.
  function solo(g, p, start) {
    const m = B.move(p.last);
    if (start && (start.fuel < 3 || start.engine <= 0)) {
      const c = p.q + Math.floor(p.r / 2), left = p.side === 'allied' ? c + 1 : g.board.w - c;
      const [x] = B.xy(...B.DIR[p.h]), facing = p.side === 'allied' ? -x : x;
      if (p.off) return left <= 0 ? 12 : -60;
      return -left * 2.5 + facing * 3 + (p.r <= 1 || p.r >= g.board.h - 2 ? -4 : 0);
    }
    return room(g, p) - (m.stall ? 7 : 0) - (p.speed <= 1 ? 0.6 : 0);
  }
  const pair = (me, foe, fear, tMe, tFoe) => fire(me, foe, tMe) - fear * fire(foe, me, tFoe) + position(me, foe);

  function soft(v, heat) {
    const top = Math.max(...v), w = v.map(x => Math.exp((x - top) / heat)), s = w.reduce((a, b) => a + b, 0);
    return w.map(x => x / s);
  }
  const dot = (a, b) => a.reduce((s, x, i) => s + x * b[i], 0);

  // Rough value of a position one turn on: average of "I read them well" and "they read me well".
  function outlook(g, me, foe, fear) {
    const mine = options(g, me), theirs = options(g, foe);
    const col = new Array(theirs.length).fill(0); let best = -1e9;
    for (const a of mine) {
      let s = 0; const own = room(g, a) - (B.move(a.last).stall ? 7 : 0);
      theirs.forEach((b, j) => { const v = pair(a, b, fear, false, false) + own; s += v; col[j] += v; });
      best = Math.max(best, s / theirs.length);
    }
    return (best + Math.min(...col) / mine.length) / 2;
  }

  // hint: 'L', 'S' or 'R' when this AI is tailing and the target has already committed.
  function choose(g, seat, level, style, hint, rand = Math.random) {
    const L = PILOTS[level], fear = STYLES[style], me = g.planes[seat], foe = seen(g.planes[1 - seat], g.rules === 'simplified');
    const mine = options(g, me); let theirs = options(g, foe);
    if (hint) { const t = theirs.filter(x => x.tailLetter === hint); if (t.length) theirs = t; }
    const tMe = B.canTail(g.rules, g.planes[seat], g.planes[1 - seat]), tFoe = B.canTail(g.rules, g.planes[1 - seat], g.planes[seat]);
    const own = mine.map(a => solo(g, a, me)), hers = theirs.map(b => solo(g, b));
    const M = mine.map((a, i) => theirs.map(b => pair(a, b, level === 'rookie' ? 0.35 : fear, tMe, tFoe) + own[i]));

    // Each side guesses at the other in turn, so neither is easy to predict.
    let q = new Array(theirs.length).fill(1 / theirs.length), p = null;
    for (let k = 0; k < L.rounds; k++) {
      p = soft(M.map(row => dot(row, q)), 2.5);
      const q2 = soft(theirs.map((b, j) => hers[j] - M.reduce((s, row, i) => s + (row[j] - own[i]) * p[i], 0)), 2.5);
      q = q.map((x, j) => (x + q2[j]) / 2);
    }
    let score = M.map(row => dot(row, q));
    if (L.look) {
      const top = score.map((s, i) => i).sort((a, b) => score[b] - score[a]).slice(0, 6);
      const likely = q.map((s, j) => j).sort((a, b) => q[b] - q[a]).slice(0, 6), mass = likely.reduce((s, j) => s + q[j], 0);
      score = score.map((s, i) => {
        if (!top.includes(i)) return s - 50;
        if (mine[i].off) return s;
        let f = 0; for (const j of likely) if (!theirs[j].off) f += q[j] / mass * outlook(g, mine[i], theirs[j], fear);
        return s + 0.6 * f;
      });
    }
    const w = soft(score, L.heat); let r = rand(), i = 0;
    while (i < w.length - 1 && (r -= w[i]) > 0) i++;
    const bursts = level === 'rookie' ? (rand() < 0.5 ? 'LLLL' : 'MMMM') : 'LLMM';
    return { code: mine[i].last, bursts };
  }
  // Chance that a shot of this combat value hits (value plus die must reach 5), and its average boxes of damage.
  const chance = (v) => v < 1 ? 0 : Math.min(1, (v + 2) / 6);
  function harm(v) { if (v < 1) return 0; let t = 0; for (let d = 1; d <= 6; d++) { const [b, r] = B.hits(v + d); t += b * 2.1 + r * 5.2; } return t / 6; }
  // For each of a player's legal moves: chance of getting a shot, of hitting, and of being hit,
  // if the enemy is equally likely to fly any move that looks legal from outside.
  function odds(g, seat, bursts, hint) {
    const me = g.planes[seat], real = g.planes[1 - seat]; if (me.out || real.out) return {};
    let theirs = options(g, seen(real, g.rules === 'simplified')).filter(x => !x.off);
    if (hint) { const t = theirs.filter(x => x.tailLetter === hint); if (t.length) theirs = t; }
    const tMe = B.canTail(g.rules, me, real), tFoe = B.canTail(g.rules, real, me), out = {};
    const one = (x, y, b, tail) => {
      let miss = 1, any = 0;
      for (const gun of ['fwd', 'obs']) { const s = B.shot(x, y, gun, b[Math.min(3, B.dist(x, y))], tail); if (s) { any = 1; miss *= 1 - chance(s.value); } }
      return [any, 1 - miss];
    };
    for (const m of options(g, me)) {
      let shot = 0, hit = 0, risk = 0;
      if (!m.off) for (const t of theirs) { const [s, k] = one(m, t, bursts, tMe); shot += s; hit += k; risk += one(t, m, 'MMMM', tFoe)[1]; }
      const n = theirs.length || 1; out[m.last] = { shot: shot / n, hit: hit / n, risk: risk / n };
    }
    return out;
  }
  return { PILOTS, STYLES, choose, odds, chance, harm };
})();
if (typeof module !== 'undefined') module.exports = AI;
