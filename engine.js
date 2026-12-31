// Iron & Laurel: rules engine. No drawing and no storage here, so it can run in a page, in tests or on a server.
//
// A game is plain JSON. newGame(setup) starts one from a setup (see below) and resolve(game, orders) returns
// the next state without changing the old one. Dice come from a seed kept in the game, so the same setup,
// seed and orders always give the same fight.
//
// setup: { rules, fuel, board, seed, planes: [{ type, side, pilot, at }] }
//   pilot: { id, name, kind: 'human' or 'ai', level, style }. The engine never reads it; it is there for records.
//   at: { q, r, h } is optional. Without it, each side lines up near its own edge.
// orders: one per plane, by seat: { code, bursts: 'MMML' by range 0-3, tail: seat of the plane being tailed, or null }.
//   A plane that is out of the fight has the order null.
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

  function newPlane(o, seat, pos, fuelX) {
    const d = P[o.type];
    return {
      type: o.type, seat, side: o.side, pilot: { id: null, name: d.name, kind: 'ai', ...o.pilot }, q: pos.q, r: pos.r, h: pos.h,
      engine: d.engine, wings: d.wings, fuselage: d.fuselage, tail: d.tail,
      fuel: d.fuel * fuelX, maxFuel: d.fuel * fuelX, fwd: d.fwd, obs: d.obs, jamF: false, jamO: false,
      last: null, prev: null, speed: null, firedAt: [], score: 0, kills: 0, taken: 0,
      smoke: false, fire: false, litBy: [], noRestricted: false, noFast: false, graze: null, wounded: false,
      rudder: null, obsOut: 0, spin: false, recovered: false, out: null,
    };
  }
  const BOARDS = { small: { w: 17, h: 11 }, medium: { w: 23, h: 15 }, large: { w: 29, h: 19 }, huge: { w: 37, h: 25 } };
  const boardFor = (n) => n <= 2 ? 'small' : n <= 8 ? 'medium' : 'large';
  // Small seeded random generator (mulberry32). next() moves the state on; state() is what gets saved.
  function dice(seed) {
    let a = seed >>> 0;
    return { state: () => a, next: () => { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; } };
  }
  // Rows between planes in a formation, and how far it can slide up or down.
  const spread = (board, n) => { const gap = n * 2 - 1 <= board.h - 2 ? 2 : 1; return { gap, room: Math.max(0, (board.h - 4 - (n - 1) * gap) / 2) }; };
  // Where n planes of one side line up. The leader flies in the middle and slightly ahead, with the others stepped back to either side.
  function slots(board, n, side, shift) {
    const at = (col, r, h) => ({ q: col - Math.floor(r / 2), r, h }), mid = Math.round((board.h - 1) / 2), { gap } = spread(board, n);
    return Array.from({ length: n }, (_, k) => {
      const off = Math.ceil(k / 2) * (k % 2 ? -1 : 1), r = Math.max(0, Math.min(board.h - 1, mid + shift + off * gap)), back = Math.min(2, Math.abs(off)) - (n > 1 ? 1 : 0);
      return side === 'allied' ? at(2 - back, r, 0) : at(board.w - 3 + back, r, 3);
    });
  }
  // The hexes a side may start in when pilots choose their own: within 4 hexes of its formation, and never past its third of the map.
  function zone(board, n, side) {
    const line = slots(board, n, side, 0), out = [];
    for (let r = 0; r < board.h; r++) for (let c = 0; c < board.w; c++) {
      const h = { q: c - Math.floor(r / 2), r }, deep = side === 'allied' ? c : board.w - 1 - c;
      if (deep <= board.w / 3 && line.some(s => dist(s, h) <= 4)) out.push(h);
    }
    return out;
  }
  // Separate random hexes and headings, a little way in from the edges.
  function scatter(board, n, d) {
    const out = [], pick = (k) => Math.floor(d.next() * k);
    while (out.length < n) { const r = 1 + pick(board.h - 2), q = 2 + pick(board.w - 4) - Math.floor(r / 2), h = pick(6); if (!out.some(o => o.q === q && o.r === r)) out.push({ q, r, h }); }
    return out;
  }
  function newGame(setup) {
    const board = { ...(BOARDS[setup.board] || BOARDS[boardFor(setup.planes.length)]) };
    const d = dice(setup.seed === undefined ? Math.floor(Math.random() * 4294967296) : setup.seed);
    const base = {}, spots = {}, free = setup.place === 'free' ? scatter(board, setup.planes.length, d) : null;
    for (const side of ['allied', 'central']) {
      const n = setup.planes.filter(p => p.side === side).length, { room } = spread(board, n);
      base[side] = slots(board, n, side, Math.round((d.next() * 2 - 1) * Math.min(room, 2)));
      spots[side] = 0;
    }
    const planes = setup.planes.map((p, i) => newPlane(p, i, p.at || (free && free[i]) || base[p.side][spots[p.side]++], setup.fuel || 1));
    return { v: 2, board, rules: setup.rules || 'advanced', turn: 1, rng: d.state(), planes, over: null, ...(setup.goal ? { goal: { got: [], ...clone(setup.goal) } } : {}) };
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

  // Can a tail b? You choose one enemy a turn. canRead is the same thing for friends: you see which way every friend you are behind goes.
  const canTail = (rules, a, b) => a.side !== b.side && behind(rules, a, b), canRead = (rules, a, b) => a.side === b.side && a.seat !== b.seat && behind(rules, a, b);
  // Two friends in one hex facing the same way fly in formation, and the wingman may see the leader's whole move.
  const inFormation = (rules, a, b) => rules !== 'simplified' && a.side === b.side && a.seat !== b.seat && !a.out && !b.out && !a.spin && !b.spin && a.q === b.q && a.r === b.r && a.h === b.h;
  function behind(rules, a, b) {
    if (rules === 'simplified' || a.out || b.out || a.spin || b.spin || a.smoke || a.fire) return false;
    const d = dist(a, b);
    if (d === 0) return a.h === b.h && (b.speed || 0) > (a.speed || 0);
    return d <= 3 && ahead(a, b) > 1e-6 && ahead(b, a) < -1e-6;
  }

  // Would a tailing b close a circle? tails[i] is the seat that plane i is tailing, or null.
  function closesCircle(tails, a, b) {
    for (let k = b, n = 0; k !== null && k !== undefined && n <= tails.length; k = tails[k], n++) if (k === a) return true;
    return false;
  }

  // The first plane sitting exactly on the line between a and b, whichever side it is on. It blocks the shot.
  function blocker(planes, a, b) {
    const d = dist(a, b), dq = b.q - a.q, dr = b.r - a.r;
    return planes.find(p => p.seat !== a.seat && p.seat !== b.seat && !p.out && dist(a, p) > 0 && dist(p, b) > 0
      && dist(a, p) + dist(p, b) === d && (p.q - a.q) * dr === (p.r - a.r) * dq) || null;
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
    if (a.firedAt.includes(b.seat)) add('Fired at it last turn', CV.again);
    if (tailing) add('Tailing', CV.tailing);
    return { gun, d, burst, parts, value: parts.reduce((s, x) => s + x[1], 0), deflection: g.deflection };
  }

  // The best target for one gun: the clear shot with the highest combat value. Guns fire by themselves.
  function aim(planes, a, gun, bursts, tail) {
    let best = null;
    for (const b of planes) {
      if (b.side === a.side || b.out) continue;
      const s = shot(a, b, gun, bursts[Math.min(3, dist(a, b))], tail === b.seat);
      if (s && (!best || s.value > best.value) && !blocker(planes, a, b)) { s.target = b.seat; best = s; }
    }
    return best;
  }

  // Plain words for why a plane had no shot in a turn. name turns a plane into words.
  function noShot(rec, seat, name = (p) => p.pilot.name) {
    const left = (p) => ['wrong', 'home', 'fled'].includes(p.out), was = rec.before[seat];
    // Planes shot down this turn were still there to shoot at, and still in the way.
    const planes = rec.after.map(p => rec.before[p.seat].out || left(p) ? p : { ...p, out: null }), a = planes[seat];
    if (left(a)) return 'you left the map';
    if (was.fire) return 'your plane was on fire';
    if (was.spin) return 'your plane was spinning';
    const foes = planes.filter(p => p.side !== a.side && !rec.before[p.seat].out), near = foes.filter(p => !p.out).sort((x, y) => dist(a, x) - dist(a, y));
    if (!near.length) return foes.length > 1 ? 'every enemy had left the map' : 'the target left the map';
    for (const b of near) for (const gun of ['fwd', 'obs']) if (was[gun] > 0 && bears(a, b, gun)) {
      const x = blocker(planes, a, b); if (x) return `${name(x)} was in the line of fire`;
    }
    const line = near.find(b => bears(a, b, 'fwd'));
    return whyNot(a, line || near[0], was);
  }
  function whyNot(a, b, was) {
    const two = P[a.type].obs > 0, d = dist(a, b);
    if (d > 3) return `the nearest enemy was ${d} hexes away and guns reach 3`;
    if (d === 0) return a.h !== b.h ? 'both planes were in one hex but facing different ways' : 'both planes were in one hex, and only the slower one can fire there';
    if (onRay(a, b) && was.jamF) return 'the guns were jammed';
    if (onRay(a, b) && was.fwd < 1) return 'the guns were destroyed';
    return two ? 'the target was outside both gun arcs' : `the target was ${d} hex${d > 1 ? 'es' : ''} away but not straight ahead`;
  }

  const clone = (o) => JSON.parse(JSON.stringify(o));

  // Resolve one whole turn. Returns { game, record }; the old game is left as it was.
  function resolve(game, orders, rand) {
    const g = clone(game), d6 = dice(g.rng), next = rand || d6.next, die = () => 1 + Math.floor(next() * 6), log = [];
    const say = (seat, text, extra) => log.push({ seat, text, ...extra });
    const before = clone(g.planes), flying = (p) => !before[p.seat].out;
    orders = orders.map((o, i) => before[i].out ? null : { code: o.code, bursts: o.bursts, tail: o.tail === undefined ? null : o.tail });
    const tails = orders.map(o => o ? o.tail : null);
    tails.forEach((t, i) => {
      if (t === null) return;
      if (!canTail(g.rules, before[i], before[t])) throw new Error(`Plane ${i} cannot tail plane ${t}`);
      if (closesCircle(tails.map((x, k) => k === i ? null : x), i, t)) throw new Error('Tailing in a circle is not allowed');
    });
    const deck = deckFor(g.rules), paths = [], goalNow = g.goal && { goal: clone(g.goal) }; // the record keeps the goal as it stood

    // 1. Everyone moves together.
    g.planes.forEach((p, i) => {
      if (p.out) { paths.push([]); return; }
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
    const shots = [], hitBy = g.planes.map(() => []); // hitBy: who hit each plane this turn
    for (const a of g.planes) {
      const fired = [];
      if (!a.out) for (const gun of ['fwd', 'obs']) {
        const s = aim(g.planes, a, gun, orders[a.seat].bursts, tails[a.seat]);
        if (!s) continue;
        s.seat = a.seat; if (!fired.includes(s.target)) fired.push(s.target);
        s.die = s.value > 0 ? die() : 0;
        [s.blue, s.red] = s.value > 0 ? hits(s.value + s.die) : [0, 0];
        s.jamDie = s.burst === 'L' ? die() : 0; s.jam = s.jamDie >= 5;
        if (s.blue + s.red && !hitBy[s.target].includes(a.seat)) hitBy[s.target].push(a.seat);
        shots.push(s);
      }
      a.firing = fired; // becomes firedAt once every gun has fired
    }
    const jammedBefore = g.planes.map(p => [p.jamF, p.jamO]);
    const obsOutBefore = g.planes.map(p => p.obsOut);

    function box(p, section, n) { p.taken += Math.min(p[section], n); p[section] = Math.max(0, p[section] - n); }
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
        const chit = bag.splice(Math.floor(next() * bag.length), 1)[0].split('-');
        got.push({ color: k < blue ? 'blue' : 'red', text: apply(p, chit[k < blue ? 0 : 1], from) });
        if (broken(p)) kill(p, 'shot');
      }
      return got;
    }
    const wasFire = before.map(p => p.fire), wasSmoke = before.map(p => p.smoke), burned = [];
    for (const s of shots) {
      const a = g.planes[s.seat], b = g.planes[s.target];
      a.score += Math.max(0, s.value);
      const from = onRay(b, a) ? 'front' : onRay(b, a, true) ? 'rear' : null;
      s.late = !!b.out && s.blue + s.red > 0; // another gun had already finished it; the hit still earns a share of the kill
      s.chits = draw(b, s.blue, s.red, from);
      if (s.jam) { if (s.gun === 'obs') a.jamO = true; else a.jamF = true; }
      say(s.seat, 'shot', { shot: s });
      if (s.jamDie) say(s.seat, `${s.gun === 'obs' ? 'Observer gun' : 'Guns'} ${s.jam ? 'jammed' : 'did not jam'} after the long burst (rolled ${s.jamDie}, 5 or 6 jams)`, { secret: true });
    }

    // Remember who set a plane smoking or burning, because they share the kill if the fire finishes it.
    g.planes.forEach((p, i) => { if ((p.fire && !wasFire[i]) || (p.smoke && !wasSmoke[i])) p.litBy = hitBy[i].slice(); });
    const fighting = (side) => g.planes.some(p => p.side !== side && !p.out);

    // 3. End of turn: fire and smoke, jams, stalls and spins.
    g.planes.forEach((p, i) => {
      if (p.out) return;
      if (wasFire[i] && fighting(p.side)) { // once the last enemy is gone, the fight is over and nobody burns
        const got = draw(p, 1, 0, null); if (p.out) burned.push(i);
        say(i, 'burn', { chits: got });
        if (!p.out) {
          const need = move(p.last).sideslip ? 4 : 5, d = die();
          if (d >= need) p.fire = false;
          say(i, `${d >= need ? 'The fire is out' : 'The fire keeps burning'} (rolled ${d}, needed ${need} or more)`);
        }
      } else if (wasSmoke[i] && p.smoke) {
        const d = die();
        if (d === 6) p.smoke = false;
        if (d === 1) { p.smoke = false; p.fire = true; if (hitBy[i].length) p.litBy = hitBy[i].slice(); }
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
          p.spin = false; p.recovered = true; p.h = Math.floor(next() * 6); p.speed = null; p.last = null;
          say(i, `Out of the spin, facing a random way (rolled ${d}, needed 3 or more)`);
        }
      } else if (m.stall) { const d = die(); if (d >= 5) p.spin = true; say(i, `${d >= 5 ? 'Stalled and fell into a spin' : 'Stalled but avoided a spin'} (rolled ${d}, 5 or 6 spins)`); }
      p.score++;
    });
    g.planes.forEach(p => { p.firedAt = p.firing || []; delete p.firing; });

    // Pictures: a camera plane still flying has photographed each mark it flew over or right beside.
    if (g.goal && g.goal.kind === 'photo' && !g.planes[g.goal.seat].out) g.goal.spots.forEach(([q, r], k) => {
      if (g.goal.got.includes(k) || !paths[g.goal.seat].some(([x, y]) => dist({ q, r }, { q: x, r: y }) <= 1)) return;
      g.goal.got.push(k); say(g.goal.seat, `Photographed a target, ${g.goal.got.length} of ${g.goal.spots.length}`);
    });

    // 4. Kills, exits and the end of the fight.
    const down = (p) => ['shot', 'exploded', 'pilot'].includes(p.out);
    g.planes.forEach((p, i) => {
      if (!p.out || !flying(p)) return;
      if (down(p)) {
        const by = [...new Set([...hitBy[i], ...(burned.includes(i) ? p.litBy : [])])];
        for (const k of by) { g.planes[k].score += 25; g.planes[k].kills++; }
        say(i, 'down', { end: true, by, burned: burned.includes(i) });
      } else {
        if (p.out === 'wrong') p.score = Math.floor(p.score / 2);
        say(i, 'left', { end: true });
      }
    });
    const up = (side) => g.planes.some(p => p.side === side && !p.out);
    const won = g.goal && judge(g, down, up);
    if (won) g.over = { ...result(g, down), ...won }; else if (!up('allied') || !up('central')) g.over = result(g, down);
    g.turn++; g.rng = d6.state();
    return { game: g, record: { turn: game.turn, rng: game.rng, before, after: clone(g.planes), orders: clone(orders), paths, tails, log, ...goalNow } };
  }
  // A scenario's goal belongs to one plane, and decides which side wins. It never changes how planes fly or fight.
  //   hold: still flying at the end of the given turn. home: leaves over its own home edge.
  //   photo: flies over or beside every mark, then leaves over its own home edge.
  // The goal is also met if every enemy is gone. Returns the winner and why, or null while it is still open.
  function judge(g, down, up) {
    const { kind, seat, turns, spots, got } = g.goal, p = g.planes[seat], foe = p.side === 'allied' ? 'central' : 'allied', safe = p.out === 'home' || p.out === 'fled', all = kind !== 'photo' || got.length === spots.length;
    if (kind !== 'hold' && safe && all) return { side: p.side, why: kind };
    if (p.out) return { side: foe, why: down(p) ? 'down' : safe && kind === 'photo' ? 'empty' : 'left' };
    if (!up(foe)) return { side: p.side, why: 'clear' };
    return kind === 'hold' && g.turn >= turns ? { side: p.side, why: 'hold' } : null;
  }
  // side: which side won the fight, or null for a draw. best: seat of the top pilot, by points, then kills, then least damage.
  function result(g, down) {
    const rank = g.planes.slice().sort((a, b) => b.score - a.score || b.kills - a.kills || a.taken - b.taken), on = (side) => g.planes.filter(p => p.side === side);
    const A = on('allied'), C = on('central'), sum = (l) => l.reduce((t, p) => t + p.score, 0), upA = A.some(p => !p.out), upC = C.some(p => !p.out);
    let side = null;
    if (g.planes.length === 2) { if (down(A[0]) !== down(C[0])) side = down(A[0]) ? 'central' : 'allied'; } // a duel that ends with a plane leaving goes to points
    else if (upA !== upC) side = upA ? 'allied' : 'central'; // the side still flying holds the sky
    if (side === null && sum(A) !== sum(C)) side = sum(A) > sum(C) ? 'allied' : 'central';
    return { side, best: rank[0].seat };
  }
  // What a results table, campaign or player account needs to keep from a fight.
  function summary(g) {
    return { v: 1, finished: !!g.over, winner: g.over ? g.over.side : null, best: g.over ? g.over.best : null, turns: g.turn - 1, rules: g.rules, board: g.board, ...(g.goal ? { goal: { kind: g.goal.kind, seat: g.goal.seat, why: g.over ? g.over.why : null } } : {}),
      pilots: g.planes.map(p => ({ seat: p.seat, pilot: p.pilot, type: p.type, side: p.side, score: p.score, kills: p.kills, damage: p.taken, wounded: p.wounded, fate: p.out || 'flying' })) };
  }
  // What the player in one seat may know: other planes' damage, fuel, jams and injuries are left out
  // unless the rules show them or the fight is over. A server can send this without giving anything away.
  const SHOWN = ['type', 'seat', 'side', 'pilot', 'q', 'r', 'h', 'last', 'prev', 'speed', 'firedAt', 'score', 'kills', 'smoke', 'fire', 'spin', 'recovered', 'out'];
  const open = (g) => g.rules === 'simplified' || !!g.over;
  function viewFor(g, seat) {
    const o = clone(g); delete o.rng; if (open(g)) return o;
    o.planes = o.planes.map(p => p.seat === seat ? p : { ...Object.fromEntries(SHOWN.map(k => [k, p[k]])), observerDead: P[p.type].obs > 0 && !p.obs, hidden: true });
    return o;
  }

  return { P, DIR, CV, mod, move, fly, xy, dist, onBoard, edge, ahead, onRay, bears, shot, hits, legal, canTail, canRead, inFormation, closesCircle, blocker, aim, noShot, gliding, chart, newGame, zone, resolve, summary, viewFor, open, BOARDS, boardFor, dice, clone, deckFor };
})();
if (typeof module !== 'undefined') module.exports = BM;
