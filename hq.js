'use strict';
// The campaign's headquarters page, as text for the page. It only reads the campaign; ui.js handles the buttons.
const HQ = (() => {
  const C = Campaign, esc = (t) => String(t).replace(/[<>&"]/g, (x) => ({ '<': '&lt;', '>': '&gt;', '&': '&amp;', '"': '&quot;' }[x]));
  const plural = (n, w) => `${n} ${w}${n === 1 ? '' : 's'}`, name = (t) => t[0].toUpperCase() + t.slice(1), wins = (n) => n === 1 ? '1 victory' : `${n} victories`;
  const opt = (l, sel) => l.map(([k, t]) => `<option value="${k}"${k === sel ? ' selected' : ''}>${esc(t)}</option>`).join('');
  const NATION = { british: 'British', french: 'French', american: 'American', german: 'German' };
  const monthName = (m) => C.say(C.dayOf(m)).replace(/^\d+ /, '');

  // ---------- A new pilot ----------
  // f holds the choices so far: { name, service, from, squad, rules }. again: joining the war already under way after a death.
  function form(f, RULES, picture, again) {
    const now = again ? C.month(again.day) : f.from, squads = C.choices(f.service, now), type = C.squadType(f.squad, now), aces = C.acesIn(f.squad, now).filter(n => !again || again.roster.some(e => e.name === n && e.status === 'fit'));
    const start = (m) => `${monthName(m)}${f.service === 'american' ? m < '1918' ? ', flying for France' : ', with the first U.S. squadrons' : { '1917-01': ', the whole story', '1917-09': '', '1918-04': ', the last months' }[m]}`;
    return `<section id="recruit"><h2>${again ? 'A new pilot reports for duty' : 'Start a campaign'}</h2><p>${again ? `The war goes on. It is ${C.say(again.day)}, and everything that happened so far still stands.` : 'One pilot, one war. You fly mission after mission until the Armistice on 11 November 1918, or until your luck runs out. Everybody else is flying too, and the real aces take their chances like you do.'}</p>
      <div class="picks"><label>Your pilot's name<input data-new="name" maxlength="28" value="${esc(f.name)}" autocomplete="off"></label>
      <label>You fly for<select data-new="service">${opt(Object.entries(C.STARTS).filter(([k]) => !again || C.choices(k, now).some(id => C.active(id, now))).map(([k, s]) => [k, s.name]), f.service)}</select></label>
      ${again ? '' : `<label>The campaign starts in<select data-new="from">${opt(C.STARTS[f.service].starts.map(m => [m, start(m)]), f.from)}</select></label>`}
      <label>Squadron<select data-new="squad">${opt(squads.map(id => [id, `${name(C.squadName(id, now))}${C.SQUADS[id].group ? ` of ${C.SQUADS[id].group}` : ''}, ${PLANES[C.squadType(id, now)].name}`]), f.squad)}</select></label>
      <label>Difficulty<select data-new="level">${opt(Levels.ORDER.map(k => [k, Levels.LIST[k].name]), f.level)}</select></label>
      <label>Rules<select data-new="rules">${opt(Object.entries(RULES), f.rules)}</select></label></div>
      <p class="hint"><b>${Levels.LIST[f.level].name}:</b> ${Levels.LIST[f.level].text} You can change this between missions.</p>
      <p class="hint">A dead pilot stays dead. You can break off a fight by leaving over your own edge of the map: you keep your points and get home.</p>
      <div class="joins">${picture(type, C.SQUADS[f.squad].service === 'german' ? 'central' : 'allied')}<p><b>${name(C.squadName(f.squad, now))}</b> flies the ${PLANES[type].name}. ${C.SQUADS[f.squad].note ? C.SQUADS[f.squad].note + ' ' : ''}${aces.length ? `You would fly beside ${aces.length > 1 ? aces.slice(0, -1).join(', ') + ' and ' + aces[aces.length - 1] : aces[0]}.` : 'No real aces fly there yet.'}${f.service === 'american' && now < '1918-04' ? ' In April 1918 you move to the 94th Aero Squadron.' : ''}</p></div>
      <div class="go"><button class="main" data-hq="${again ? 'enlist' : 'start'}">${again ? 'Report for duty' : 'Start the campaign'}</button></div></section>`;
  }

  // ---------- Medals ----------
  // Small drawings: a ribbon and a cross or star. count: how many of the same one.
  function medal(id, small) {
    const x = C.MEDALS[id], r = x.ribbon || [], w = 16 / (r.length || 1), at = (n, a, b) => Array.from({ length: n * 2 }, (_, k) => { const t = Math.PI * k / n - Math.PI / 2, q = k % 2 ? b : a; return `${(20 + q * Math.cos(t)).toFixed(1)},${(34 + q * Math.sin(t)).toFixed(1)}`; }).join(' ');
    const arm = x.shape === 'malta' ? 'M20 34L14 20L20 23L26 20Z' : 'M18 34Q18 26 13 21H27Q22 26 22 34Z';
    const body = x.shape === 'star' ? `<polygon points="${at(5, 14, 6)}" fill="${x.metal}" stroke="#0008"/>` : `<g fill="${x.metal}" stroke="${x.shape === 'malta' ? '#d8b24a' : '#cfd2d4'}" stroke-width="1">${[0, 90, 180, 270].map(t => `<path d="${arm}" transform="rotate(${t} 20 34)"/>`).join('')}</g><circle cx="20" cy="34" r="2.6" fill="${x.metal}"/>`;
    return `<svg viewBox="4 0 32 50" width="${small ? 13 : 38}" height="${small ? 20 : 59}" aria-hidden="true">${r.map((k, i) => `<rect x="${(12 + i * w).toFixed(2)}" y="1" width="${(w + .1).toFixed(2)}" height="19" fill="${k}"/>`).join('')}${body}</svg>`;
  }
  function medals(c, e) {
    const l = e.medals || [], ids = [...new Set(l.map(x => x.id))], next = C.award(e, C.month(c.day)), plus = (id) => { const x = C.MEDALS[id], n = l.filter(q => q.id === id).length - 1; return n ? ` with ${n > 1 ? n + ' ' + x.more + 's' : (x.more[0] === 'o' ? 'an ' : 'a ') + x.more}` : ''; };
    return `<h3>Medals</h3>${ids.length ? `<ul class="medals">${ids.map(id => `<li>${medal(id)}<span>${C.MEDALS[id].name}${plus(id)}<small>${C.say(l.filter(q => q.id === id).pop().day)}</small></span></li>`).join('')}</ul>` : ''}${next && !c.over && e.status !== 'dead' ? `<p class="hint">${ids.length ? 'Next' : 'None yet. The first'}: ${C.medalName(next.id, ids.includes(next.id))}, ${next.need > e.kills ? `at ${wins(next.need)}` : 'with your next victory'}.</p>` : ''}`;
  }
  // Another squadron would like to have you.
  function offer(c) {
    const o = c.offer; if (!o || c.over || C.me(c).status !== 'fit' || c.flying !== c.me) return ''; const m = C.month(c.day), l = C.names(c, o.squad), by = l.find(e => e.id === o.by);
    return `<section class="offer"><h2>An offer from ${esc(C.squadName(o.squad, m))}</h2><p>${by ? `${esc(by.name)} has heard of you, and asks if you would like to change squadrons.` : 'They have heard of you, and they have a bunk free.'} They fly the ${PLANES[C.squadType(o.squad, m)].name}${l.length ? `, and you would fly beside ${l.map(e => `${esc(e.name)} (${wins(e.kills)})`).join(' and ')}` : ''}. Your own squadron flies the ${PLANES[C.squadType(C.me(c).squad, m)].name}.${C.SQUADS[o.squad].note ? ' ' + C.SQUADS[o.squad].note : ''}</p>
      <div class="go"><button data-hq="stay">Stay where I am</button><button class="main" data-hq="join">Join them</button></div></section>`;
  }

  // ---------- Headquarters ----------
  const STATUS = { fit: 'Flying', hospital: 'In hospital', prison: 'Prisoner', dead: 'Killed', away: 'Not here yet' };
  function mission(c, inFlight) {
    const m = c.mission, mine = C.me(c), fly = C.flying(c), stand = c.flying !== c.me;
    if (c.over) {
      const l = C.leaders(c), at = l.indexOf(mine) + 1;
      return `<section class="next"><h2>${c.over === 'dead' ? `${esc(mine.name)}, killed in action` : 'The war is over'}</h2><p>${c.over === 'dead' ? `${C.say(mine.end)}.` : mine.status === 'prison' ? 'The Armistice opens the gates of the prison camp, and you go home.' : 'The guns stop on 11 November 1918, and you are still here to hear it.'} ${wins(mine.kills)} in ${plural(mine.sorties, 'mission')}, number ${at} among all pilots on both sides.</p>
        <div class="go">${c.over === 'dead' && c.day < C.END - 14 ? '<button class="main" data-hq="again">Carry on with a new pilot</button>' : ''}<button data-hq="fresh">Start a new campaign</button></div></section>`;
    }
    if (mine.status !== 'fit' && !stand) {
      const h = mine.status === 'hospital', l = C.mates(c).sort((a, b) => b.kills - a.kills);
      return `<section class="next"><h2>${h ? 'In hospital' : 'Prisoner of war'}</h2><p>${h ? `The doctors expect to let you go on ${C.say(mine.back)}.` : 'You are watching the guards. Each month there is one chance in three of getting away.'} The war doesn't wait: the others keep scoring.</p>
        <div class="go"><button class="main" data-hq="wait">${h ? 'Skip to that day' : 'Wait for a chance to escape'}</button></div>
        ${l.length ? `<p>Or fly as somebody in your squadron until then. What they shoot down counts for them.</p><div class="stand"><label>Fly as<select id="standIn">${l.map(e => `<option value="${e.id}">${esc(e.name)}, ${e.kills ? wins(e.kills) : 'no victories yet'}</option>`).join('')}</select></label><button data-hq="stand">Fly as this pilot</button></div>` : ''}</section>`;
    }
    const at = m.planes.findIndex(p => p.id === c.flying), side = fly.side, ours = m.planes.filter(p => C.get(c, p.id).side === side && p.id !== c.flying), theirs = m.planes.filter(p => C.get(c, p.id).side !== side);
    const goal = Scenarios.goalText(m.goal, m.planes.map(p => ({ type: p.type, side: C.get(c, p.id).side })), at), mates = ours.map(p => `${esc(C.get(c, p.id).name)} (${PLANES[p.type].name})`);
    return `<section class="next"><p class="when">${C.say(m.day)}, mission ${m.n}${stand ? `, flying as ${esc(fly.name)}` : ''}</p><h2>${m.title}</h2><p>${m.text}</p>
      <p><b>You fly</b> the ${PLANES[m.planes[at].type].name}${mates.length ? ` with ${mates.length > 1 ? mates.slice(0, -1).join(', ') + ' and ' + mates[mates.length - 1] : mates[0]}` : ', alone'}.<br><b>Expect</b> ${plural(theirs.length, 'enemy plane')}, most likely from ${C.squadName(m.foe, C.month(m.day))}.<br><b>Goal:</b> ${goal}</p>
      ${inFlight ? '' : `<div class="level"><label>Difficulty<select id="level">${opt(Levels.ORDER.map(k => [k, Levels.LIST[k].name]), Levels.of(c.level))}</select></label><p class="hint">${Levels.LIST[Levels.of(c.level)].text}</p></div>`}
      <div class="go">${inFlight ? '' : `<button data-hq="rest" data-tip="Your squadron flies without you, and the calendar moves on">Sit this one out</button>${stand ? '<button data-hq="wait">Stop, and wait for my own pilot</button>' : ''}`}<button class="main" data-hq="fly">${inFlight ? 'Continue this mission' : 'Take off'}</button></div></section>`;
  }
  function after(c) {
    const a = c.after; if (!a) return ''; const you = a.as ? esc(a.as) : 'You';
    return `<section class="after"><h2>${a.title}, ${C.say(a.day)}</h2><p>${a.won === null ? 'It ended in a draw' : a.won ? 'Your side won' : 'The enemy won'} after ${plural(a.turns, 'turn')}. ${you} shot down ${a.kills || 'nobody'}${a.kills ? ` ${a.kills > 1 ? 'planes' : 'plane'}` : ''} and scored ${plural(a.score, 'point')}.</p>
      ${a.fate.text ? `<p class="fate ${a.fate.end}"><b>What happened to ${a.as ? esc(a.as) : 'you'}:</b> ${a.fate.text}.</p>`.replace('..', '.') : `<p>${you} landed safely.</p>`}${a.medal ? `<p class="fate"><b>${you} ${a.as ? 'was' : 'were'} awarded ${a.medal}.</b></p>` : ''}${a.others.length ? `<ul>${a.others.map(t => `<li>${esc(t)}</li>`).join('')}</ul>` : ''}</section>`;
  }
  const news = (c) => `<section class="news"><h2>News from the front</h2>${c.news.length ? `<ul>${c.news.slice(0, 14).map(n => `<li${n.hot ? ' class="hot"' : ''}><small>${C.say(n.day).replace(/ \d+$/, '')}</small><span>${esc(n.text)}</span></li>`).join('')}</ul>` : '<p>Quiet, for once.</p>'}</section>`;
  function pilot(c, picture) {
    const e = C.me(c), m = C.month(c.day), type = C.squadType(e.squad, m), log = c.log.filter(x => !x.as);
    return `<section class="mine"><h2>${esc(e.name)}</h2><div class="joins">${picture(type, e.side)}<p>${name(C.squadName(e.squad, m))}, ${NATION[e.service]}<br>${wins(e.kills)} in ${plural(e.sorties, 'mission')}<br>${C.perMonth(c, e).toFixed(1)} victories a month<br>${c.easiest ? `Easiest level flown: ${Levels.LIST[c.easiest].name}<br>` : ''}${STATUS[e.status]}${e.status === 'hospital' ? ` until ${C.say(e.back)}` : ''}</p></div>
      ${medals(c, e)}${log.length ? `<details><summary>Logbook</summary><ol reversed>${log.slice().reverse().map(x => `<li>${C.say(x.day)}: ${C.KINDS[x.kind][0]}, ${PLANES[x.type].name}, ${x.won === null ? 'draw' : x.won ? 'won' : 'lost'}${x.kills ? `, ${wins(x.kills)}` : ''}${x.end === 'fit' ? '' : `, ${{ hospital: 'wounded', prison: 'captured', dead: 'killed' }[x.end]}`}</li>`).join('')}</ol></details>` : ''}</section>`;
  }
  const chance = (p) => p >= .08 ? 'High' : p >= .03 ? 'Fair' : p > 0 ? 'Low' : 'None';
  // tab: top (both sides), allied, central. all: every pilot instead of the first ones.
  function lists(c, tab, all) {
    const mine = C.me(c), whole = C.leaders(c), l = tab === 'top' ? whole : whole.filter(e => e.side === tab), foe = tab !== 'top' && tab !== mine.side, cut = all ? l : l.slice(0, tab === 'top' ? 15 : 25), m = C.month(c.day); if (!cut.includes(mine) && l.includes(mine)) cut.push(mine);
    const row = (e) => `<tr class="${e.id === c.me ? 'me ' : ''}${e.status}"><td>${l.indexOf(e) + 1}</td><td><b>${esc(e.name)}</b>${e.ace ? ' <span class="real" title="A real ace">★</span>' : ''}${(e.medals || []).filter(x => C.MEDALS[x.id].top).map(x => `<span class="honor" title="${C.MEDALS[x.id].name}">${medal(x.id, true)}</span>`).join('')}<small>${name(C.squadName(e.squad, m))}, ${tab === 'top' ? NATION[e.service] + ', ' : ''}${PLANES[C.planeOf(e, m)].name}</small></td><td>${e.kills}</td><td>${C.perMonth(c, e).toFixed(1)}</td><td>${STATUS[e.status]}${foe && e.status === 'fit' ? `<small>Chance to meet: ${chance(C.meet(c, e)).toLowerCase()}</small>` : e.status === 'dead' ? `<small>${C.say(e.end)}</small>` : ''}</td></tr>`;
    return `<section class="lists"><div class="tabs" role="group" aria-label="Pilot lists">${[['top', 'Leaderboard'], ['allied', 'Allied'], ['central', 'German']].map(([k, t]) => `<button data-tab="${k}" aria-pressed="${k === tab}">${t}</button>`).join('')}</div>
      <p class="hint">Victories since January 1917. A star marks a real ace.${foe ? ` Opposite you now: ${c.facing.map(id => C.squadName(id, m)).join(', ')}.` : ''}</p>
      <table><thead><tr><th></th><th>Pilot</th><th>Victories</th><th>A month</th><th>Status</th></tr></thead><tbody>${cut.map(row).join('')}</tbody></table>${cut.length < l.length || all ? `<button data-hq="all">${all ? 'Show fewer' : `Show all ${l.length}`}</button>` : ''}</section>`;
  }
  const page = (c, { inFlight, picture, tab, all }) => `<div class="cols"><div>${after(c)}${inFlight ? '' : offer(c)}${mission(c, inFlight)}${news(c)}</div><div>${pilot(c, picture)}${lists(c, tab, all)}${c.over ? '' : '<p class="quit"><button data-hq="fresh">Start over with a new campaign</button></p>'}</div></div>`;
  return { page, form };
})();
