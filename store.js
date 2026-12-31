'use strict';
// Saves the fight in progress and brings older saves up to date. Everything goes through load() and save(),
// so account.js can copy the saves to a player's account and back without the rest of the game knowing.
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
  function save(s) { try { localStorage.setItem(s.setup.campaign ? MISSION : KEY, JSON.stringify({ ...Pack.slim(s), draft: s.draft })); told(s.setup.campaign ? 'campaign' : 'fight'); } catch (e) {} }
  // The campaign itself. Returns whether it could be saved. null removes the campaign or the mission.
  function campaign() { try { return JSON.parse(localStorage.getItem(CAMPAIGN)); } catch (e) { return null; } }
  function keepCampaign(c) { try { if (c) localStorage.setItem(CAMPAIGN, JSON.stringify(c)); else localStorage.removeItem(CAMPAIGN); told('campaign'); return true; } catch (e) { return false; } }
  function dropMission() { try { localStorage.removeItem(MISSION); told('campaign'); } catch (e) {} }
  // The difficulty chosen last. Whoever played before there were levels gets veteran, which is what they were playing. Null for somebody new.
  function level(set) {
    try { if (set && set !== localStorage.getItem('blue-max-level')) { localStorage.setItem('blue-max-level', set); told('fight'); } return localStorage.getItem('blue-max-level') || (localStorage.getItem(KEY) || localStorage.getItem(CAMPAIGN) ? 'veteran' : null); } catch (e) { return set || null; }
  }
  // Surnames from the last few fights, so the same pilots don't keep turning up.
  function recentNames() { try { const l = JSON.parse(localStorage.getItem(KEY + '-names')); return Array.isArray(l) ? l : []; } catch (e) { return []; } }
  function keepNames(l) { try { localStorage.setItem(KEY + '-names', JSON.stringify(l)); } catch (e) {} }
  // For accounts: each kind of save as one text. A mission goes with its campaign, so the two always match.
  const KINDS = { campaign: [CAMPAIGN, MISSION], fight: [KEY, 'blue-max-level'], battles: ['blue-max-battles'] };
  let tell = null; const told = (kind) => { if (tell) tell(kind); }, watch = (f) => { tell = f; };
  const bundle = (kind) => JSON.stringify(KINDS[kind].map(k => { try { return localStorage.getItem(k); } catch (e) { return null; } }));
  // Returns false, with everything as it was, when the browser has no room.
  function unbundle(kind, text) {
    const now = JSON.parse(bundle(kind)), put = (l) => KINDS[kind].forEach((k, i) => { if (typeof l[i] === 'string') localStorage.setItem(k, l[i]); else localStorage.removeItem(k); });
    try { put(JSON.parse(text)); return true; } catch (e) { try { KINDS[kind].forEach(k => localStorage.removeItem(k)); put(now); } catch (x) {} return false; }
  }
  const wipe = (kind) => { try { KINDS[kind].forEach(k => localStorage.removeItem(k)); } catch (e) {} };
  // Nothing in it that a player would miss.
  function blank(kind, text) { try { const [a] = JSON.parse(text), x = JSON.parse(a); return !x || (kind === 'fight' ? !(x.history && x.history.length) : kind === 'battles' ? !x.length : false); } catch (e) { return true; } }
  // Two lists of saved battles as one, newest first.
  function join(a, b) { const l = [a, b].flatMap(t => JSON.parse(JSON.parse(t)[0]) || []); return JSON.stringify([JSON.stringify([...new Map(l.reverse().map(x => [x.id, x])).values()].sort((x, y) => (y.at || 0) - (x.at || 0)))]); }
  return { watch, told, bundle, unbundle, wipe, blank, join, load, save, upgrade, campaign, keepCampaign, dropMission, recentNames, keepNames, level };
})();
if (typeof module !== 'undefined') module.exports = Store;
