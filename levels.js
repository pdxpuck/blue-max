'use strict';
// How hard the opposition is, in the campaign and in single missions. A level changes who you meet and how you fare after a crash.
// It never changes how planes fly or shoot, and nobody gets better dice. veteran is the game as the scenarios were measured.
// In data from before 1.4.0 a missing level means veteran.
const Levels = (() => {
  const ORDER = ['cadet', 'veteran', 'ace'];
  const LIST = {
    cadet: { name: 'Cadet', text: 'Weaker enemies, no instant kills, and you usually survive a crash.', mission: 'Enemy pilots are weaker and there are no instant kills.' },
    veteran: { name: 'Veteran', text: 'A fair fight, with real risk every time you go up.', mission: 'Pilots as the story sets them.' },
    ace: { name: 'Ace', text: 'Better enemies, more of them, and crashes are often the end.', mission: 'Enemy pilots are one step better.' },
  };
  const of = (l) => LIST[l] ? l : 'veteran', PILOT = ['rookie', 'veteran', 'ace'];
  // An enemy pilot's skill at this level: one step down, as it is, or one step up.
  const foe = (l, skill) => PILOT[Math.max(0, Math.min(2, PILOT.indexOf(skill) + ORDER.indexOf(of(l)) - 1))];
  // Sets the enemies' skill in a fight against a player. base keeps what they were, so flying the fight again starts from there.
  const unshift = (planes) => planes.map(p => { const { base, ...pilot } = p.pilot; return base ? { ...p, pilot: { ...pilot, level: base } } : p; });
  function shift(l, planes) { const me = planes.find(p => p.pilot.kind === 'human'); return !me || of(l) === 'veteran' ? planes : planes.map(p => p.side === me.side ? p : { ...p, pilot: { ...p.pilot, base: p.pilot.level, level: foe(l, p.pilot.level) } }); }
  const rules = (l, r) => of(l) === 'cadet' && r === 'advanced' ? 'nokills' : r;
  // What the die must reach for the player to live through a crash.
  const crash = (l, burned) => ({ cadet: 2, veteran: 3, ace: 4 })[of(l)] + (burned ? 1 : 0);
  // Enemy planes in a campaign mission, from the number a veteran would meet. mates: planes on the player's side. early: one of the first six.
  function foes(l, n, mates, early) { const less = early && mates > 1 ? Math.min(n, mates - 1) : n; return of(l) === 'cadet' ? mates > 1 ? Math.min(n, mates - 1) : 1 : of(l) === 'ace' ? early || mates < 2 ? n : Math.min(9, n + 1) : less; }
  // How likely each kind of enemy is to turn up.
  const WEIGHT = { cadet: { rookie: 3, veteran: 1, ace: .15 }, veteran: { rookie: 1.3, veteran: 1, ace: .45 }, ace: { rookie: 1.3, veteran: 1, ace: .6 } };
  const weight = (l, skill) => WEIGHT[of(l)][skill], easier = (a, b) => ORDER[Math.min(ORDER.indexOf(of(a)), ORDER.indexOf(of(b)))];
  return { ORDER, LIST, of, foe, shift, unshift, rules, crash, foes, weight, easier };
})();
if (typeof module !== 'undefined') module.exports = Levels;
