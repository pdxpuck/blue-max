'use strict';
// Saves the fight in progress and brings older saves up to date. Everything goes through load() and save(),
// so a player account on a server can replace this browser storage without touching the rest of the game.
const Store = (() => {
  const KEY = 'blue-max-duel', Pack = typeof Report !== 'undefined' ? Report : require('./report.js'), B = typeof BM !== 'undefined' ? BM : require('./engine.js');
  const down = (p) => ['shot', 'exploded', 'pilot'].includes(p.out);

  // Saves from the first version held one duel: the player in seat 0 and one enemy in seat 1.
  function fromV1(s) {
    const pilots = [{ id: 'me', name: 'You', kind: 'human' }, { id: null, name: s.foeName, kind: 'ai', level: s.opts.level, style: s.style }];
    const planes = (list) => list.map((p, i) => {
      const { firedLast, ...o } = p, d = B.P[p.type], lit = p.fire || p.smoke ? [1 - i] : [];
      return { ...o, pilot: pilots[i], firedAt: firedLast ? [1 - i] : [], kills: down(list[1 - i]) ? 1 : 0, litBy: lit, taken: ['engine', 'wings', 'fuselage', 'tail'].reduce((t, k) => t + d[k] - p[k], 0) };
    });
    const history = s.history.map(r => {
      const tails = r.tails.map((t, i) => t ? 1 - i : null), after = planes(r.after);
      return { ...r, before: planes(r.before), after, tails, orders: r.orders.map((o, i) => ({ ...o, tail: tails[i] })),
        log: r.log.map(l => l.shot ? { ...l, shot: { ...l.shot, target: 1 - l.seat } } : l.end ? { seat: l.seat, text: down(after[l.seat]) ? 'down' : 'left', end: true, by: down(after[l.seat]) ? [1 - l.seat] : undefined, burned: r.log.some(x => x.text === 'burn' && x.seat === l.seat) } : l) };
    });
    const now = planes(s.game.planes), over = s.game.over, win = over && over.win;
    return {
      v: 2, seat: 0, sel: s.sel, bursts: s.bursts, draft: s.draft, history,
      setup: { rules: s.opts.rules, fuel: s.opts.fuel, board: 'small', planes: now.map(p => ({ type: p.type, side: p.side, pilot: p.pilot })) },
      game: { v: 2, board: s.game.board, rules: s.game.rules, turn: s.game.turn, rng: Math.floor(Math.random() * 4294967296), planes: now, over: over ? { side: win < 0 ? null : now[win].side, best: now[0].score >= now[1].score ? 0 : 1 } : null },
    };
  }
  function upgrade(s) {
    if (!s || !s.game) return null;
    if (s.start !== undefined) s = Pack.full(s);
    if (s.v === 1) s = fromV1(s);
    return s.v === 2 && s.game.planes.every(p => B.P[p.type]) ? s : null;
  }
  // A campaign mission has a place of its own, so it and any other fight in progress never replace each other.
  const MISSION = 'blue-max-mission', CAMPAIGN = 'blue-max-campaign';
  function load(mission) { try { return upgrade(JSON.parse(localStorage.getItem(mission ? MISSION : KEY))); } catch (e) { return null; } }
  function save(s) { try { localStorage.setItem(s.setup.campaign ? MISSION : KEY, JSON.stringify({ ...Pack.slim(s), draft: s.draft })); } catch (e) {} }
  // The campaign itself. Returns whether it could be saved. null removes the campaign or the mission.
  function campaign() { try { return JSON.parse(localStorage.getItem(CAMPAIGN)); } catch (e) { return null; } }
  function keepCampaign(c) { try { if (c) localStorage.setItem(CAMPAIGN, JSON.stringify(c)); else localStorage.removeItem(CAMPAIGN); return true; } catch (e) { return false; } }
  function dropMission() { try { localStorage.removeItem(MISSION); } catch (e) {} }
  // The difficulty chosen last. Whoever played before there were levels gets veteran, which is what they were playing. Null for somebody new.
  function level(set) {
    try { if (set) localStorage.setItem('blue-max-level', set); return localStorage.getItem('blue-max-level') || (localStorage.getItem(KEY) || localStorage.getItem(CAMPAIGN) ? 'veteran' : null); } catch (e) { return set || null; }
  }
  // Surnames from the last few fights, so the same pilots don't keep turning up.
  function recentNames() { try { const l = JSON.parse(localStorage.getItem(KEY + '-names')); return Array.isArray(l) ? l : []; } catch (e) { return []; } }
  function keepNames(l) { try { localStorage.setItem(KEY + '-names', JSON.stringify(l)); } catch (e) {} }
  return { load, save, upgrade, campaign, keepCampaign, dropMission, recentNames, keepNames, level };
})();
if (typeof module !== 'undefined') module.exports = Store;
