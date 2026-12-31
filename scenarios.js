'use strict';
// Our own scenarios. Every word here is ours; "past" is the real event or fact behind the story, when there is one.
// allied and central list the planes, leader first. starts gives [column, row, heading] for each plane in that order, Allied
// first; without it both sides line up facing each other. levels sets a side's pilots when they aren't all veterans.
// aces names the real pilot of a seat, who always flies at ace level. An ace can drop in on the other scenarios by chance.
// lead is the plane offered to the player first, when it isn't the first one.
// goal belongs to one plane (see judge in engine.js). Scenarios without one are won by the last side with planes in the air.
// fuel is the number of tanks and board the map size the scenario is made for. The player can change both.
// place is how planes start: exact (the default) or area, where the player picks a hex on their own side. The player can change it.
// won is how many of 100 test fights the Allied side won with computer pilots of those levels on every plane (tools/balance.js).
const Scenarios = (() => {
  const Lv = typeof Levels !== 'undefined' ? Levels : require('./levels.js'), B = typeof BM !== 'undefined' ? BM : require('./engine.js');
  const LIST = [
    { id: 'mirror', name: 'Mirror Image', date: 'May 1917', won: 50, allied: ['N17'], central: ['SS1'], board: 'small', fuel: 2,
      story: 'Two little silver scouts slide out of the morning haze. For a moment each pilot takes the other for a friend. Then they see the markings.',
      past: 'The Siemens-Schuckert D.I was a close German copy of the Nieuport 17.' },
    { id: 'navy', name: 'Three Wings from the Sea', date: 'February 1917', won: 67, allied: ['TRI'], central: ['AL3'], board: 'small', fuel: 2,
      story: 'The Navy has sent something new to the front, and it seems to have one wing too many. It climbs like a lark, but it carries only one gun. The Albatros has two.',
      past: 'Naval squadrons flew the Sopwith Triplane over the front from early 1917.' },
    { id: 'numbers', name: 'Safety in Numbers', date: 'March 1917', won: 59, allied: ['N17', 'N17', 'N17'], central: ['AL3', 'AL3'], place: 'area', board: 'medium', fuel: 2,
      story: 'Everyone in the squadron knows what twin guns do to a Nieuport. So nobody flies alone any more. Three of them cross the lines together, and two sharks come up to meet them.' },
    { id: 'first', name: 'First Patrol', date: 'April 1917', won: 36, allied: ['F2B', 'F2B', 'F2B'], central: ['AL3', 'AL3', 'AL3', 'AL3'], place: 'area', board: 'large', fuel: 2, aces: { 3: 'richthofen' },
      story: 'The new Bristol is big, strong and has a gun in the back. Nobody is quite sure yet how to fly it in a fight. Five miles over the lines, red noses turn toward them.',
      past: 'On 5 April 1917 six Bristol Fighters met five Albatros D.IIIs led by Manfred von Richthofen. Only two Bristols came back.' },
    { id: 'scouts', name: 'New Scouts', date: 'June 1917', won: 56, allied: ['SE5', 'SE5'], central: ['AL5', 'AL5'], place: 'area', board: 'medium', fuel: 3,
      story: 'Both sides have fresh machines, still smelling of paint and dope. Two pairs meet at the same height on a perfect summer morning, each keen to find out what the other can do.' },
    { id: 'alone', name: 'One Against Three', date: 'September 1917', won: 74, allied: ['SE5', 'SE5', 'SE5'], central: ['DR1'], lead: 3, board: 'medium', fuel: 2, goal: { kind: 'hold', seat: 3, turns: 20 }, levels: { central: 'ace' },
      aces: { 3: 'voss' }, starts: [[4, 7, 0], [8, 1, 1], [8, 13, 5], [12, 7, 3]],
      story: 'Evening light, and a lone triplane with three S.E.5s closing from every side. Its pilot could still dive for home. The triplane turns to fight.',
      past: 'On 23 September 1917 Werner Voss, alone in a Fokker Triplane, held off a group of British aces for about eight minutes before he fell.' },
    { id: 'circle', name: 'The Turning Circle', date: 'October 1917', won: 47, allied: ['CAM', 'CAM', 'CAM'], central: ['DR1', 'DR1', 'DR1'], place: 'area', board: 'large', fuel: 3,
      story: 'No two fighters turn harder, and none are quicker to punish a clumsy hand. Whoever flies straight for too long loses.' },
    { id: 'bounced', name: 'Bounced', date: 'November 1917', won: 24, allied: ['CAM', 'CAM', 'CAM'], central: ['PF3', 'PF3', 'PF3'], board: 'medium', fuel: 2,
      starts: [[9, 7, 3], [11, 5, 3], [11, 9, 3], [13, 7, 3], [15, 5, 3], [15, 9, 3]],
      story: 'The patrol is over and the Camels are heading home, thinking about breakfast. Nobody has looked back for a while. Behind them, silver Pfalzes are sliding into place.' },
    { id: 'home', name: 'Over the Home Field', date: 'April 1918', won: 44, allied: ['N28', 'N28'], central: ['PF3', 'AL5'], place: 'area', board: 'medium', fuel: 3, aces: { 0: 'campbell' },
      story: 'The alarm bell rings and two American pilots run for their Nieuports. The enemy is already over the airfield, and the whole squadron is standing outside to watch.',
      past: 'On 14 April 1918 Douglas Campbell and Alan Winslow of the 94th Aero Squadron shot down two German fighters above their own airfield near Toul.' },
    { id: 'photos', name: 'Photographs by Noon', date: 'July 1918', won: 46, allied: ['S13', 'S13', 'S13'], central: ['HAL', 'AL5', 'AL5', 'AL5'], lead: 3, place: 'area', board: 'large', fuel: 2, goal: { kind: 'photo', seat: 3, spots: [[9, 5], [9, 13]] },
      story: 'Headquarters wants pictures of the new trenches before lunch. The Halberstadt has the camera, and three tired Albatroses for company. Three fast SPADs have other ideas.' },
    { id: 'way', name: 'The Long Way Home', date: 'October 1918', won: 16, allied: ['SNI'], central: ['DV7', 'DV7', 'DV7'], board: 'large', fuel: 2, goal: { kind: 'home', seat: 0 }, levels: { allied: 'ace' },
      aces: { 0: 'barker' }, starts: [[22, 9, 3], [13, 6, 0], [13, 12, 0], [27, 9, 3]],
      story: 'The Snipe has stayed too long on the wrong side of the lines. Two Fokkers sit between it and home, and a third is coming up behind.',
      past: 'On 27 October 1918 William Barker, alone in a Sopwith Snipe, fought his way through a large formation of Fokker D.VIIs and lived.' },
    { id: 'last', name: 'The Last Patrol', date: 'November 1918', won: 33, allied: ['SNI', 'SE5', 'S13', 'CAM', 'SE5'], central: ['DV7', 'SS4', 'P12', 'DV7', 'SS3'], place: 'area', board: 'huge', fuel: 3,
      story: 'Everyone has heard the rumors that it is nearly over. Nobody wants to be the last to fall. Ten of the best fighters ever built meet under a gray sky, and nobody turns away.' },
  ];
  const get = (id) => LIST.find(s => s.id === id) || null;
  const types = (s) => [...s.allied, ...s.central];
  const MONTHS = 'January February March April May June July August September October November December'.split(' ');
  const when = (s) => { const [m, y] = s.date.split(' '); return `${y}-${String(MONTHS.indexOf(m) + 1).padStart(2, '0')}`; }; // '1917-09'
  const SIZES = ['small', 'medium', 'large', 'huge'];
  // The difficulty level only sets the rules here. Levels.shift changes the enemy pilots, once the real aces have their seats.
  // A setup for newGame. seat is the plane you fly, or null for computer pilots only. skill replaces every computer pilot's level.
  // as is the ace the player flies as: null for the scenario's own, '' for nobody.
  // On a bigger map than the scenario's own, fixed starts and marks move toward the middle. Rows move by twos, which keeps the hexes lined up.
  function setup(s, seat = 0, { rules = 'advanced', fuel = s.fuel, board = s.board, skill = null, level = 'veteran', place = s.place || 'exact', as = null } = {}) {
    const from = B.BOARDS[s.board], to = B.BOARDS[board], dc = Math.floor((to.w - from.w) / 2), dr = 2 * Math.floor((to.h - from.h) / 4), hex = (c, r) => [c + dc - Math.floor((r + dr) / 2), r + dr];
    const mine = seat === null ? null : seat < s.allied.length ? 'allied' : 'central', asked = rules; if (mine) rules = Lv.rules(level, rules);
    return { scenario: s.id, level, asked, rules, fuel, board, place, ...(s.goal ? { goal: { ...s.goal, ...(s.goal.spots ? { spots: s.goal.spots.map(p => hex(...p)) } : {}) } } : {}), planes: types(s).map((type, i) => {
      const side = i < s.allied.length ? 'allied' : 'central', ace = (s.aces || {})[i], st = place === 'exact' && s.starts && s.starts[i], at = st && hex(st[0], st[1]);
      return { type, side, ...(st ? { at: { q: at[0], r: at[1], h: st[2] } } : {}),
        pilot: { ...(i === seat ? { id: 'me', name: 'You', kind: 'human' } : { kind: 'ai', level: skill || (ace ? 'ace' : (s.levels || {})[side] || 'veteran') }), ...(i === seat && as !== null ? as ? { pick: as } : {} : ace ? { pick: ace } : {}) } };
    }) };
  }
  // The map sizes a scenario can use. Its own is the smallest when planes start on fixed hexes or have marks to reach.
  const boards = (s) => SIZES.slice(s.starts || s.goal ? SIZES.indexOf(s.board) : s.allied.length > 1 ? 1 : 0);
  // The ways planes can start. A plane that has to get home always starts where the story puts it.
  const places = (s) => s.goal && s.goal.kind === 'home' ? ['exact'] : s.goal && s.goal.kind === 'photo' ? ['exact', 'area'] : ['exact', 'area', 'free'];
  // The goal in words for the plane in one seat. planes needs type and side for each seat.
  function goalText(goal, planes, seat) {
    if (!goal) return 'Be the last side with planes in the air.';
    const p = planes[goal.seat], name = 'the ' + B.P[p.type].name, edge = p.side === 'allied' ? 'west' : 'east', mine = goal.seat === seat, ours = planes[seat].side === p.side, n = goal.spots && goal.spots.length;
    if (goal.kind === 'hold') return mine ? `Stay in the fight to the end of turn ${goal.turns}, or shoot down every enemy.` : ours ? `Keep ${name} flying to the end of turn ${goal.turns}.` : `Shoot down ${name} by the end of turn ${goal.turns}.`;
    if (goal.kind === 'home') return mine ? `Get home over the ${edge} edge, or shoot down every enemy.` : ours ? `Get ${name} home over the ${edge} edge.` : `Shoot down ${name} before it gets home over the ${edge} edge.`;
    return mine ? `Fly over or right beside the ${n} camera marks, then get home over the ${edge} edge.` : ours ? `Protect ${name} while it photographs the ${n} camera marks and flies home over the ${edge} edge.` : `Shoot down ${name} before it photographs the ${n} camera marks and gets home over the ${edge} edge.`;
  }
  // How hard the side in this seat has it, going by the test fights.
  function chances(s, seat) {
    const w = seat < s.allied.length ? s.won : 100 - s.won;
    return w >= 60 ? 'In your favor' : w >= 40 ? 'Even fight' : w >= 20 ? 'Hard' : 'Very hard';
  }
  return { LIST, get, types, when, setup, chances, boards, places, goalText };
})();
if (typeof module !== 'undefined') module.exports = Scenarios;
