// Blue Max duel: rules engine. No drawing here, so it can be tested on its own.
// Headings run clockwise: 0 east, 1 south-east, 2 south-west, 3 west, 4 north-west, 5 north-east.
const BM = (() => {
  const P = typeof PLANES !== 'undefined' ? PLANES : require('./planes.js');
  const DIR = [[1, 0], [0, 1], [-1, 1], [-1, 0], [0, -1], [1, -1]];
  const mod = (n) => ((n % 6) + 6) % 6;

  // Shape of each maneuver number, for the straight or right-hand version.
  // path: each hex flown, as turns relative to the starting heading. turn: final heading change.
  const SHAPE = {
    '1S': ['', 0], '1R': ['', 1], '2S': ['S', 0], '3S': ['SS', 0], '4S': ['SSS', 0], '5S': ['SSSS', 0],
    '6S': ['S', -1], '7S': ['S', 1], '8R': ['R', 1], '9R': ['R', 2], '10R': ['R', 0], '11R': ['R', 3],
    '12S': ['SS', -1], '13S': ['SS', 1], '14R': ['SR', 1], '15R': ['SR', 2], '16R': ['RS', 1], '17R': ['RS', 0],
    '18S': ['SSS', -1], '19S': ['SSS', 1], '20R': ['SSR', 1], '21R': ['SRS', 1], '22R': ['SRS', 2],
    '23R': ['SRR', 2], '24R': ['SRR', 3], '25S': ['SSSS', -1], '26S': ['SSSS', 1],
    '27S': ['', 3], '28R': ['', 2], '29S': ['S', 3], '30R': ['S', 2], '31R': ['R', -1],
    '32S': ['SS', -2], '33S': ['SS', 2], '34S': ['SL', 0], '35S': ['SR', 0], '36R': ['RL', -1],
    '0S': ['', 0],
  };
  const cache = {};
  function move(code) {
    if (cache[code]) return cache[code];
    const [, n, t, s] = /^(\d+)([LSR])(\d)$/.exec(code);
    const left = t === 'L';
    const [path, turn] = SHAPE[n + (left ? 'R' : t)];
    const num = +n;
    let dir = 0;
    const steps = [];
    for (const c of path) {
      if (c !== 'S') dir += (c === 'R') === left ? -1 : 1;
      steps.push(dir);
    }
    return cache[code] = {
      code, num, tail: t, speed: +s, steps, turn: left ? -turn : turn,
      stall: num === 1, straight: num >= 2 && num <= 5, restricted: num >= 27,
      once: [1, 28, 31, 36].includes(num), sideslip: num === 10 || num === 16 || num === 17,
    };
  }
  function fly(q, r, h, code) {
    const m = move(code), path = [[q, r]];
    for (const d of m.steps) { const [a, b] = DIR[mod(h + d)]; q += a; r += b; path.push([q, r]); }
    return { q, r, h: mod(h + m.turn), path };
  }

  const xy = (q, r) => [q + r / 2, r * Math.sqrt(3) / 2];
  const dist = (a, b) => { const q = a.q - b.q, r = a.r - b.r; return (Math.abs(q) + Math.abs(r) + Math.abs(q + r)) / 2; };
  const onBoard = (b, q, r) => { const c = q + Math.floor(r / 2); return r >= 0 && r < b.h && c >= 0 && c < b.w; };
  function edge(b, q, r) {
    const c = q + Math.floor(r / 2);
    if (r < 0) return 'north'; if (r >= b.h) return 'south';
    return c < 0 ? 'west' : 'east';
  }
  // How far ahead (+) or behind (-) of a's nose b sits.
  function ahead(a, b) {
    const [dx, dy] = xy(b.q - a.q, b.r - a.r), [hx, hy] = xy(...DIR[a.h]);
    return dx * hx + dy * hy;
  }
  const onRay = (a, b, back) => {
    const d = dist(a, b); if (!d) return false;
    const [x, y] = DIR[mod(a.h + (back ? 3 : 0))];
    return b.q - a.q === x * d && b.r - a.r === y * d;
  };

  // ---------- Combat tables. Each list is indexed by range: 0, 1, 2, 3 ----------
  const CV = {
    base: [9, 7, 4, 3], S: [-2, -2, -1, -1], M: [0, 0, 0, 0], L: [2, 1, 1, 1],
    A: [3, 2, 1, 1], B: [2, 1, 0, 0], C: [1, 0, 0, -1],
    stalled: [0, 3, 2, 2], fast: [0, -1, -2, -3], single: [-2, -2, -2, -3],
    deflection: [0, -1, -2, -3], again: [2, 1, 1, 0], tailing: [2, 2, 1, 1],
  };
  // Combat value plus die, read as [blue, red] chits.
  function hits(total) {
    if (total < 5) return [0, 0]; if (total < 9) return [1, 0];
    return [[2, 0], [0, 1], [0, 1], [1, 1], [0, 2], [0, 3], [1, 3]][total - 9] || [0, Math.min(9, total - 12)];
  }

  const NORMAL = 'W1-W5 W2-W6 W3-W7 W4-W8 F1-F5 F2-F6 F3-F7 F4-F8 E1-E3 E2-E4 E1-E3 E2-E4 T1-T3 T2-T4 T1-T3 T2-T4'.split(' ');
  const SPECIAL = 'SLOW-EXPLODE STRAIGHT-PILOT SMOKE-FIRE ENGINE-FUEL3 SMOKE-FUEL6 STRUTS-RIGHT2 FABRIC3-RIGHT3 GUN-LEFT2 FABRIC4-LEFT3 OBSWOUND-OBSKILL4 OBSKILL3-OBSKILL4'.split(' ');
  const deckFor = (rules) => {
    if (rules === 'simplified' || rules === 'standard') return NORMAL;
    if (rules === 'advanced') return NORMAL.concat(SPECIAL);
    return NORMAL.concat(SPECIAL.slice(0, 10).map(c => c.replace(/-(EXPLODE|PILOT|OBSKILL4)$/, '-NONE')));
  };
  const SECTION = { W: 'wings', F: 'fuselage', E: 'engine', T: 'tail' };
  const CHIT = {
    SLOW: ['Pilot grazed, must slow down', 'fuselage', 1], STRAIGHT: ['Pilot grazed, must fly straight', 'fuselage', 1],
    EXPLODE: ['Fuel tank explodes'], PILOT: ['Pilot killed'], SMOKE: ['Smoke'], FIRE: ['Fire'],
    ENGINE: ['Engine damaged, no speed 3 or 4', 'engine', 2], FUEL3: ['Fuel tank hit, 3 fuel lost', 'fuselage', 2],
    FUEL6: ['Fuel tank hit, 6 fuel lost', 'fuselage', 3], STRUTS: ['Struts damaged, no restricted maneuvers', 'wings', 1],
    FABRIC3: ['Fabric torn, no speed 3 or 4', 'wings', 3], FABRIC4: ['Fabric torn, no restricted maneuvers', 'wings', 4],
    GUN: ['Gun destroyed', 'fuselage', 3], RIGHT2: ['Rudder jammed right for 2 turns', 'tail', 1],
    RIGHT3: ['Rudder jammed right for 3 turns', 'tail', 1], LEFT2: ['Rudder jammed left for 2 turns', 'tail', 1],
    LEFT3: ['Rudder jammed left for 3 turns', 'tail', 1], OBSWOUND: ['Observer wounded, no fire for 3 turns', 'fuselage', 3],
    OBSKILL3: ['Observer killed', 'fuselage', 3], OBSKILL4: ['Observer killed', 'fuselage', 4], NONE: ['No effect'],
  };

  function newPlane(type, seat, pos, fuelX) {
    const d = P[type];
    return {
      type, seat, side: d.side, q: pos.q, r: pos.r, h: pos.h,
      engine: d.engine, wings: d.wings, fuselage: d.fuselage, tail: d.tail,
      fuel: d.fuel * fuelX, maxFuel: d.fuel * fuelX, fwd: d.fwd, obs: d.obs, jamF: false, jamO: false,
      last: null, prev: null, speed: null, firedLast: false, score: 0,
      smoke: false, fire: false, noRestricted: false, noFast: false, graze: null, wounded: false,
      rudder: null, obsOut: 0, spin: false, recovered: false, out: null,
    };
  }
  function newGame(o, rand = Math.random) {
    const board = { w: 17, h: 11 };
    const row = 3 + Math.floor(rand() * 5), row2 = 3 + Math.floor(rand() * 5);
    const at = (col, r, h) => ({ q: col - Math.floor(r / 2), r, h });
    const place = (side, r) => side === 'allied' ? at(2, r, 0) : at(board.w - 3, r, 3);
    let a = P[o.you].side, b = P[o.foe].side;
    if (a === b) b = a === 'allied' ? 'central' : 'allied';
    const you = newPlane(o.you, 0, place(a, row), o.fuel || 1);
    const foe = newPlane(o.foe, 1, place(b, row2), o.fuel || 1);
    you.side = a; foe.side = b;
    return { board, rules: o.rules || 'advanced', turn: 1, planes: [you, foe], over: null };
  }

  const gliding = (p) => p.engine <= 0 || p.fuel <= 0;
  const chart = (p) => P[p.type].moves.split(' ');

  // Returns { ok: [codes], why: { code: reason } }. If nothing is left, the plane is forced to stall.
  function legal(p) {
    const why = {}, all = chart(p);
    if (p.spin) { for (const c of all) why[c] = 'The plane is spinning.'; return { ok: ['0S2'], why, forced: 'spin' }; }
    const glide = gliding(p);
    const list = glide ? [...new Set([...all, '2S1', '8L1', '8R1'])] : all;
    const check = (c) => {
      const m = move(c);
      if (glide && !['2S1', '8L1', '8R1'].includes(c)) return `Gliding: only straight ahead or a gentle turn at speed 1.`;
      if (!glide) {
        if (m.speed > p.fuel) return `Needs ${m.speed} fuel, and you have ${p.fuel}.`;
        if (p.speed !== null && Math.abs(m.speed - p.speed) > 1) return `After speed ${p.speed} you may fly speed ${Math.max(0, p.speed - 1)} to ${p.speed + 1}.`;
        if (p.speed === null && !p.recovered && m.stall) return 'A stall must follow a speed 1 maneuver.';
        if (m.once && p.last && move(p.last).once) return `Can't follow ${p.last}. Neither can be flown twice in a row.`;
        if (m.restricted) {
          if (p.fire) return 'On fire: no restricted maneuvers.';
          if (p.noRestricted) return 'Wing damage: no restricted maneuvers.';
          if (!p.last || !(move(p.last).straight || p.last === c)) return 'Restricted: needs plain straight flight (2, 3, 4 or 5) last turn.';
        }
        if (p.noFast && m.speed >= 3) return 'Damage: no speed 3 or 4.';
      }
      if (p.rudder && m.tail !== p.rudder.dir) return `Rudder jammed: only ${p.rudder.dir === 'L' ? 'left' : 'right'} turns.`;
      if (p.graze === 'straight' && m.tail !== 'S') return 'Pilot grazed: straight maneuvers only this turn.';
      return null;
    };
    let ok = [];
    for (const c of list) { const w = check(c); if (w) why[c] = w; else ok.push(c); }
    const keep = (test, reason) => { ok = ok.filter(c => test(move(c)) || (why[c] = reason, false)); };
    if (p.recovered && ok.length) { const top = Math.max(...ok.map(c => move(c).speed)); keep(m => m.speed === top, 'Coming out of a spin: full throttle.'); }
    if (p.graze === 'slower' && ok.length && !glide) {
      const min = Math.min(...ok.map(c => move(c).speed)), cap = p.speed === null ? min : Math.max(min, p.speed - 1);
      keep(m => m.speed <= cap, 'Pilot grazed: you must slow down this turn.');
    }
    if (!ok.length) {
      const st = all.filter(c => move(c).stall);
      for (const c of st) delete why[c];
      return { ok: st, why, forced: 'stall' };
    }
    return { ok, why, forced: null };
  }

  function canTail(rules, a, b) {
    if (rules === 'simplified' || a.out || b.out || a.spin || b.spin || a.smoke || a.fire) return false;
    const d = dist(a, b);
    if (d === 0) return a.h === b.h && (b.speed || 0) > (a.speed || 0);
    return d <= 3 && ahead(a, b) > 1e-6 && ahead(b, a) < -1e-6;
  }

  // Can this gun bear? Planes are at their new positions and `speed` is this turn's speed.
  function bears(a, b, gun) {
    const d = dist(a, b);
    if (gun === 'obs') { if (d < 1 || d > 3 || ahead(a, b) > -1e-6 || (d === 1 && onRay(a, b, true))) return null; }
    else if (d === 0) { if (a.h !== b.h || b.spin || a.speed >= b.speed) return null; }
    else if (d > 3 || !onRay(a, b)) return null;
    return { d, deflection: !!b.spin || (d > 0 && mod(a.h - b.h) % 3 !== 0) };
  }
  function shot(a, b, gun, burst, tailing) {
    if (a.fire || a.spin) return null;
    const guns = gun === 'obs' ? (a.obsOut ? 0 : a.obs) : a.fwd;
    if (guns < 1 || (gun === 'obs' ? a.jamO : a.jamF)) return null;
    const g = bears(a, b, gun); if (!g) return null;
    const d = g.d, stab = P[a.type].stab, parts = [['Range ' + d, CV.base[d]]];
    const add = (label, list) => { if (list[d]) parts.push([label, list[d]]); };
    if (burst !== 'M') add(burst === 'L' ? 'Long burst' : 'Short burst', CV[burst]);
    add('Stability ' + stab, CV[stab]);
    if (b.last && move(b.last).stall) add('Target stalled', CV.stalled);
    if (a.speed >= 3) add('Flying fast', CV.fast);
    if (guns === 1) add('Single gun', CV.single);
    if (g.deflection) add('Deflection', CV.deflection);
    if (a.firedLast) add('Fired last turn', CV.again);
    if (tailing) add('Tailing', CV.tailing);
    return { gun, d, burst, parts, value: parts.reduce((s, x) => s + x[1], 0), deflection: g.deflection };
  }

  // Plain words for why a plane had no shot this turn. b and a are at their new positions; was is a before the move.
  function noShot(a, b, was) {
    const two = P[a.type].obs > 0, d = dist(a, b);
    if (b.out && ['wrong', 'home', 'fled'].includes(b.out)) return 'the target left the map';
    if (a.out && ['wrong', 'home', 'fled'].includes(a.out)) return 'you left the map';
    if (was.fire) return 'your plane was on fire';
    if (was.spin) return 'your plane was spinning';
    if (d > 3) return `the target was ${d} hexes away and guns reach 3`;
    if (d === 0) return a.h !== b.h ? 'both planes were in one hex but facing different ways' : 'both planes were in one hex, and only the slower one can fire there';
    if (onRay(a, b) && was.jamF) return 'the guns were jammed';
    if (onRay(a, b) && was.fwd < 1) return 'the guns were destroyed';
    return two ? 'the target was outside both gun arcs' : `the target was ${d} hex${d > 1 ? 'es' : ''} away but not straight ahead`;
  }

  const clone = (o) => JSON.parse(JSON.stringify(o));

  // Resolve one whole turn. orders: [{ code, bursts: 'MMML' by range 0-3 }, ...]
  function resolve(game, orders, rand = Math.random) {
    const g = clone(game), die = () => 1 + Math.floor(rand() * 6), log = [];
    const say = (seat, text, extra) => log.push({ seat, text, ...extra });
    const before = clone(g.planes);
    const tails = [canTail(g.rules, before[0], before[1]), canTail(g.rules, before[1], before[0])];
    const deck = deckFor(g.rules), paths = [];

    // 1. Everyone moves together.
    g.planes.forEach((p, i) => {
      const code = orders[i].code;
      if (!legal(p).ok.includes(code)) throw new Error(`${p.type}: ${code} is not legal`);
      const m = move(code), glide = gliding(p), f = fly(p.q, p.r, p.h, code);
      paths.push(f.path);
      p.q = f.q; p.r = f.r; p.h = f.h;
      p.fuel = Math.max(0, p.fuel - (glide ? 0 : m.speed));
      p.prev = p.last; p.last = code; p.speed = m.speed;
      p.graze = null; p.recovered = false;
      if (p.rudder && --p.rudder.turns <= 0) p.rudder = null;
      const gone = f.path.find(([q, r]) => !onBoard(g.board, q, r));
      if (gone) {
        const e = edge(g.board, gone[0], gone[1]), home = p.side === 'allied' ? 'west' : 'east';
        const cause = before[i].fuel < 3 || p.engine <= 0 || (p.fwd < 1 && p.obs < 1) || p.wounded;
        p.out = e !== home ? 'wrong' : cause ? 'home' : 'fled';
      }
    });

    // 2. Every gun that bears fires. Results land together.
    const shots = [];
    g.planes.forEach((a, i) => {
      const b = g.planes[1 - i];
      if (a.out || b.out) return;
      let fired = false;
      for (const gun of ['fwd', 'obs']) {
        const d = dist(a, b), s = shot(a, b, gun, orders[i].bursts[Math.min(d, 3)], tails[i]);
        if (!s) continue;
        fired = true; s.seat = i;
        s.die = s.value > 0 ? die() : 0;
        [s.blue, s.red] = s.value > 0 ? hits(s.value + s.die) : [0, 0];
        s.jamDie = s.burst === 'L' ? die() : 0; s.jam = s.jamDie >= 5;
        shots.push(s);
      }
      a.firedNow = fired;
    });
    const jammedBefore = g.planes.map(p => [p.jamF, p.jamO]);
    const obsOutBefore = g.planes.map(p => p.obsOut);

    function box(p, section, n) { p[section] = Math.max(0, p[section] - n); }
    function kill(p, how) { if (!p.out) p.out = how; }
    function apply(p, face, from) {
      const m = /^([WFET])(\d)$/.exec(face);
      if (m) {
        let k = m[1];
        if (from === 'front' && k === 'T') k = 'E'; else if (from === 'rear' && k === 'E') k = 'T';
        box(p, SECTION[k], +m[2]);
        return `${m[2]} ${SECTION[k]}`;
      }
      const [text, section, n] = CHIT[face];
      if (section) box(p, section, n);
      if (face === 'SLOW') { p.graze = 'slower'; p.wounded = true; }
      if (face === 'STRAIGHT') { p.graze = 'straight'; p.wounded = true; }
      if (face === 'EXPLODE') kill(p, 'exploded');
      if (face === 'PILOT') kill(p, 'pilot');
      if (face === 'SMOKE' && !p.fire) p.smoke = true;
      if (face === 'FIRE') { p.fire = true; p.smoke = false; }
      if (face === 'ENGINE' || face === 'FABRIC3') p.noFast = true;
      if (face === 'STRUTS' || face === 'FABRIC4') p.noRestricted = true;
      if (/^FUEL/.test(face)) p.fuel = Math.max(0, p.fuel - +face[4]);
      if (/^(LEFT|RIGHT)/.test(face)) p.rudder = { dir: face[0], turns: +face.slice(-1) };
      if (face === 'GUN') { if (p.fwd) p.fwd--; else if (p.obs) p.obs--; }
      if (p.obs && face === 'OBSWOUND') p.obsOut = 3;
      if (p.obs && /^OBSKILL/.test(face)) p.obs = 0;
      return text + (section ? ` (${n} ${section})` : '');
    }
    const broken = (p) => p.wings <= 0 || p.fuselage <= 0 || p.tail <= 0;
    function draw(p, blue, red, from) {
      const bag = deck.slice(), got = [];
      for (let k = 0; k < blue + red && !p.out; k++) {
        const chit = bag.splice(Math.floor(rand() * bag.length), 1)[0].split('-');
        got.push({ color: k < blue ? 'blue' : 'red', text: apply(p, chit[k < blue ? 0 : 1], from) });
        if (broken(p)) kill(p, 'shot');
      }
      return got;
    }
    const wasFire = before.map(p => p.fire), wasSmoke = before.map(p => p.smoke);
    for (const s of shots) {
      const a = g.planes[s.seat], b = g.planes[1 - s.seat];
      a.score += Math.max(0, s.value);
      const from = onRay(b, a) ? 'front' : onRay(b, a, true) ? 'rear' : null;
      s.chits = draw(b, s.blue, s.red, from);
      if (s.jam) { if (s.gun === 'obs') a.jamO = true; else a.jamF = true; }
      say(s.seat, 'shot', { shot: s });
      if (s.jamDie) say(s.seat, `${s.gun === 'obs' ? 'Observer gun' : 'Guns'} ${s.jam ? 'jammed' : 'did not jam'} after the long burst (rolled ${s.jamDie}, 5 or 6 jams)`, { secret: true });
    }

    // 3. End of turn: fire and smoke, jams, stalls and spins.
    g.planes.forEach((p, i) => {
      if (p.out) return;
      if (wasFire[i] && !g.planes[1 - i].out) { // a pilot who has just won the duel doesn't burn
        const got = draw(p, 1, 0, null);
        say(i, 'burn', { chits: got });
        if (!p.out) {
          const need = move(p.last).sideslip ? 4 : 5, d = die();
          if (d >= need) p.fire = false;
          say(i, `${d >= need ? 'The fire is out' : 'The fire keeps burning'} (rolled ${d}, needed ${need} or more)`);
        }
      } else if (wasSmoke[i] && p.smoke) {
        const d = die();
        if (d === 6) p.smoke = false;
        if (d === 1) { p.smoke = false; p.fire = true; }
        say(i, `${d === 6 ? 'The smoke clears' : d === 1 ? 'The smoke turns to fire' : 'Still smoking'} (rolled ${d}, 6 clears it and 1 starts a fire)`);
      }
      if (p.out) return;
      const m = move(p.last);
      if (jammedBefore[i][0]) {
        if (p.spin) say(i, 'Guns still jammed. No roll while spinning', { secret: true });
        else if (m.tail !== 'S' || m.restricted) say(i, `Guns still jammed. No roll, because ${p.last} is ${m.restricted ? 'a restricted maneuver' : 'a turn'}. Fly a plain straight (S) maneuver to get one`, { secret: true });
        else { const d = die(); if (d >= 4) p.jamF = false; say(i, `${d >= 4 ? 'Guns cleared' : 'Guns still jammed'} (rolled ${d}, needed 4 or more)`, { secret: true }); }
      }
      if (jammedBefore[i][1] && !p.spin) { const d = die(); if (d >= 4) p.jamO = false; say(i, `${d >= 4 ? 'Observer gun cleared' : 'Observer gun still jammed'} (rolled ${d}, needed 4 or more)`, { secret: true }); }
      if (obsOutBefore[i] && p.obsOut) p.obsOut--;
      if (p.spin) {
        const d = die();
        if (d < 3) say(i, `Still spinning (rolled ${d}, needed 3 or more)`);
        else {
          p.spin = false; p.recovered = true; p.h = Math.floor(rand() * 6); p.speed = null; p.last = null;
          say(i, `Out of the spin, facing a random way (rolled ${d}, needed 3 or more)`);
        }
      } else if (m.stall) { const d = die(); if (d >= 5) p.spin = true; say(i, `${d >= 5 ? 'Stalled and fell into a spin' : 'Stalled but avoided a spin'} (rolled ${d}, 5 or 6 spins)`); }
      p.score++;
    });
    g.planes.forEach(p => { p.firedLast = !!p.firedNow; delete p.firedNow; });

    // 4. Kills, exits and the end of the duel.
    const down = (p) => ['shot', 'exploded', 'pilot'].includes(p.out);
    g.planes.forEach((p, i) => {
      if (down(p)) { g.planes[1 - i].score += 25; say(i, p.out === 'exploded' ? 'Explodes!' : p.out === 'pilot' ? 'Pilot killed. The plane goes down' : 'Shot down!', { end: true }); }
      if (p.out === 'wrong') { p.score = Math.floor(p.score / 2); say(i, 'Leaves over the wrong edge. Score halved', { end: true }); }
      if (p.out === 'home') say(i, 'Retires honorably', { end: true });
      if (p.out === 'fled') say(i, 'Leaves the fight', { end: true });
    });
    if (g.planes.some(p => p.out)) {
      const [a, b] = g.planes;
      let win;
      if (down(a) !== down(b)) win = down(a) ? 1 : 0;
      else win = a.score === b.score ? -1 : a.score > b.score ? 0 : 1;
      g.over = { win };
    }
    g.turn++;
    return { game: g, record: { turn: game.turn, before, after: clone(g.planes), orders: clone(orders), paths, tails, log } };
  }

  return { P, DIR, CV, mod, move, fly, xy, dist, onBoard, edge, ahead, onRay, bears, shot, hits, legal, canTail, noShot, gliding, chart, newGame, resolve, clone, deckFor };
})();
if (typeof module !== 'undefined') module.exports = BM;
