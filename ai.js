// Iron & Laurel: AI pilots. They only use what a human opponent could see:
// position, heading, last maneuvers, smoke, fire and spins. Never hidden damage or the player's chosen move.
// AI pilots on one side do know each other's plans for the turn, so they can stay out of each other's line of fire.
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
        recovered: false, graze: null, off: f.path.some(([q, r]) => !B.onBoard(g.board, q, r)), path: f.path };
    });
  }
  function fire(a, b, tail) {
    if (B.dist(a, b) > 3) return 0;
    let t = 0;
    for (const gun of ['fwd', 'obs']) { const s = B.shot(a, b, gun, 'M', tail); if (s && s.value > 0) t += HARM[Math.min(30, s.value)]; }
    return t;
  }
  const STICK = 0.7; // what a hex away from your nearest friend costs, beyond the first three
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
  // A plane with somewhere to be: how good this spot is for its scenario goal. Nothing for a plane that only has to stay alive.
  function pull(g, p) {
    if (g.goal.kind === 'hold') return 0;
    const near = (s, l) => Math.min(...l.map(([q, r]) => B.dist({ q: s[0], r: s[1] }, { q, r })));
    const left = (g.goal.spots || []).filter((s, k) => !g.goal.got.includes(k)), todo = left.filter(s => near(s, p.path || [[p.q, p.r]]) > 1);
    const [dx, dy] = B.xy(...B.DIR[p.h]), edge = p.side === 'allied' ? 'west' : 'east';
    if (todo.length) {
      if (p.off) return -60;
      const to = todo.map(s => [B.dist(p, { q: s[0], r: s[1] }), s]).sort((a, b) => a[0] - b[0])[0], [x, y] = B.xy(to[1][0] - p.q, to[1][1] - p.r), n = Math.hypot(x, y) || 1;
      return (left.length - todo.length) * 25 - to[0] * 1.6 + (dx * x + dy * y) / n * 2.5 + Math.max(-6, room(g, p) / 2);
    }
    if (p.off) { const out = p.path.find(([q, r]) => !B.onBoard(g.board, q, r)); return B.edge(g.board, ...out) === edge ? 60 : -60; }
    const c = p.q + Math.floor(p.r / 2), far = p.side === 'allied' ? c + 1 : g.board.w - c;
    return (left.length - todo.length) * 25 - far * 1.8 + (p.side === 'allied' ? -dx : dx) * 3 - (p.r <= 1 || p.r >= g.board.h - 2 ? 4 : 0);
  }
  // Out of fuel, engine or guns: stop circling and head for the home edge, which counts as an honorable exit.
  function solo(g, p, start) {
    const m = B.move(p.last), errand = g.goal && g.goal.seat === p.seat && pull(g, p); if (errand) return errand - (m.stall ? 7 : 0);
    if (start && (start.fuel < 3 || start.engine <= 0 || (start.fwd < 1 && start.obs < 1))) {
      const c = p.q + Math.floor(p.r / 2), left = p.side === 'allied' ? c + 1 : g.board.w - c;
      const [x] = B.xy(...B.DIR[p.h]), facing = p.side === 'allied' ? -x : x;
      if (p.off) return left <= 0 ? 12 : -60;
      return -left * 2.5 + facing * 3 + (p.r <= 1 || p.r >= g.board.h - 2 ? -4 : 0);
    }
    const clears = start && start.jamF && m.tail === 'S' && !m.restricted ? 2 : 0; // a plain straight move gives a roll to clear the guns
    return room(g, p) - (m.stall ? 7 : 0) - (p.speed <= 1 ? 0.6 : 0) + clears;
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

  const foesOf = (g, p) => g.planes.filter(x => x.side !== p.side && !x.out);
  const friendsOf = (g, p) => g.planes.filter(x => x.side === p.side && x !== p && !x.out);

  // Teamwork: each AI pilot on a side picks an enemy to go after. Near, exposed or damaged-looking targets are best,
  // a friend with an enemy on their tail is worth helping, and nobody piles on when others need attention.
  // Returns a list by seat: the seat to go after, or null.
  function targets(g, side) {
    const team = g.planes.filter(p => p.side === side && !p.out), foes = g.planes.filter(p => p.side !== side && !p.out), out = g.planes.map(() => null), taken = {};
    const want = (p, e) => {
      const d = B.dist(p, e); let s = -d * 1.1 + position(p, e) * 0.8 + (e.smoke ? 1 : 0) + (e.spin ? 1.5 : 0) + (e.fire ? -1 : 0);
      for (const f of team) if (f !== p) { const k = B.dist(e, f); if (k <= 4 && B.ahead(e, f) > 0 && B.ahead(f, e) < 0) s += 3.5; }
      if (p.firedAt.includes(e.seat)) s += 1.5;
      if (g.goal && g.goal.seat === e.seat) s += 4; // the plane the scenario turns on
      return s - (taken[e.seat] || 0) * 2.5 * Math.min(1, foes.length - 1);
    };
    for (const p of team.filter(p => p.pilot.kind === 'human')) { const e = foes.slice().sort((a, b) => B.dist(p, a) - B.dist(p, b))[0]; if (e) { out[p.seat] = e.seat; taken[e.seat] = 0.5; } }
    const left = team.filter(p => p.pilot.kind !== 'human');
    while (left.length && foes.length) {
      let best = null;
      for (const p of left) for (const e of foes) { const s = want(p, e); if (!best || s > best.s) best = { s, p, e }; }
      out[best.p.seat] = best.e.seat; taken[best.e.seat] = (taken[best.e.seat] || 0) + 1; left.splice(left.indexOf(best.p), 1);
    }
    return out;
  }

  // Who each AI pilot tails this turn, by seat. Prefers the plane it is going after, and never closes a circle.
  function tails(g) {
    const out = g.planes.map(() => null); if (g.rules === 'simplified') return out;
    const goal = { allied: targets(g, 'allied'), central: targets(g, 'central') };
    for (const p of g.planes) {
      if (p.out || p.pilot.kind === 'human') continue;
      const can = foesOf(g, p).filter(e => B.canTail(g.rules, p, e) && !B.closesCircle(out, p.seat, e.seat));
      can.sort((a, b) => (b.seat === goal[p.side][p.seat]) - (a.seat === goal[p.side][p.seat]) || B.dist(p, a) - B.dist(p, b));
      if (can.length) out[p.seat] = can[0].seat;
    }
    return out;
  }

  // Who sees what of their friends this turn. see[i]: the friends plane i is behind, whose direction it learns. lead[i]: the leader whose
  // whole move it learns, when they fly in formation. A player always leads, then the better pilot. Nothing here may close a circle,
  // and an enemy's tail comes first. tails is as from tails(); a player counts as tailing every enemy they still could.
  const RANK = { rookie: 0, veteran: 1, ace: 2 };
  function links(g, tail) {
    const to = g.planes.map((p, i) => tail[i] === null || tail[i] === undefined ? [] : [tail[i]]), see = to.map(() => []), lead = to.map(() => null), human = (p) => p.pilot.kind === 'human';
    const reaches = (a, b, seen = []) => a === b || to[a].some(x => !seen.includes(x) && (seen.push(x), reaches(x, b, seen))), add = (a, b) => { if (reaches(b, a)) return false; to[a].push(b); return true; };
    const live = g.planes.filter(p => !p.out), all = (f) => { for (const p of [...live.filter(human), ...live.filter(x => !human(x))]) for (const o of live) if (o !== p) f(p, o); };
    all((p, o) => { if (human(p) && !to[p.seat].includes(o.seat) && B.canTail(g.rules, p, o)) add(p.seat, o.seat); });
    const over = (a, b) => (human(a) - human(b)) || (RANK[a.pilot.level] || 0) - (RANK[b.pilot.level] || 0) || b.seat - a.seat;
    all((p, o) => { if (!human(p) && B.inFormation(g.rules, p, o) && over(o, p) > 0 && (lead[p.seat] === null || over(o, g.planes[lead[p.seat]]) > 0) && !reaches(o.seat, p.seat)) lead[p.seat] = o.seat; });
    lead.forEach((l, i) => { if (l !== null && !add(i, l)) lead[i] = null; });
    all((p, o) => { if (lead[p.seat] !== o.seat && B.canRead(g.rules, p, o) && add(p.seat, o.seat)) see[p.seat].push(o.seat); });
    return { see, lead };
  }

  // Choose a move for the plane in one seat. info:
  //   tail: the seat it is tailing, or null. hint: 'L', 'S' or 'R', the direction that target has committed to.
  //   goal: the seat it is going after. see: { seat: 'L', 'S' or 'R' } for the friends it is behind. lead: { seat, code } in formation.
  // It knows nothing else about what its friends are about to do, just like a player.
  function choose(g, seat, info = {}, rand = Math.random) {
    const me = g.planes[seat], level = me.pilot.level || 'veteran', L = PILOTS[level], fear = STYLES[me.pilot.style || 'balanced'], open = B.open(g);
    const real = foesOf(g, me), friends = friendsOf(g, me), alone = !friends.length && real.length === 1;
    const goal = real.find(e => e.seat === info.goal) || real.slice().sort((a, b) => B.dist(me, a) - B.dist(me, b))[0];
    const mine = options(g, me), own = mine.map(a => solo(g, a, me));
    // Only planes that could matter this turn are worth reading: the goal and the nearest others within reach.
    const others = real.filter(e => e !== goal && B.dist(me, e) <= 9).sort((a, b) => B.dist(me, a) - B.dist(me, b)).slice(0, 3);
    // Where friends may be: anywhere likely for the direction it can see, or straight on when it can't see one.
    const mates = friends.map(f => {
      if (info.lead && info.lead.seat === f.seat) return [B.fly(f.q, f.r, f.h, info.lead.code)];
      const way = info.see && info.see[f.seat] || 'S', slow = (f.speed || 2) < 2;
      return (way === 'S' ? slow ? ['2S1', '3S2'] : ['3S2', '2S1', '4S3'] : slow ? [`8${way}1`, `9${way}2`] : [`9${way}2`, `14${way}2`, `16${way}2`]).map(c => B.fly(f.q, f.r, f.h, c));
    });
    const share1 = (l, f) => l.reduce((n, x) => n + f(x), 0) / l.length; // the average over the places one friend may be
    const clear = (a, b) => { const d = B.dist(a, b); return d < 2 || d > 3 ? 1 : mates.reduce((c, l) => c * (1 - share1(l, x => B.blocker([{ ...x, seat: -1 }], a, b) ? 1 : 0)), 1); };

    const reads = [goal, ...others].filter(Boolean).map(e => {
      const foe = seen(e, open), main = e === goal; let theirs = options(g, foe);
      if (info.tail === e.seat && info.hint) { const t = theirs.filter(x => x.tailLetter === info.hint); if (t.length) theirs = t; }
      const tMe = info.tail === e.seat, tFoe = B.canTail(g.rules, e, me), hers = theirs.map(b => solo(g, b));
      // An enemy with several targets in reach is less likely to pick this one.
      const share = alone ? 1 : 1 / Math.max(1, Math.min(2, [me, ...friends].filter(f => B.dist(f, e) <= B.dist(me, e) + 1).length));
      const fears = level === 'rookie' ? 0.35 : fear;
      const give = mine.map(a => theirs.map(b => { const f = fire(a, b, tMe); return f && f * clear(a, b); }));
      const take = mine.map(a => theirs.map(b => fears * share * fire(b, a, tFoe)));
      const M = mine.map((a, i) => theirs.map((b, j) => (main ? give[i][j] + position(a, b) : 0.9 * give[i][j] + 0.6 * position(a, b)) - take[i][j] + own[i]));
      // Each side guesses at the other in turn, so neither is easy to predict.
      let q = new Array(theirs.length).fill(1 / theirs.length);
      for (let k = 0; k < (main ? L.rounds : Math.min(1, L.rounds)); k++) {
        const p = soft(M.map(row => dot(row, q)), 2.5);
        const q2 = soft(theirs.map((b, j) => hers[j] - share * M.reduce((s, row, i) => s + (row[j] - own[i]) * p[i], 0)), 2.5);
        q = q.map((x, j) => (x + q2[j]) / 2);
      }
      return { theirs, M, q };
    });
    let score = mine.map((a, i) => reads.reduce((s, r) => s + dot(r.M[i], r.q) - own[i], own[i]));
    // Out of reach of every enemy there is nobody to fool, so fly to the fight instead of wandering: a stronger pull toward
    // the target and far less chance in the choice. It fades out between 10 and 7 hexes. Errands and planes going home keep their own plan.
    const errand = g.goal && g.goal.seat === seat && pull(g, me), home = me.fuel < 3 || me.engine <= 0 || (me.fwd < 1 && me.obs < 1);
    const calm = goal && !errand && !home ? Math.max(0, Math.min(1, (Math.min(...real.map(e => B.dist(me, e))) - 7) / 3)) : 0;
    // Stick together: a move costs more the farther it leaves you from your nearest friend. On the way to a fight they close right up,
    // and in formation they mostly follow the leader. In a fight there is some room to turn, and sharing a hex is a poor idea.
    if (mates.length && !errand && !home) score = score.map((s, i) => {
      const a = mine[i], d = Math.min(...mates.map(l => share1(l, x => B.dist(a, x)))), same = info.lead && info.lead.code === a.last;
      return s - STICK * fear * Math.min(6, Math.max(0, d - 3 + 1.5 * calm)) - (1 - calm) * mates.reduce((t, l) => t + share1(l, x => x.q === a.q && x.r === a.r ? 0.7 : 0), 0) * (same ? 0 : 1) + (same ? 3.5 : 0);
    });
    if (L.look && goal && B.dist(me, goal) <= 8) {
      const { theirs, q } = reads[0], foe = seen(goal, open), wide = g.planes.length > 4 ? 4 : 6;
      const top = score.map((s, i) => i).sort((a, b) => score[b] - score[a]).slice(0, wide);
      const likely = q.map((s, j) => j).sort((a, b) => q[b] - q[a]).slice(0, wide), mass = likely.reduce((s, j) => s + q[j], 0);
      score = score.map((s, i) => {
        if (!top.includes(i)) return s - 50;
        if (mine[i].off) return s;
        let f = 0; for (const j of likely) if (!theirs[j].off) f += q[j] / mass * outlook(g, mine[i], theirs[j], fear);
        return s + 0.6 * f;
      });
    }
    if (calm) score = score.map((s, i) => s - calm * 0.8 * Math.max(0, B.dist(mine[i], goal) - 6));
    const w = soft(score, L.heat * (1 - 0.7 * calm)); let r = rand(), i = 0;
    while (i < w.length - 1 && (r -= w[i]) > 0) i++;
    const bursts = level === 'rookie' ? (rand() < 0.5 ? 'LLLL' : 'MMMM') : 'LLMM';
    return { code: mine[i].last, bursts, tail: info.tail === undefined ? null : info.tail };
  }

  // Orders for every AI plane that can commit now, by seat. A pilot who is tailing waits for the target's order and then
  // learns only its direction. Call it again with the player's order filled in to finish the pilots who were waiting.
  function plan(g, tail, orders = g.planes.map(() => null), rand = Math.random) {
    const out = orders.slice(), goal = { allied: targets(g, 'allied'), central: targets(g, 'central') }, { see, lead } = links(g, tail), way = (i) => B.move(out[i].code).tail;
    for (let again = true; again;) {
      again = false;
      for (const p of g.planes) {
        const i = p.seat; if (p.out || out[i] || p.pilot.kind === 'human') continue;
        const t = tail[i] === undefined ? null : tail[i], l = lead[i]; if ([t, l, ...see[i]].some(x => x !== null && !out[x])) continue;
        out[i] = choose(g, i, { tail: t, hint: t === null ? null : way(t), goal: t === null ? goal[p.side][i] : t, see: Object.fromEntries(see[i].map(x => [x, way(x)])), lead: l === null ? null : { seat: l, code: out[l].code } }, rand);
        again = true;
      }
    }
    return out;
  }

  // Chance that a shot of this combat value hits (value plus die must reach 5), and its average boxes of damage.
  const chance = (v) => v < 1 ? 0 : Math.min(1, (v + 2) / 6);
  function harm(v) { if (v < 1) return 0; let t = 0; for (let d = 1; d <= 6; d++) { const [b, r] = B.hits(v + d); t += b * 2.1 + r * 5.2; } return t / 6; }
  // For each of a player's legal moves: chance of getting a shot, of hitting, and of being hit,
  // if every enemy is equally likely to fly any move that looks legal from outside. tail and hint are as in choose.
  // With several enemies it treats them as independent and ignores planes that might block a shot.
  function odds(g, seat, bursts, tail = null, hint = null) {
    const me = g.planes[seat], out = {}; if (me.out) return out;
    const foes = foesOf(g, me).filter(e => B.dist(me, e) <= 11).map(e => {
      let theirs = options(g, seen(e, B.open(g))).filter(x => !x.off);
      if (tail === e.seat && hint) { const t = theirs.filter(x => x.tailLetter === hint); if (t.length) theirs = t; }
      return { theirs, tMe: tail === e.seat, tFoe: B.canTail(g.rules, e, me) };
    });
    const one = (x, y, b, t) => {
      if (B.dist(x, y) > 3) return [0, 0]; let miss = 1, any = 0;
      for (const gun of ['fwd', 'obs']) { const s = B.shot(x, y, gun, b[Math.min(3, B.dist(x, y))], t); if (s) { any = 1; miss *= 1 - chance(s.value); } }
      return [any, 1 - miss];
    };
    for (const m of options(g, me)) {
      const no = [1, 1, 1];
      if (!m.off) for (const { theirs, tMe, tFoe } of foes) {
        let shot = 0, hit = 0, risk = 0; const n = theirs.length || 1;
        for (const t of theirs) { const [s, k] = one(m, t, bursts, tMe); shot += s; hit += k; risk += one(t, m, 'MMMM', tFoe)[1]; }
        no[0] *= 1 - shot / n; no[1] *= 1 - hit / n; no[2] *= 1 - risk / n;
      }
      out[m.last] = { shot: 1 - no[0], hit: 1 - no[1], risk: 1 - no[2] };
    }
    return out;
  }
  return { PILOTS, STYLES, targets, tails, links, plan, choose, odds, chance, harm };
})();
if (typeof module !== 'undefined') module.exports = AI;
