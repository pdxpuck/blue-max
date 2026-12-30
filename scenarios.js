'use strict';
// Our own scenarios. Every word here is ours; "past" is the real event or fact behind the story, when there is one.
// allied and central list the planes, leader first. starts gives [column, row, heading] for each plane in that order, Allied
// first; without it both sides line up facing each other. levels sets a side's pilots when they aren't all veterans.
// lead is the plane offered to the player first, when it isn't the first one.
// won is how many of 100 test fights the Allied side won with computer pilots of those levels on every plane (tools/balance.js).
const Scenarios = (() => {
  const LIST = [
    { id: 'mirror', name: 'Mirror Image', date: 'January 1917', won: 51, allied: ['N17'], central: ['SS1'],
      story: 'Two little silver scouts slide out of the winter haze. For a moment each pilot takes the other for a friend. Then they see the markings.',
      past: 'The Siemens-Schuckert D.I was a close German copy of the Nieuport 17.' },
    { id: 'navy', name: 'Three Wings from the Sea', date: 'February 1917', won: 74, allied: ['TRI'], central: ['AL3'],
      story: 'The Navy has sent something new to the front, and it seems to have one wing too many. It climbs like a lark, but it carries only one gun. The Albatros has two.',
      past: 'Naval squadrons flew the Sopwith Triplane over the front from early 1917.' },
    { id: 'numbers', name: 'Safety in Numbers', date: 'March 1917', won: 52, allied: ['N17', 'N17', 'N17'], central: ['AL3', 'AL3'],
      story: 'Everyone in the squadron knows what twin guns do to a Nieuport. So nobody flies alone any more. Three of them cross the lines together, and two sharks come up to meet them.' },
    { id: 'first', name: 'First Patrol', date: 'April 1917', won: 59, allied: ['F2B', 'F2B', 'F2B'], central: ['AL3', 'AL3', 'AL3', 'AL3'],
      story: 'The new Bristol is big, strong and has a gun in the back. Nobody is quite sure yet how to fly it in a fight. Five miles over the lines, red noses turn toward them.',
      past: 'On 5 April 1917 six Bristol Fighters met five Albatros D.IIIs led by Manfred von Richthofen. Only two Bristols came back.' },
    { id: 'scouts', name: 'New Scouts', date: 'June 1917', won: 59, allied: ['SE5', 'SE5'], central: ['AL5', 'AL5'],
      story: 'Both sides have fresh machines, still smelling of paint and dope. Two pairs meet at the same height on a perfect summer morning, each keen to find out what the other can do.' },
    { id: 'alone', name: 'One Against Three', date: 'September 1917', won: 83, allied: ['SE5', 'SE5', 'SE5'], central: ['DR1'], lead: 3, board: 'medium', levels: { allied: 'rookie', central: 'ace' },
      starts: [[4, 7, 0], [8, 1, 1], [8, 13, 5], [12, 7, 3]],
      story: 'Evening light, and a lone triplane with three S.E.5s closing from every side. Its pilot could still dive for home. The triplane turns to fight.',
      past: 'On 23 September 1917 Werner Voss, alone in a Fokker Triplane, held off a group of British aces for about eight minutes before he fell.' },
    { id: 'circle', name: 'The Turning Circle', date: 'October 1917', won: 67, allied: ['CAM', 'CAM', 'CAM'], central: ['DR1', 'DR1', 'DR1'],
      story: 'No two fighters turn harder, and none are quicker to punish a clumsy hand. Whoever flies straight for too long loses.' },
    { id: 'bounced', name: 'Bounced', date: 'November 1917', won: 33, allied: ['CAM', 'CAM', 'CAM'], central: ['PF3', 'PF3', 'PF3'], board: 'medium',
      starts: [[9, 7, 3], [11, 5, 3], [11, 9, 3], [13, 7, 3], [15, 5, 3], [15, 9, 3]],
      story: 'The patrol is over and the Camels are heading home, thinking about breakfast. Nobody has looked back for a while. Behind them, silver Pfalzes are sliding into place.' },
    { id: 'home', name: 'Over the Home Field', date: 'April 1918', won: 41, allied: ['N28', 'N28'], central: ['PF3', 'AL5'],
      story: 'The alarm bell rings and two American pilots run for their Nieuports. The enemy is already over the airfield, and the whole squadron is standing outside to watch.',
      past: 'On 14 April 1918 Douglas Campbell and Alan Winslow of the 94th Aero Squadron shot down two German fighters above their own airfield near Toul.' },
    { id: 'photos', name: 'Photographs by Noon', date: 'July 1918', won: 44, allied: ['S13', 'S13', 'S13'], central: ['HAL', 'AL5', 'AL5'],
      story: 'Headquarters wants pictures of the new trenches before lunch. The Halberstadt has the camera and two tired Albatroses for company. Three fast SPADs have other ideas.' },
    { id: 'way', name: 'The Long Way Home', date: 'October 1918', won: 32, allied: ['SNI'], central: ['DV7', 'DV7', 'DV7'], board: 'medium', levels: { allied: 'ace' },
      starts: [[17, 7, 3], [8, 4, 0], [8, 10, 0], [22, 7, 3]],
      story: 'The Snipe has stayed too long on the wrong side of the lines. Two Fokkers sit between it and home, and a third is coming up behind.',
      past: 'On 27 October 1918 William Barker, alone in a Sopwith Snipe, fought his way through a large formation of Fokker D.VIIs and lived.' },
    { id: 'last', name: 'The Last Patrol', date: 'November 1918', won: 63, allied: ['SNI', 'SE5', 'S13', 'CAM', 'SE5'], central: ['DV7', 'SS4', 'P12', 'DV7', 'SS3'],
      story: 'Everyone has heard the rumors that it is nearly over. Nobody wants to be the last to fall. Ten of the best fighters ever built meet under a gray sky, and nobody turns away.' },
  ];
  const get = (id) => LIST.find(s => s.id === id) || null;
  const types = (s) => [...s.allied, ...s.central];
  // A setup for newGame. seat is the plane you fly, or null for computer pilots only. skill replaces every computer pilot's level.
  function setup(s, seat = 0, { rules = 'advanced', fuel = 1, skill = null } = {}) {
    return { scenario: s.id, rules, fuel, board: s.board, planes: types(s).map((type, i) => {
      const side = i < s.allied.length ? 'allied' : 'central', st = s.starts && s.starts[i];
      return { type, side, ...(st ? { at: { q: st[0] - Math.floor(st[1] / 2), r: st[1], h: st[2] } } : {}),
        pilot: i === seat ? { id: 'me', name: 'You', kind: 'human' } : { kind: 'ai', level: skill || (s.levels || {})[side] || 'veteran' } };
    }) };
  }
  // How hard the side in this seat has it, going by the test fights.
  function chances(s, seat) {
    const w = seat < s.allied.length ? s.won : 100 - s.won;
    return w >= 60 ? 'In your favor' : w >= 40 ? 'Even fight' : w >= 20 ? 'Hard' : 'Very hard';
  }
  return { LIST, get, types, setup, chances };
})();
if (typeof module !== 'undefined') module.exports = Scenarios;
