'use strict';
// Saved battles: a few slots for finished fights, and the text that carries one to somebody else.
// A replay shows what each turn's record says happened. It never works a turn out again, so later rule changes don't alter it.
const Battles = (() => {
  const node = typeof Report === 'undefined', Pack = node ? require('./report.js') : Report, St = node ? require('./store.js') : Store, B = node ? require('./engine.js') : BM;
  const KEY = 'blue-max-battles', MAX = 5;
  const list = () => { try { const l = JSON.parse(localStorage.getItem(KEY)); return Array.isArray(l) ? l.filter(b => b && b.id && b.data) : []; } catch (e) { return []; } };
  // Returns false when the browser has no room or doesn't allow saving.
  const store = (l) => { try { localStorage.setItem(KEY, JSON.stringify(l)); St.told('battles'); return true; } catch (e) { return false; } };
  const get = (id) => list().find(b => b.id === id) || null;
  const remove = (id) => store(list().filter(b => b.id !== id));
  const rename = (id, title) => store(list().map(b => b.id === id ? { ...b, title: words(title, 60) || b.title } : b));

  // Only what a replay needs. Nothing about the browser, the tester's name or unsent orders goes along.
  const strip = (s) => ({ v: 2, seat: s.seat, setup: { scenario: s.setup.scenario === undefined ? null : s.setup.scenario, rules: s.setup.rules, fuel: s.setup.fuel, place: s.setup.place || 'exact' }, game: s.game, history: s.history });
  const pack = (s, x) => Pack.pack({ ...strip(s), title: x.title, by: x.by || '', at: x.at });
  async function add(s, x, replace) {
    const l = list().filter(b => b.id !== replace); if (l.length >= MAX && !replace) return null; // two devices together can hold more than MAX
    const b = { id: Math.random().toString(36).slice(2, 10), title: words(x.title, 60), by: words(x.by || '', 40), at: x.at, about: words(x.about, 200), data: await pack(s, x) };
    return store([b, ...l]) ? b : null;
  }

  // A shared battle comes from outside, and its words end up in the page. So no markup, no odd keys, and every value checked.
  const words = (t, n = 300) => String(t).replace(/[<>&"`\u0000-\u001f]/g, '').slice(0, n).trim();
  function plain(x, deep = 0) {
    if (deep > 12) throw new Error('too deep');
    if (typeof x === 'string') return words(x);
    if (typeof x === 'number') { if (!Number.isFinite(x)) throw new Error('number'); return x; }
    if (x === null || typeof x === 'boolean' || x === undefined) return x;
    if (Array.isArray(x)) return x.map(y => plain(y, deep + 1));
    return Object.fromEntries(Object.entries(x).filter(([k]) => /^\w{1,20}$/.test(k) && !['__proto__', 'constructor', 'prototype'].includes(k)).map(([k, v]) => [k, plain(v, deep + 1)]));
  }
  const need = (ok, what) => { if (!ok) throw new Error('Not a battle: ' + what); };
  const int = (x, lo, hi) => Number.isInteger(x) && x >= lo && x <= hi;
  function check(s) {
    const n = s.game.planes.length, b = s.game.board, seat = (k) => int(k, 0, n - 1), has = (o, k) => Object.prototype.hasOwnProperty.call(o, k);
    need(s.v === 2 && int(n, 2, 18) && seat(s.seat) && int(b.w, 5, 60) && int(b.h, 5, 60), 'size');
    need(s.setup && (s.setup.scenario === null || typeof s.setup.scenario === 'string') && ['simplified', 'standard', 'advanced', 'nokills'].includes(s.game.rules), 'setup');
    need(s.game.over && (s.game.over.side === null || ['allied', 'central'].includes(s.game.over.side)) && seat(s.game.over.best), 'end');
    const code = (c) => c === null || (typeof c === 'string' && /^\d{1,2}[LSR]\d$/.test(c) && Array.isArray(B.move(c).steps));
    const planes = (l) => need(Array.isArray(l) && l.length === n && l.every((p, i) => has(B.P, p.type) && p.seat === i && ['allied', 'central'].includes(p.side) && typeof p.pilot.name === 'string' && int(p.q, -99, 99) && int(p.r, -99, 99) && int(p.h, 0, 5)
      && ['engine', 'wings', 'fuselage', 'tail', 'fuel', 'maxFuel', 'score', 'kills', 'fwd', 'taken'].every(k => int(p[k], -999, 9999)) && code(p.last) && code(p.prev) && Array.isArray(p.firedAt) && [null, 'shot', 'exploded', 'pilot', 'home', 'fled', 'wrong'].includes(p.out)), 'planes');
    const goal = (g) => need(!g || (['hold', 'home', 'photo'].includes(g.kind) && seat(g.seat) && Array.isArray(g.got) && (g.spots === undefined || (g.spots.length < 9 && g.spots.every(q => q.length === 2 && q.every(k => int(k, -99, 99)))))), 'goal');
    planes(s.game.planes); goal(s.game.goal); need(int(s.history.length, 1, 500), 'turns');
    for (const r of s.history) {
      planes(r.before); planes(r.after); goal(r.goal); need(int(r.turn, 0, 999) && r.orders.length === n && r.paths.length === n && r.log.length < 500, 'turn');
      r.orders.forEach((o, i) => need(r.before[i].out ? !o || code(o.code) : o && o.code && code(o.code), 'order'));
      r.paths.forEach((p, i) => need((!p && r.before[i].out) || (p.length < 12 && (p.length || r.before[i].out) && p.every(q => q.length === 2 && q.every(k => int(k, -99, 99)))), 'path'));
      for (const l of r.log) {
        need(seat(l.seat) && typeof l.text === 'string' && (!l.by || (l.by.length <= n && l.by.every(seat))) && (!l.chits || l.chits.length < 99), 'log');
        if (l.shot) need(seat(l.shot.seat) && seat(l.shot.target) && ['blue', 'red', 'd', 'value'].every(k => int(l.shot[k], -99, 99)) && l.shot.parts.length < 30 && l.shot.chits.length < 99, 'shot');
      }
    }
    return s;
  }
  // Reads a saved or shared battle, or any text with one inside. Throws when there isn't a sound one.
  async function read(text) {
    need(typeof text === 'string' && text.length < 600000, 'length');
    const raw = plain(await Pack.unpack(text)), s = St.upgrade(raw); need(s, 'version');
    return { ...check({ ...strip(s) }), title: words(raw.title || 'A shared battle', 60), by: words(raw.by || '', 40), at: int(raw.at, 0, 1e14) ? raw.at : null };
  }
  // The same text in letters that are safe in an address.
  const toLink = (data) => data.replace(/^BM/, '').replace(':', '.').replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  const fromLink = (t) => { const m = /^([01])\.([\w-]+)$/.exec(t); if (!m) throw new Error('Not a battle link'); const d = m[2].replace(/-/g, '+').replace(/_/g, '/'); return `BM${m[1]}:${d}${'='.repeat((4 - d.length % 4) % 4)}`; };
  return { MAX, list, get, add, remove, rename, pack, read, toLink, fromLink, words, plain };
})();
if (typeof module !== 'undefined') module.exports = Battles;
