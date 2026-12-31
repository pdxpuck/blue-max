'use strict';
// The campaign: one pilot through a war that goes on around them. No page code here, so it runs in node too.
// c is the whole campaign as plain data, saved as it is. Days count from 1 January 1917; months are '1917-01'.
// roster holds every pilot on both sides, real aces and invented ones alike:
//   { id, name, side, service, squad, level, style, status, back, kills, since, ace?, end?, sorties }
//   status: away (not at the front yet), fit, hospital, prison, dead. back: the day they return, or null if they won't.
// level is the difficulty for the next mission (see levels.js), easiest the easiest one flown so far, or null before the first.
//   since: the day they came to the front. end: the day they died. medals: [{ id, day }], an id again is a bar, palm or oak leaf.
// offer: { squad, day, by }, another squadron asking for the player. tally: the player's squadron this month.
// me is the id of the player's pilot, flying the id of whoever the player flies now (a stand-in while me is out).
// Real pilots' fates are left to chance, but planes keep to the months they served.
const Campaign = (() => {
  const node = typeof BM === 'undefined', B = node ? require('./engine.js') : BM, A = node ? require('./aces.js') : Aces, N = node ? require('./names.js') : Names, P = node ? require('./planes.js') : PLANES, L = node ? require('./levels.js') : Levels;
  const ZERO = Date.UTC(1917, 0, 1), END = 679; // 11 November 1918
  const MONTHS = 'January February March April May June July August September October November December'.split(' ');
  const month = (day) => new Date(ZERO + day * 864e5).toISOString().slice(0, 7);
  const dayOf = (m) => Math.round((Date.UTC(+m.slice(0, 4), +m.slice(5) - 1, 1) - ZERO) / 864e5);
  const say = (day) => { const d = new Date(ZERO + day * 864e5); return `${d.getUTCDate()} ${MONTHS[d.getUTCMonth()]} ${d.getUTCFullYear()}`; };
  // Squadrons: the types they flew, each from a month on. Real units; the months are close, not exact (see NOTES.md).
  // group: a well-known name several squadrons shared. note: a line about the squadron for the page.
  // name can change with time. to is the last month, next where their people go then. open: a new player can join.
  const sq = (service, name, planes, more = {}) => ({ service, names: Array.isArray(name) ? name : [[name, '1917-01']], planes: planes.split(' ').map(x => x.split('@')), open: true, ...more });
  const SQUADS = {
    b60: sq('british', '60 Squadron', 'N17@1917-01 SE5@1917-07'), b40: sq('british', '40 Squadron', 'N17@1917-01 SE5@1917-10'), b56: sq('british', '56 Squadron', 'SE5@1917-04'),
    n1: sq('british', [['1 Naval Squadron', '1917-01'], ['201 Squadron', '1918-04']], 'TRI@1917-02 CAM@1918-01'), n8: sq('british', [['8 Naval Squadron', '1917-01'], ['208 Squadron', '1918-04']], 'TRI@1917-02 CAM@1917-08'),
    n10: sq('british', [['10 Naval Squadron', '1917-01'], ['210 Squadron', '1918-04']], 'TRI@1917-04 CAM@1917-09'), n3: sq('british', [['3 Naval Squadron', '1917-01'], ['203 Squadron', '1918-04']], 'CAM@1917-07'),
    b48: sq('british', '48 Squadron', 'F2B@1917-04'), b11: sq('british', '11 Squadron', 'F2B@1917-06'), b28: sq('british', '28 Squadron', 'CAM@1917-09', { to: '1917-10', next: 'italy', open: false }),
    b43: sq('british', '43 Squadron', 'CAM@1917-10 SNI@1918-09'), b46: sq('british', '46 Squadron', 'CAM@1917-11'), b4a: sq('british', '4 Squadron, Australian Flying Corps', 'CAM@1918-01 SNI@1918-10'),
    b74: sq('british', '74 Squadron', 'SE5@1918-03'), b85: sq('british', '85 Squadron', 'SE5@1918-05'), italy: sq('british', 'the Italian front', 'CAM@1917-11', { open: false, far: true }),
    f3: sq('french', 'Escadrille 3', 'SP7@1917-01 S13@1917-10', { group: 'the Storks', note: 'Georges Guynemer\'s squadron, and one of the four that made up the Storks. Each painted its own flying stork on its planes.' }), f65: sq('french', 'Escadrille 65', 'N17@1917-01 SP7@1917-08 S13@1918-01'), f103: sq('french', 'Escadrille 103', 'SP7@1917-01 S13@1917-12', { group: 'the Storks', note: 'Ren\u00e9 Fonck\'s squadron from April 1917, and one of the four that made up the Storks. Each painted its own flying stork on its planes.' }),
    f124: sq('french', 'Lafayette Escadrille', 'N17@1917-01 SP7@1917-07', { to: '1918-03', next: 'a94', open: false }),
    a94: sq('american', '94th Aero Squadron', 'N28@1918-04 S13@1918-07'), a27: sq('american', '27th Aero Squadron', 'N28@1918-06 S13@1918-08'),
    j2: sq('german', 'Jasta 2 Boelcke', 'AL3@1917-01 AL5@1917-08 DR1@1918-01 DV7@1918-06'), j4: sq('german', 'Jasta 4', 'AL3@1917-01 AL5@1917-07 DR1@1918-02 DV7@1918-05'), j5: sq('german', 'Jasta 5', 'AL3@1917-01 AL5@1917-07 DR1@1918-03 DV7@1918-06'),
    j7: sq('german', 'Jasta 7', 'AL3@1917-01 AL5@1917-08 PF3@1918-01 DV7@1918-06'), j10: sq('german', 'Jasta 10', 'AL3@1917-01 PF3@1917-09 DR1@1918-03 DV7@1918-05'), j11: sq('german', 'Jasta 11', 'AL3@1917-01 AL5@1917-07 DR1@1917-12 DV7@1918-05'),
    j12: sq('german', 'Jasta 12', 'AL3@1917-01 AL5@1917-08 DR1@1918-02 DV7@1918-06'), j15: sq('german', 'Jasta 15', 'AL3@1917-01 AL5@1917-08 DR1@1918-03 DV7@1918-05'), j18: sq('german', 'Jasta 18', 'AL3@1917-01 AL5@1917-07 PF3@1917-11 DV7@1918-05'),
    j22: sq('german', 'Jasta 22', 'AL3@1917-01 AL5@1917-08 DV7@1918-06 SS4@1918-09'), j23: sq('german', 'Jasta 23', 'AL3@1917-01 AL5@1917-08 PF3@1918-02 DV7@1918-07'), j27: sq('german', 'Jasta 27', 'AL3@1917-02 AL5@1917-08 DR1@1918-04 DV7@1918-06'),
    j35: sq('german', [['Jasta 34', '1917-01'], ['Jasta 35', '1918-06']], 'AL3@1917-03 AL5@1917-08 PF3@1917-12 P12@1918-07'), j37: sq('german', 'Jasta 37', 'AL3@1917-03 AL5@1917-08 DV7@1918-07'), j40: sq('german', 'Jasta 40', 'AL5@1917-08 PF3@1918-01 DV7@1918-06'),
    s15: sq('german', [['Schutzstaffel 15', '1917-01'], ['Schlachtstaffel 15', '1918-03']], 'HAL@1917-08'),
  };
  // Where each ace's units sit in the table above. Wing leaders fly with one of their squadrons.
  const UNIT = { '13 Naval Squadron': 'n3', '66 Squadron': 'italy', '139 Squadron': 'italy', 'Jasta 14': 'j18', 'Jasta 26': 'j27', 'Jasta 29': 'j11', 'Jasta 34': 'j35', 'Jasta 77': 'j35', 'Jagdgeschwader I': 'j11', 'Schlachtstaffel 15': 's15' };
  for (const [id, s] of Object.entries(SQUADS)) for (const [n] of s.names) UNIT[n] = id;
  const WING = { tutschek: 'j12', berthold: 'j15' };
  const unitOf = (a, name) => name === 'Jagdgeschwader II' ? WING[a.id] : name === '28 Squadron' ? 'b28' : UNIT[name];
  const LEVELS = ['rookie', 'veteran', 'ace'], side = (service) => service === 'german' ? 'central' : 'allied';
  const last = (list, m) => list.filter(([, from]) => from <= m).pop();
  const active = (id, m) => { const s = SQUADS[id]; return s.planes[0][1] <= m && (!s.to || s.to >= m); };
  const squadName = (id, m) => (last(SQUADS[id].names, m) || SQUADS[id].names[0])[0];
  const squadType = (id, m) => (last(SQUADS[id].planes, m) || SQUADS[id].planes[0])[0];
  // What a pilot flies that month: an ace's own plane where the record has one, otherwise the squadron's.
  function planeOf(e, m) {
    const a = A.get(e.ace), own = a ? Object.entries(a.planes).filter(([, x]) => x.from <= m && x.to >= m).sort((x, y) => x[1].from < y[1].from ? 1 : -1)[0] : null;
    return own ? own[0] : squadType(e.squad, m);
  }
  const dice = (c) => { const d = B.dice(c.rng), wrap = { next: () => { const x = d.next(); c.rng = d.state(); return x; } }; wrap.n = (k) => Math.floor(wrap.next() * k); wrap.pick = (l) => l[wrap.n(l.length)]; wrap.die = () => 1 + wrap.n(6); return wrap; };
  const get = (c, id) => c.roster.find(e => e.id === id) || null, me = (c) => get(c, c.me), flying = (c) => get(c, c.flying);
  const news = (c, text, hot = false) => { c.news.unshift({ day: c.day, text, ...(hot ? { hot } : {}) }); c.news.length = Math.min(c.news.length, 60); };
  const famous = (c, e) => !!e.ace || e.kills >= 5 || (me(c) && e.squad === me(c).squad);

  // ---------- Medals ----------
  // Who gave what, and for about how many victories. Real awards weren't automatic; the numbers follow known cases (see NOTES.md).
  // more: what a second one is called. top: news on both sides of the lines. ribbon: stripes from left to right.
  const MEDALS = {
    ek2: { of: 'german', name: 'Iron Cross, 2nd Class', shape: 'cross', metal: '#2b2b2b', ribbon: ['#222', '#eee', '#222', '#eee', '#222'] }, ek1: { of: 'german', name: 'Iron Cross, 1st Class', shape: 'cross', metal: '#2b2b2b', ribbon: null },
    hoh: { of: 'german', name: 'House Order of Hohenzollern', shape: 'cross', metal: '#e9e4d4', ribbon: ['#eee', '#222', '#eee', '#222', '#eee'] }, max: { of: 'german', name: 'Pour le M\u00e9rite, the Blue Max', top: true, shape: 'malta', metal: '#2f62b5', ribbon: ['#c9c9c9', '#222', '#222', '#222', '#c9c9c9'] },
    mc: { of: 'british', name: 'Military Cross', more: 'bar', shape: 'cross', metal: '#c9ccd0', ribbon: ['#eee', '#5b3a86', '#eee'] }, dsc: { of: 'british', name: 'Distinguished Service Cross', more: 'bar', shape: 'cross', metal: '#c9ccd0', ribbon: ['#24365f', '#eee', '#24365f'] },
    dfc: { of: 'british', name: 'Distinguished Flying Cross', more: 'bar', shape: 'cross', metal: '#c9ccd0', ribbon: ['#eee', '#6a4a9a', '#eee', '#6a4a9a', '#eee'] }, dso: { of: 'british', name: 'Distinguished Service Order', more: 'bar', shape: 'cross', metal: '#e9e4d4', ribbon: ['#24365f', '#b3262e', '#b3262e', '#b3262e', '#24365f'] },
    vc: { of: 'british', name: 'Victoria Cross', top: true, shape: 'cross', metal: '#7d5a3a', ribbon: ['#8c1f35'] },
    cdg: { of: 'french', name: 'Croix de guerre', more: 'palm', shape: 'cross', metal: '#a5763f', ribbon: ['#3c7a4a', '#b3262e', '#3c7a4a', '#b3262e', '#3c7a4a'] }, leg: { of: 'french', name: 'Legion of Honor, Knight', shape: 'star', metal: '#e9e4d4', ribbon: ['#c02a30'] }, off: { of: 'french', name: 'Legion of Honor, Officer', top: true, shape: 'star', metal: '#d8b24a', ribbon: ['#c02a30'] },
    usc: { of: 'american', name: 'Distinguished Service Cross', more: 'oak leaf cluster', shape: 'cross', metal: '#a5763f', ribbon: ['#b3262e', '#eee', '#24365f', '#24365f', '#24365f', '#eee', '#b3262e'] }, moh: { of: 'american', name: 'Medal of Honor', top: true, shape: 'star', metal: '#d8b24a', ribbon: ['#8fb4dd'] },
  };
  // The first British cross depends on the service and the date: naval squadrons before the Royal Air Force, then the flying cross.
  const cross = (e, m) => m >= '1918-06' ? 'dfc' : m < '1918-04' && /Naval/.test(squadName(e.squad, m)) ? 'dsc' : 'mc';
  const STEPS = {
    german: [[1, 'ek2'], [4, 'ek1'], [12, 'hoh'], [(m) => m < '1917-04' ? 16 : m < '1918-04' ? 20 : m < '1918-08' ? 25 : 30, 'max']], british: [[5, cross], [12, cross], [20, 'dso'], [30, 'dso'], [50, 'vc']],
    french: [[1, 'cdg'], [5, 'cdg'], [10, 'leg'], [30, 'off']], american: [[2, 'usc'], [5, 'usc'], [9, 'usc'], [20, 'moh']],
  };
  // The next medal of a pilot's own country, as { need, id }, or null when there are none left.
  function award(e, m) { const s = STEPS[e.service][(e.medals || []).filter(x => MEDALS[x.id].of === e.service).length]; return s ? { need: typeof s[0] === 'function' ? s[0](m) : s[0], id: typeof s[1] === 'function' ? s[1](e, m) : s[1] } : null; }
  const medalName = (id, again) => { const x = MEDALS[id]; return again ? `${x.more[0] === 'o' ? 'an' : 'a'} ${x.more} to the ${x.name}` : `the ${x.name}`; };
  function honor(c, e) {
    const w = award(e, month(c.day)); if (!w || e.kills < w.need) return null; const again = (e.medals = e.medals || []).some(x => x.id === w.id), text = medalName(w.id, again); e.medals.push({ id: w.id, day: c.day });
    if (e.id === c.me) news(c, `You have been awarded ${text}.`, true); else if (MEDALS[w.id].top || (me(c) && e.squad === me(c).squad && w.need >= 5)) news(c, `${e.name} was awarded ${text}.`, !!MEDALS[w.id].top); return text;
  }
  // Every victory goes through here. Returns the medal it brought, if any.
  function credit(c, e, n = 1) { if (!n) return null; e.kills += n; if (c.tally && me(c) && e.squad === me(c).squad) c.tally.won += n; return honor(c, e); }
  const lost = (c, e) => { if (c.tally && me(c) && e.squad === me(c).squad) c.tally.lost++; };

  // ---------- People ----------
  // Invented pilots never share a surname while there are any left; after that an initial tells them apart.
  function recruit(c, d, squad, level) {
    const service = SQUADS[squad].service, L = N.LISTS[service], free = L.names.filter(n => !c.used.includes(n)); let name;
    if (free.length) { name = d.pick(free); c.used.push(name); } else name = `${d.pick('ABCDEFGHJKLMNOPRSTW'.split(''))}. ${d.pick(L.names)}`;
    const e = { id: 'p' + c.nextId++, name: `${d.pick(L.ranks)} ${name}`, side: side(service), service, squad, level: level || (d.next() < .35 ? 'veteran' : 'rookie'), style: d.pick(['aggressive', 'balanced', 'cautious']), status: 'fit', back: null, kills: 0, since: c.day, sorties: 0 };
    c.roster.push(e); return e;
  }
  const FULL = 6; // pilots in a squadron, aces included
  const strength = (c, id) => c.roster.filter(e => e.squad === id && (e.status === 'fit' || e.status === 'hospital') && e.id !== c.me).length;
  function fill(c, d) { const m = month(c.day); for (const id in SQUADS) if (active(id, m) && !SQUADS[id].far) while (strength(c, id) < FULL) recruit(c, d, id); }
  // The first of a month: moves, new planes, and which enemy squadrons are opposite the player.
  function turnMonth(c, d, quiet) {
    const m = month(c.day), before = month(c.day - 1);
    for (const e of c.roster) {
      if (e.status === 'dead') continue;
      const a = A.get(e.ace), u = a && e.id !== c.me && a.units.filter(([, from]) => from <= m).pop(), to = u && unitOf(a, u[0]);
      if (to && to !== e.squad && active(to, m) && u[1] === m) { e.squad = to; if (!quiet && e.status === 'fit') news(c, `${e.name} moved to ${squadName(to, m)}.`); }
      const s = SQUADS[e.squad]; if (s.to && s.to < m) {
        if (!s.next || (s.next === 'italy' && !e.ace)) { e.gone = true; continue; }
        e.squad = s.next; e.service = SQUADS[s.next].service; if (e.id === c.me) news(c, `You were transferred to the ${squadName(s.next, m)}.`, true);
      }
    }
    c.roster = c.roster.filter(e => !e.gone && !(e.status === 'dead' && !e.ace && e.kills < 5 && e.id !== c.me && c.day - e.end > 60));
    fill(c, d);
    const mine = me(c); if (!mine) return;
    if (!quiet && c.tally && c.tally.won + c.tally.lost) news(c, `${MONTHS[+before.slice(5) - 1]} for your squadron: ${c.tally.won || 'no'} ${c.tally.won === 1 ? 'victory' : 'victories'}, ${c.tally.lost || 'no'} ${c.tally.lost === 1 ? 'pilot' : 'pilots'} shot down.`);
    c.tally = { won: 0, lost: 0 };
    const top = leaders(c)[0]; if (!quiet && top.kills && c.top !== top.id) news(c, top.id === c.me ? `Nobody on either side has more victories than you: ${top.kills}.` : `${top.name} now has the most victories on either side: ${top.kills}.`, top.id === c.me); c.top = top.id;
    if (c.day && squadType(mine.squad, m) !== squadType(mine.squad, before) && !quiet) news(c, `New planes for your squadron: the ${P[squadType(mine.squad, m)].name}.`, true);
    face(c, d);
  }
  function face(c, d) {
    const mine = me(c), m = month(c.day), foes = Object.keys(SQUADS).filter(id => active(id, m) && !SQUADS[id].far && side(SQUADS[id].service) !== mine.side), l = [];
    // A squadron stays opposite for a while, so rivalries can grow.
    for (const id of c.facing || []) if (foes.includes(id) && d.next() < .6) l.push(id);
    while (l.length < Math.min(3, foes.length)) { const id = d.pick(foes); if (!l.includes(id)) l.push(id); } c.facing = l;
  }

  // ---------- The war elsewhere ----------
  // What the papers were full of. Real events with their real dates; only the pilots' own fates are left to chance.
  const WAR = [['1917-02-01', 'Germany says its submarines will sink any ship near Britain without warning.'], ['1917-03-15', 'The Tsar of Russia has given up the throne.'], ['1917-04-06', 'The United States has declared war on Germany.'],
    ['1917-04-09', 'The Battle of Arras opens in the snow, and Canadian troops storm Vimy Ridge.'], ['1917-04-16', 'A great French attack on the Aisne begins.'], ['1917-06-07', 'Huge mines blow the top off Messines Ridge. They say the bang was heard in London.'],
    ['1917-06-24', 'Four Jastas are joined into one large wing that moves up and down the front by train.'], ['1917-07-31', 'The Third Battle of Ypres begins. So does the rain.'], ['1917-10-24', 'The Italian front breaks at Caporetto.'], ['1917-11-07', 'The Bolsheviks have seized power in Petrograd.'],
    ['1917-11-20', 'Hundreds of British tanks roll through the wire at Cambrai.'], ['1918-03-03', 'Russia has signed a peace and is out of the war.'], ['1918-03-21', 'The great German spring offensive breaks through in the fog.'], ['1918-04-01', 'The Royal Flying Corps and the Royal Naval Air Service are now one: the Royal Air Force.'],
    ['1918-05-27', 'German troops cross the Aisne and head for the Marne.'], ['1918-07-18', 'The French and Americans strike back on the Marne.'], ['1918-08-08', 'Tanks and infantry break the line at Amiens. The Germans call it their black day.'], ['1918-09-12', 'The Americans attack at Saint-Mihiel, with nearly 1,500 planes overhead.'],
    ['1918-09-29', 'The Hindenburg Line has been broken.'], ['1918-10-30', 'Turkey is out of the war.'], ['1918-11-09', 'The Kaiser has given up his throne.']].map(([t, x]) => [Math.round((Date.parse(t + 'T00:00:00Z') - ZERO) / 864e5), x]);
  // How often a pilot scores or falls on a day, away from the player's own fights.
  const scores = (e) => e.ace ? .012 + A.get(e.ace).kills * .0011 : { rookie: .003, veteran: .010, ace: .025 }[e.level];
  const falls = (e) => ({ rookie: .0045, veteran: .0026, ace: .0016 })[e.level];
  // How a downed pilot fares when nobody watched. Kinder than the player's own rolls would be over so many days.
  function lose(c, d, e, by) {
    const r = d.next(), who = by ? ` by ${by.name}` : ''; if (by) credit(c, by); lost(c, e);
    if (r < .4) { die(c, e); if (famous(c, e)) news(c, `${e.name} was shot down and killed${who}.`, !!e.ace); }
    else if (r < .72) { out(c, d, e, 'hospital', 20 + d.n(70)); if (famous(c, e)) news(c, `${e.name} was shot down${who} and is in hospital.`); }
    else if (r < .88) { jail(c, d, e, 15); if (famous(c, e)) news(c, `${e.name} was shot down${who} and taken prisoner.`, !!e.ace); }
    else if (famous(c, e)) news(c, `${e.name} was shot down${who}, but walked away unhurt.`);
  }
  function die(c, e) { e.status = 'dead'; e.back = null; e.end = c.day; }
  function out(c, d, e, status, days) { e.status = status; e.back = c.day + days; }
  // A prisoner gets one chance a month, one in odds, to escape. Most wait for the end of the war.
  function jail(c, d, e, odds) { e.status = 'prison'; e.back = null; for (let t = c.day + 15 + d.n(20); t < END; t += 30) if (d.n(odds) === 0) { e.back = t; break; } }
  const rate = (e) => { const k = e.kills; return k === 10 || (k && k % 20 === 0); };
  function grow(e, c) { if (e.ace || e.id === c.me) return; if (e.level === 'rookie' && (e.kills >= 2 || c.day - e.since > 75)) e.level = 'veteran'; if (e.level === 'veteran' && e.kills >= 8) e.level = 'ace'; }
  function pass(c, d, days, quiet) {
    for (let k = 0; k < days && c.day < END; k++) {
      c.day++; if (!quiet) for (const [day, text] of WAR) if (day === c.day) news(c, text); if (new Date(ZERO + c.day * 864e5).getUTCDate() === 1) turnMonth(c, d, quiet);
      const m = month(c.day);
      for (const e of c.roster) if (e.back !== null && e.back <= c.day) {
        const was = e.status; e.status = 'fit'; e.back = null; if (e.id === c.me) { if (was === 'prison') news(c, 'You escaped and made it back to your own lines.', true); else news(c, 'The doctors say you are fit to fly again.', true); if (c.flying !== c.me) c.flying = c.me; }
        else if (was === 'away') { e.since = c.day; if (e.ace && !quiet) news(c, `${e.name} has joined ${squadName(e.squad, m)}.`); } else if (e.ace) news(c, was === 'prison' ? `${e.name} has escaped from prison camp.` : `${e.name} is out of hospital and flying again.`);
      }
      const busy = (e) => e.id === c.me || e.id === c.flying;
      for (const e of c.roster) {
        if (e.status !== 'fit' || busy(e)) continue;
        if (d.next() < scores(e)) { credit(c, e); grow(e, c); if (famous(c, e) && rate(e)) news(c, `${e.name} has reached ${e.kills} victories.`); } else grow(e, c);
        if (d.next() < falls(e)) { const l = c.roster.filter(x => x.side !== e.side && x.status === 'fit' && !busy(x)); let t = d.next() * l.reduce((n, x) => n + scores(x), 0); lose(c, d, e, SQUADS[e.squad].far ? null : l.find(x => (t -= scores(x)) <= 0)); }
      }
    }
    if (c.day >= END && !c.over) { c.over = me(c).status === 'dead' ? 'dead' : 'peace'; c.mission = null; news(c, 'The Armistice is signed. The war is over.', true); }
  }

  // ---------- Starting ----------
  const STARTS = {
    british: { name: 'Britain', starts: ['1917-01', '1917-09', '1918-04'] }, french: { name: 'France', starts: ['1917-01', '1917-09', '1918-04'] }, german: { name: 'Germany', starts: ['1917-01', '1917-09', '1918-04'] },
    american: { name: 'United States', starts: ['1917-01', '1918-04'] },
  };
  // The squadrons a new pilot can join. Americans in 1917 fly for France in the Lafayette Escadrille.
  function choices(service, m) {
    if (service === 'american' && m < '1918-04') return ['f124'];
    return Object.keys(SQUADS).filter(id => SQUADS[id].service === service && SQUADS[id].open && active(id, m) && !(service === 'german' && id === 's15'));
  }
  // Real aces in a squadron that month, for the page where you choose.
  const acesIn = (id, m) => A.LIST.filter(a => !a.foeOnly && a.units.some(([n, f, t]) => unitOf(a, n) === id && f <= m && t >= m)).map(a => a.name);
  function start({ name, service, from, squad, seed, level }) {
    const c = { v: 1, level: L.of(level), easiest: null, rng: seed >>> 0, day: 0, me: null, flying: null, roster: [], used: [], nextId: 1, news: [], facing: [], mission: null, count: 0, log: [], after: null, over: null }, d = dice(c);
    for (const a of A.LIST) {
      if (a.foeOnly && side(service) === side(a.service)) continue; // Göring is only ever an enemy
      const [u, f] = a.units[0], squad0 = unitOf(a, u), first = [f, SQUADS[squad0].planes[0][1]].sort().pop(), day = dayOf(first);
      c.roster.push({ id: 'a-' + a.id, name: a.name, side: side(a.service), service: a.service, squad: squad0, level: 'ace', style: a.style, status: day > 0 ? 'away' : 'fit', back: day > 0 ? day + d.n(25) : null, kills: 0, since: 0, ace: a.id, sorties: 0 });
    }
    fill(c, d); pass(c, d, dayOf(from), true); c.news = []; // the war so far, so the others have a history when you arrive
    enlist(c, name, squad); return c;
  }
  // The player's own pilot, new to the front. Also used after a death, to carry on in the same war.
  function enlist(c, name, squad) {
    const d = dice(c), s = SQUADS[squad], e = { id: 'me' + c.nextId++, name, side: side(s.service), service: s.service, squad, level: 'rookie', style: 'balanced', status: 'fit', back: null, kills: 0, since: c.day, you: true, sorties: 0 };
    c.roster.push(e); c.me = c.flying = e.id; c.over = null; c.after = null; c.log = []; c.offer = null; c.tally = { won: 0, lost: 0 }; c.top = leaders(c)[0].id; c.facing = []; face(c, d);
    news(c, `${name} has joined ${squadName(squad, month(c.day))}.`, true); pass(c, d, 1 + d.n(4)); plan(c); return c;
  }

  // ---------- Missions ----------
  const hex = (col, r) => [col - Math.floor(r / 2), r];
  const KINDS = {
    hunt: ['Free Hunt', ['No orders today beyond finding trouble. You cross the lines looking for somebody else who had the same idea.', 'The sky is clear and the major is in a good mood. Go and see what is up there.', 'Just a small group today, high and quiet. The other side does the same thing.']],
    patrol: ['Line Patrol', ['Up and down the lines until the fuel runs low, or until company arrives. Company arrives.', 'The infantry has asked for a clear sky over the trenches. Somebody has to go and clear it.', 'The usual patrol at the usual hour. The other side has noticed the hour too.']],
    dawn: ['Big Push', ['Something large is starting on the ground, and every plane that can fly is in the air.', 'The guns have been going since midnight. Both sides want the sky over this one stretch of mud.']],
    escort: ['Escort the Camera', ['Headquarters needs pictures of the trenches behind the enemy line. The two-seater takes them, and you make sure it comes back.', 'The camera plane is slow and everybody will want it. Stay close.']],
    intercept: ['Stop the Camera', ['A two-seater with a camera has crossed the lines with friends around it. Those pictures must not get home.', 'The observers have reported a photo plane on its way in. It won\'t be alone.']],
  };
  // How likely a mission is to be against each enemy squadron: those opposite the player come first.
  function odds(c) {
    const m = month(c.day), mine = me(c), l = Object.keys(SQUADS).filter(id => active(id, m) && !SQUADS[id].far && id !== 's15' && side(SQUADS[id].service) !== mine.side), w = l.map(id => c.facing.includes(id) ? 8 : 1), sum = w.reduce((a, b) => a + b, 0);
    return Object.fromEntries(l.map((id, i) => [id, w[i] / sum]));
  }
  // The chance, about, of meeting this enemy in your next mission.
  function meet(c, e) { const o = odds(c)[e.squad]; return e.status === 'fit' && o ? o * Math.min(1, 2.8 / Math.max(1, c.roster.filter(x => x.squad === e.squad && x.status === 'fit').length)) : 0; }
  // foe: a newcomer meets fewer aces than there are. Friends come in the usual mix.
  function draw(c, d, squad, n, not = [], foe = false) {
    const l = () => c.roster.filter(e => e.squad === squad && e.status === 'fit' && !not.includes(e.id) && e.id !== c.me && e.id !== c.flying); while (l().length < n) recruit(c, d, squad);
    const pool = l(), out = [], w = (e) => foe ? L.weight(c.level, e.level) : 1;
    while (out.length < n) { let t = d.next() * pool.reduce((s, e) => s + w(e), 0); const i = pool.findIndex(e => (t -= w(e)) <= 0); out.push(...pool.splice(Math.max(0, i), 1)); } return out.map(e => e.id);
  }
  function plan(c) {
    const from = { rng: c.rng, last: c.last, count: c.count }, d = dice(c), m = month(c.day), me0 = flying(c), foeSide = me0.side === 'allied' ? 'central' : 'allied';
    const o = odds(c); let t = d.next(), foe = Object.keys(o).find(id => (t -= o[id]) <= 0) || Object.keys(o)[0];
    const cam = { allied: active('b48', m) && me0.service !== 'french' ? 'b48' : null, central: active('s15', m) ? 's15' : null };
    const list = ['hunt', 'hunt', 'patrol', 'patrol', 'patrol', 'patrol', 'dawn', ...(cam[me0.side] ? ['escort'] : []), ...(cam[foeSide] ? ['intercept'] : [])], kind = d.pick(list.filter(k => k !== (c.last || '') || k === 'patrol'));
    let n = { hunt: 1 + d.n(2), patrol: 2 + d.n(2), dawn: 4 + d.n(2), escort: 3, intercept: 3 }[kind], e = n + (kind === 'patrol' ? d.pick([0, 0, 0, 1, -1]) : 0);
    e = L.foes(c.level, e, n, me0.sorties < 6); if (kind === 'intercept') e = Math.max(e, 2);
    const mates = draw(c, d, me0.squad, kind === 'escort' ? n - 2 : n - 1), foes = draw(c, d, foe, kind === 'intercept' ? e - 1 : e, [], true);
    const camera = kind === 'escort' ? draw(c, d, cam[me0.side], 1, mates) : kind === 'intercept' ? draw(c, d, cam[foeSide], 1, foes) : [];
    const ours = [c.flying, ...mates, ...(kind === 'escort' ? camera : [])], theirs = [...foes, ...(kind === 'intercept' ? camera : [])];
    const flat = me0.side === 'allied' ? [...ours, ...theirs] : [...theirs, ...ours], camSeat = camera.length ? flat.indexOf(camera[0]) : -1;
    const camAllied = camera.length && get(c, camera[0]).side === 'allied', [title, texts] = KINDS[kind];
    c.last = kind; c.count++;
    c.mission = { n: c.count, from, day: c.day, kind, title, text: d.pick(texts), foe, planes: flat.map(id => ({ id, type: id === camera[0] ? P[planeOf(get(c, id), m)].obs ? planeOf(get(c, id), m) : squadType(get(c, id).squad, m) : planeOf(get(c, id), m) })),
      board: camera.length ? 'large' : n + e <= 2 ? 'small' : n + e <= 7 ? 'medium' : 'large', fuel: 2, seed: d.n(4294967295), ...(camera.length ? { goal: { kind: 'photo', seat: camSeat, spots: (camAllied ? [[19, 5], [19, 13]] : [[9, 5], [9, 13]]).map(p => hex(...p)) } } : {}) };
    return c.mission;
  }
  // Changes the difficulty. The mission waiting is planned again from the same dice, so it is the same kind of mission and nobody
  // can shop for a better one. A mission already in the air keeps its own level; the page doesn't offer the choice then.
  function setLevel(c, level) {
    if (L.of(level) !== level || level === c.level) return false; c.level = level; const f = c.mission && c.mission.from;
    if (f) { c.rng = f.rng; c.last = f.last; c.count = f.count; plan(c); } return true;
  }
  // The fight for the next mission, ready for newGame. Everybody is named already, so nothing is dealt out later.
  function setup(c, rules = 'advanced') {
    const x = c.mission, mine = flying(c).side; rules = L.rules(c.level, rules);
    return { scenario: null, rules, fuel: x.fuel, board: x.board, place: 'area', seed: x.seed, ...(x.goal ? { goal: x.goal } : {}), campaign: { n: x.n, flying: c.flying, level: L.of(c.level) }, brief: { name: x.title, date: say(x.day), story: x.text },
      planes: x.planes.map(({ id, type }) => { const e = get(c, id), human = id === c.flying, ace = A.plane(e.ace, type) ? { ace: e.ace } : {};
        return { type, side: e.side, pilot: { id, name: human ? 'You' : e.name, kind: human ? 'human' : 'ai', ...(human ? {} : { level: e.side === mine ? e.level : L.foe(c.level, e.level), style: e.style }), fixed: true, ...ace } }; }) };
  }

  // ---------- After a fight ----------
  // What happens to a pilot, going by how their plane ended up. One roll of a die decides; the text says what it was.
  // West of the middle of the map is Allied ground, east of it is German.
  function fate(p, W, burned, d, level) {
    const col = p.q + Math.floor(p.r / 2), own = p.side === 'allied' ? col < W / 2 : col >= W / 2, glide = p.engine <= 0 || p.fuel <= 0, r = d.die(), roll = (t) => `${t} (rolled ${r})`;
    if (p.out === 'exploded') return { end: 'dead', text: 'The fuel tank exploded. Nobody could have survived it.' };
    if (p.out === 'pilot') return { end: 'dead', text: 'Hit at the controls and killed.' };
    if (p.out === 'shot') {
      const need = L.crash(level, burned);
      if (r < need) return { end: 'dead', text: roll(`Killed in the crash. ${need} or more was needed to live`) };
      if (!own) return { end: 'prison', text: roll('Crawled out of the wreck on the enemy side of the lines and was captured') };
      return r === 6 ? { end: 'fit', text: roll('Crashed on friendly ground and walked away') } : { end: 'hospital', days: 21 + d.n(64), text: roll('Pulled from the wreck badly hurt, on friendly ground') };
    }
    if (glide && p.out !== 'home') {
      if (p.out === 'wrong' || !own) return r >= 5 ? { end: 'fit', text: roll('Came down behind the enemy lines, hid, and slipped back across at night') } : { end: 'prison', text: roll('Glided down behind the enemy lines and was captured') };
      return r === 1 ? { end: 'hospital', days: 7 + d.n(21), text: roll('Glided down on friendly ground, but hit a ditch') } : { end: 'fit', text: roll('Glided down safely on friendly ground') };
    }
    if (p.wounded && r <= 3) return { end: 'hospital', days: 6 + d.n(12), text: roll('Got the plane home with a bullet wound that needs rest') };
    return { end: 'fit', text: '' };
  }
  // Takes a finished fight into the campaign: kills, fates, news, then on to the next mission. Does nothing if it isn't this mission's fight.
  function finish(c, setup, game, history) {
    if (!c.mission || !game.over || !setup.campaign || setup.campaign.n !== c.mission.n) return false;
    const d = dice(c), fell = history.flatMap(r => r.log.filter(l => l.end)), hot = [], me0 = flying(c), x = c.mission, mine = game.planes.find(p => p.pilot.id === me0.id); c.day = Math.max(c.day, x.day);
    let own = null, medal = null;
    for (const p of game.planes) {
      const e = get(c, p.pilot.id); if (!e || e.status !== 'fit') continue; const end = fell.find(l => l.seat === p.seat), f = fate(p, game.board.w, !!(end && end.burned), d, p === mine ? setup.campaign.level : 'veteran'), by = end && end.by && end.by.length ? game.planes[end.by[0]] : null;
      const got = credit(c, e, p.kills); if (p === mine) medal = got; e.sorties++; grow(e, c); if (p.out && f.end !== 'fit') lost(c, e);
      if (f.end === 'dead') die(c, e); else if (f.end === 'hospital') out(c, d, e, 'hospital', f.days); else if (f.end === 'prison') jail(c, d, e, e.id === c.me ? 3 : 15);
      if (p === mine) own = f; else if (f.end !== 'fit') {
        const how = { dead: 'was killed in', hospital: 'is in hospital after', prison: 'was taken prisoner after' }[f.end], t = `${e.name} ${how} your fight${by === mine ? '. You shot them down' : ''}.`; hot.push(t); if (famous(c, e)) news(c, t, !!e.ace);
      }
    }
    const won = game.over.side === null ? null : game.over.side === me0.side, stand = me0.id !== c.me;
    c.after = { title: x.title, day: x.day, won, kills: mine.kills, score: mine.score, fate: own, others: hot, as: stand ? me0.name : null, turns: game.turn - 1, medal };
    c.log.push({ n: x.n, day: x.day, kind: x.kind, type: mine.type, won, kills: mine.kills, score: mine.score, end: own.end, ...(stand ? { as: me0.name } : {}) });
    c.easiest = c.easiest ? L.easier(c.easiest, setup.campaign.level) : L.of(setup.campaign.level); c.mission = null;
    if (own.end === 'dead') { news(c, `${me0.name} was killed in action.`, true); if (stand) c.flying = c.me; else { c.over = 'dead'; return true; } }
    else if (own.end !== 'fit' && stand) c.flying = c.me;
    if (me(c).status === 'fit' || c.flying !== c.me) { next(c); invite(c); }
    return true;
  }
  // On to the next mission, some days later. Flying goes slower in winter.
  function next(c) {
    const d = dice(c), winter = [11, 0, 1].includes(new Date(ZERO + c.day * 864e5).getUTCMonth()); c.mission = null; pass(c, d, 4 + d.n(winter ? 9 : 6)); if (!c.over && flying(c).status === 'fit') plan(c);
    else if (!c.over && c.flying !== c.me) c.flying = c.me;
  }
  // ---------- Transfer offers ----------
  // Other squadrons hear about a good pilot. The more victories, the more often, and the ones with real aces wait for a real score.
  const names = (c, id) => c.roster.filter(e => e.squad === id && e.ace && e.status === 'fit');
  function invite(c) {
    const e = me(c), m = month(c.day); if (c.over || c.offer || e.status !== 'fit' || c.flying !== c.me || !SQUADS[e.squad].open || e.kills < 3 || e.sorties < 5 || c.day - (c.asked || 0) < 45) return;
    const l = choices(e.service, m).filter(id => id !== e.squad && (e.kills >= 8 || !names(c, id).length)); if (!l.length) return;
    const d = dice(c); if (d.next() > Math.min(.5, .12 + e.kills * .02)) return;
    const w = l.map(id => 1 + (e.kills >= 8 ? names(c, id).length * 2 : 0)); let t = d.next() * w.reduce((a, b) => a + b, 0); const squad = l.find((id, i) => (t -= w[i]) <= 0) || l[0], a = names(c, squad).sort((x, y) => y.kills - x.kills)[0];
    c.offer = { squad, day: c.day, by: a ? a.id : null }; c.asked = c.day; news(c, `${squadName(squad, m)[0].toUpperCase() + squadName(squad, m).slice(1)} would like you to join them.`, true);
  }
  // Yes moves you at once, with a new mission from your new field. No costs nothing.
  function answer(c, yes) {
    const o = c.offer, e = me(c); if (!o) return false; c.offer = null; if (!yes || !active(o.squad, month(c.day)) || e.status !== 'fit' || c.over) return false;
    e.squad = o.squad; c.tally = { won: 0, lost: 0 }; c.after = null; news(c, `You have joined ${squadName(o.squad, month(c.day))}.`, true); plan(c); return true;
  }
  // Leaves this mission to the others.
  const rest = (c) => { c.after = null; next(c); };
  // While hurt or captured: jump to the day you are back, or fly on as a squadron mate. Their kills stay theirs.
  function wait(c) { const e = me(c), d = dice(c); c.after = null; c.mission = null; c.flying = c.me; pass(c, d, (e.back === null ? END : e.back) - c.day); if (!c.over) plan(c); }
  const mates = (c) => c.roster.filter(e => e.squad === me(c).squad && e.status === 'fit' && e.id !== c.me);
  function standIn(c, id) { if (me(c).status === 'fit' || !mates(c).some(e => e.id === id)) return false; c.flying = id; c.after = null; plan(c); return true; }

  // ---------- Lists for the page ----------
  const perMonth = (c, e) => e.kills / Math.max(1, ((e.status === 'dead' ? e.end : c.day) - e.since) / 30.4);
  const leaders = (c) => c.roster.filter(e => e.status !== 'away').sort((a, b) => b.kills - a.kills || perMonth(c, b) - perMonth(c, a) || (a.id < b.id ? -1 : 1));
  // A campaign read from storage, or null if it isn't one we can use.
  // One from before medals (1.0) gets those its pilots had earned by then.
  function upgrade(c) {
    if (!(c && c.v === 1 && Array.isArray(c.roster) && get(c, c.me) && c.roster.every(e => SQUADS[e.squad]))) return null;
    if (!c.level) { c.level = 'veteran'; c.easiest = c.log.length ? 'veteran' : null; } // from before there were levels
    if (!c.tally) { const was = c.news; c.news = []; for (const e of c.roster) while (honor(c, e)); c.news = was; c.tally = { won: 0, lost: 0 }; c.offer = null; c.top = leaders(c)[0].id; } return c;
  }
  return { SQUADS, STARTS, KINDS, END, month, dayOf, say, choices, acesIn, squadName, squadType, active, planeOf, start, enlist, plan, setup, finish, fate, rest, wait, mates, standIn, get, me, flying, meet, odds, perMonth, leaders, upgrade, MEDALS, award, credit, medalName, answer, names, setLevel };
})();
if (typeof module !== 'undefined') module.exports = Campaign;
