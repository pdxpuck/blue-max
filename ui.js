// Iron & Laurel: map, chart, cards, log and controls. The player sits in S.seat; every other plane is flown by the AI.
{
const $ = (id) => document.getElementById(id);
const U = 60, V = U * Math.sqrt(3) / 2, PAD = 62;
const still = matchMedia('(prefers-reduced-motion: reduce)');
const LOOK = { // upper wing, fuselage, tail
  F2B: ['#6d6a3c', '#5b5933', '#e9e2c8'], N17: ['#c9c6b4', '#b9b6a4', '#e8e4d4'], N28: ['#7f7a4a', '#8b6b45', '#d8d2ba'],
  SE5: ['#75673a', '#6a5d35', '#d9cfae'], CAM: ['#7a6236', '#8a4f33', '#e5dcc0'], SNI: ['#686a3e', '#5a5c36', '#ddd4b4'],
  TRI: ['#5f5230', '#33302a', '#d9cfae'], SP7: ['#cdb98a', '#c2ac7c', '#ece3c9'], S13: ['#a99461', '#8d7a4e', '#e2d6b2'],
  AL3: ['#6f7f58', '#c98f4e', '#c98f4e'], AL5: ['#7b6d8f', '#b9854a', '#f0ead8'], DR1: ['#7d7a4c', '#6b6a42', '#f3eee0'],
  DV7: ['#56708c', '#e9e4d4', '#e9e4d4'], HAL: ['#8a7f9c', '#6f7d62', '#d6cfb8'], PF3: ['#b9bfc2', '#a9b0b4', '#e6e6e0'],
  P12: ['#5f7f6c', '#a05a3c', '#e9e2cf'], SS1: ['#b8b196', '#a49d82', '#ded8c2'], SS3: ['#6c6f92', '#b8a26a', '#f0ead8'], SS4: ['#47536b', '#d8d4c8', '#c8321f'],
};
const LEVELS = { rookie: 'Rookie', veteran: 'Veteran', ace: 'Ace' };
const RULES = { simplified: 'Simplified: no tailing, open damage', standard: 'Standard: adds tailing, hidden damage', advanced: 'Advanced: adds special damage', nokills: 'Advanced, no instant kills' };
let full = { w: 1, h: 1 }, cam = null, mode = 'fit', camRaf = 0;
let S = null, ghost = null, busy = false, view = null, raf = 0;
const me = () => S.game.planes[S.seat], foes = () => S.game.planes.filter(p => p.side !== me().side), many = () => S.game.planes.length > 2;
const rel = (p) => p.seat === S.seat ? 'me' : p.side === me().side ? 'mate' : 'foe';
const who = (p) => p.seat === S.seat ? 'You' : p.pilot.name, whose = (p) => p.seat === S.seat ? 'Your' : p.pilot.name + "'s";
const list = (a) => a.length < 2 ? a.join('') : a.slice(0, -1).join(', ') + ' and ' + a[a.length - 1];
const isOpen = () => BM.open(S.game);
// Whether the player may read this plane's damage: their own always, others only when the rules show it.
const known = (p) => p.seat === S.seat || isOpen();
const fwd = (p) => known(p) ? p.fwd : BM.P[p.type].fwd; // a destroyed enemy gun stays a secret

// The moves the player may pick now. A tutorial lesson can narrow them down to one.
function myMoves() {
  if (S.placing) { const why = {}; for (const x of BM.chart(me())) why[x] = 'choose where you start first.'; return { ok: [], why, forced: null }; }
  const L = BM.legal(me()), c = lesson(); if (!c || c.free || S.game.over) return L; const why = {};
  for (const x of [...BM.chart(me()), ...L.ok]) if (x !== c.want) why[x] = L.why[x] || (c.want ? `This lesson asks for ${c.want}.` : 'read the lesson, then press Next.');
  return { ok: c.want ? [c.want] : [], why, forced: null };
}
const lesson = () => S && S.setup.tutorial ? Tutorial.CARDS[S.card] : null;

// ---------- Drawing ----------
const pos = (q, r) => { const [x, y] = BM.xy(q, r); return [PAD + (x + .5) * U, PAD + y * U + V * .67]; };
const hexPts = (x, y, s) => [0, 1, 2, 3, 4, 5].map(k => { const a = Math.PI / 6 + k * Math.PI / 3; return (x + s * Math.cos(a)).toFixed(1) + ',' + (y + s * Math.sin(a)).toFixed(1); }).join(' ');
const R = U / Math.sqrt(3);

// ace: the id of the real ace in this plane, whose colors replace the usual ones.
function sprite(type, side, ace) {
  const k = (Aces.plane(ace, type) || {}).paint || {}, L = LOOK[type], w = k.w || L[0], f = k.f || L[1], t = k.t || L[2], low = k.w && k.w === k.f ? k.w : k.f && !k.w ? L[1] : f, tri = type === 'DR1' || type === 'TRI', big = BM.P[type].obs ? 1.12 : 1;
  const span = 25 * big, badge = (y) => side === 'allied'
    ? `<circle cx="7" cy="${y}" r="4.4" fill="#26468c"/><circle cx="7" cy="${y}" r="3" fill="#f3eee0"/><circle cx="7" cy="${y}" r="1.5" fill="#c8321f"/>`
    : `<path d="M2.5 ${y}h9M7 ${y - 4.5}v9" stroke="#f3eee0" stroke-width="4.4"/><path d="M3 ${y}h8M7 ${y - 4}v8" stroke="#16181a" stroke-width="2.6"/>`;
  const wing = (x, s, c) => `<rect x="${x}" y="${-s}" width="10" height="${2 * s}" rx="4" fill="${c}"/>`;
  // Bands sit between the rear wing and the tail, a little wider than the fuselage so they show at map size.
  const n = (k.b || []).length, bw = n ? Math.min(4, 11 / n) : 0, bands = (k.b || []).map((c, i) => c ? `<rect x="${(-6 - (i + 1) * bw).toFixed(2)}" y="-3.6" width="${bw.toFixed(2)}" height="7.2" fill="${c}"/>` : '').join('');
  const m = (k.s || []).length, stripes = !m ? '' : m === 3 ? [-1, 1].map(d => k.s.map((c, i) => `<rect x="2.500" y="${d < 0 ? -span + 13.5 + i * 2 : span - 15.5 - i * 2}" width="9" height="2" fill="${c}"/>`).join('')).join('') : k.s.map((c, i) => `<rect x="2.500" y="${(-span + 2 + i * (2 * span - 4) / m).toFixed(1)}" width="9" height="${((2 * span - 4) / m).toFixed(1)}" fill="${c}"/>`).join('');
  return `${wing(-3, span - 3, low)}${tri ? wing(-7, span - 6, w) : ''}
  <path d="M17 -3.5 L17 3.5 L4 4.5 L-22 1.6 L-22 -1.6 L4 -4.5Z" fill="${f}"/>
  <path d="M-25 -9 q7 0 8 9 q-1 9 -8 9 q2 -9 0 -18Z" fill="${t}"/><path d="M-27 -1h9v2h-9z" fill="${k.t || w}"/>${bands}
  ${wing(2, span, w)}${stripes}<rect x="10" y="${-span + 2}" width="1.6" height="${2 * span - 4}" fill="#fff" opacity=".28"/>${badge(-span + 8)}${badge(span - 8)}
  <circle cx="-4" cy="0" r="2.6" fill="#2a221a"/>${BM.P[type].obs ? '<circle cx="-11" cy="0" r="2.4" fill="#2a221a"/>' : ''}
  <rect x="15" y="-4" width="5" height="8" rx="2" fill="${k.c || '#3a3a38'}"/>${k.c ? `<path d="M9.500 -4.100L15.500 -3.700V3.700L9.500 4.100Z" fill="${k.c}"/>` : ''}${k.face ? '<circle cx="17.500" cy="-2.200" r="1.300" fill="#fff"/><circle cx="17.500" cy="2.200" r="1.300" fill="#fff"/>' : ''}<ellipse cx="21" cy="0" rx="1.6" ry="13" fill="#fff" opacity=".38"/>`;
}
const shade = (type) => { const s = BM.P[type].obs ? 28 : 25; return `<path d="M-3 ${-s}h14v${2 * s}h-14zM-26 -8h7v16h-7zM-24 -2h42v4h-42z" fill="#20281a" opacity=".3"/>`; };

// A small hex diagram of one maneuver, nose up, as on the plane sheets.
const minis = {};
function mini(code) {
  if (minis[code]) return minis[code];
  const m = BM.move(code), f = BM.fly(0, 0, 0, code), up = ([q, r]) => { const [x, y] = BM.xy(q, r); return [y * 20, -x * 20]; };
  const pts = f.path.map(up), s = 20 / Math.sqrt(3);
  const hx = pts.map(([x, y]) => `<polygon points="${[0, 1, 2, 3, 4, 5].map(k => (x + s * Math.cos(k * Math.PI / 3)).toFixed(1) + ',' + (y + s * Math.sin(k * Math.PI / 3)).toFixed(1)).join(' ')}"/>`).join('');
  const [ex, ey] = pts[pts.length - 1], a = m.turn * 60;
  const xs = pts.map(p => p[0]), ys = pts.map(p => p[1]), x0 = Math.min(...xs) - 13, y0 = Math.min(...ys) - 12, w = Math.max(...xs) - x0 + 13, h = Math.max(...ys) - y0 + 12;
  const pad = Math.max(0, 40 - w) / 2;
  return minis[code] = `<svg viewBox="${x0 - pad} ${y0} ${w + 2 * pad} ${h}" aria-hidden="true"><g fill="none" stroke="currentColor" opacity=".5">${hx}</g><path d="M${pts.map(p => p.join(' ')).join('L')}" fill="none" stroke="currentColor" stroke-width="2.4"/><circle cx="${pts[0][0]}" cy="${pts[0][1]}" r="2.4" fill="currentColor"/><path transform="translate(${ex} ${ey}) rotate(${a})" d="M0 -9.5L5.5 -1.5H-5.5Z" fill="currentColor"/></svg>`;
}

// Farmland, drawn once. The same seed gives the same fields every time.
// quiet: flat, pale woods for the board, so nothing on the ground looks like smoke or a plane.
function land(b, quiet) {
  let sd = 41; const rnd = () => (sd = (sd * 16807) % 2147483647) / 2147483647;
  const W = PAD * 2 + (b.w + .5) * U, H = PAD * 2 + (b.h - 1) * V + V * 1.34, nx = 11, ny = 7, g = [];
  for (let j = 0; j <= ny; j++) g.push(Array.from({ length: nx + 1 }, (_, i) => [
    (i / nx) * (W + 80) - 40 + (rnd() - .5) * 62, (j / ny) * (H + 80) - 40 + (rnd() - .5) * 50]));
  const hue = ['#aab27f', '#b9b98a', '#9aa974', '#c4b98c', '#a3ad82', '#b0a87c', '#8f9f6d', '#beb594'];
  let o = '';
  for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) {
    const p = [g[j][i], g[j][i + 1], g[j + 1][i + 1], g[j + 1][i]], c = hue[Math.floor(rnd() * hue.length)];
    o += `<polygon points="${p.map(k => k.map(n => n.toFixed(0)).join()).join(' ')}" fill="${c}" stroke="#7f8d5f" stroke-width="2"/>`;
    if (rnd() < .4) for (let k = 1; k < 7; k++) { const l = (a, z) => [a[0] + (z[0] - a[0]) * k / 7, a[1] + (z[1] - a[1]) * k / 7].map(n => n.toFixed(0)).join(' '); o += `<path d="M${l(p[0], p[1])}L${l(p[3], p[2])}" stroke="#7d7a4e" opacity=".22" stroke-width="3"/>`; }
  }
  o += `<path d="M-20 ${H * .78}C${W * .2} ${H * .62} ${W * .3} ${H * .95} ${W * .52} ${H * .8}S${W * .8} ${H * .5} ${W + 20} ${H * .66}" fill="none" stroke="#7f9fa6" stroke-width="15"/><path d="M${W * .2} -20C${W * .26} ${H * .3} ${W * .14} ${H * .6} ${W * .3} ${H + 20}" fill="none" stroke="#d8cda6" stroke-width="6"/>`;
  let tr = `M${W * .53} -10`; for (let y = 8; y < H + 20; y += 18) tr += `L${W * .53 + (y % 36 ? 14 : 0) + Math.sin(y / 70) * 26} ${y}`;
  o += `<path d="${tr}" fill="none" stroke="#8a7650" stroke-width="13" opacity=".55"/><path d="${tr}" fill="none" stroke="#5c4a30" stroke-width="4"/>`;
  for (let k = 0; k < 9; k++) { const x = rnd() * W, y = rnd() * H; for (let n = 0; n < 13; n++) { const a = x + (rnd() - .5) * 110, c = y + (rnd() - .5) * 70, s = 5 + rnd() * 6; o += quiet ? `<path d="M${a.toFixed(0)} ${(c - s).toFixed(0)}l${(s * .8).toFixed(1)} ${(s * 1.7).toFixed(1)}h${(-s * 1.6).toFixed(1)}z" fill="#8a9a66"/>` : `<circle cx="${(a + 3).toFixed(0)}" cy="${(c + 4).toFixed(0)}" r="${s.toFixed(1)}" fill="#4c5a38"/><circle cx="${a.toFixed(0)}" cy="${c.toFixed(0)}" r="${s.toFixed(1)}" fill="#6d8050"/>`; } }
  let hx = '';
  for (let r = 0; r < b.h; r++) for (let c = 0; c < b.w; c++) { const [x, y] = pos(c - Math.floor(r / 2), r); hx += `<polygon points="${hexPts(x, y, R)}"/>`; }
  const side = (c, k) => { let d = ''; for (let r = 0; r < b.h; r++) { const [x, y] = pos(c - Math.floor(r / 2), r); d += (r ? 'L' : 'M') + `${x + k * U / 2} ${y - R / 2}L${x + k * U / 2} ${y + R / 2}`; } return d; };
  const wst = side(0, -1), est = side(b.w - 1, 1);
  o += `<rect x="-900" y="-900" width="${W + 1800}" height="${H + 1800}" fill="#e6e2c4" opacity="${quiet ? .46 : .34}"/><g fill="none" stroke="#5d6647" stroke-width="1.3" opacity=".6">${hx}</g>
  <g fill="none" stroke-width="9"><path d="${wst}" stroke="#f3eee0"/><path d="${wst}" stroke="#26468c" stroke-dasharray="17 34"/><path d="${wst}" stroke="#c8321f" stroke-dasharray="17 34" stroke-dashoffset="-34"/><path d="${est}" stroke="#e8b93a"/><path d="${est}" stroke="#16181a" stroke-dasharray="17 17"/></g>`;
  return { W, H, o };
}
function layMap() {
  const l = land(S.game.board, true);
  full = { w: l.W, h: l.H };
  $('map').innerHTML = `<g>${l.o}</g><g id="marks"></g><g id="over"></g><g id="air"></g><g id="fx"></g><g id="spot"></g>`;
}

const COLOR = { me: '#1f5fa8', mate: '#2f7f86', foe: '#a32716' }, GLOW = { me: '#dcecfb', mate: '#d8f0ee', foe: '#fbe3dc' };
// The hexes a plane's guns point at.
function reach(p) {
  const o = [];
  for (let q = -3; q <= 3; q++) for (let r = -3; r <= 3; r++) {
    const t = { q: p.q + q, r: p.r + r, h: p.h }; if (!BM.onBoard(S.game.board, t.q, t.r) || !BM.dist(p, t)) continue;
    if ((fwd(p) && BM.bears(p, t, 'fwd')) || (p.obs && BM.bears(p, t, 'obs'))) o.push(t);
  }
  return o;
}
const arcs = (p, c) => reach(p).map(t => `<polygon points="${hexPts(...pos(t.q, t.r), R - 2.5)}" fill="${c}" fill-opacity=".13" stroke="${c}" stroke-opacity=".6" stroke-width="2.5"/>`).join('');
const ang = (h) => h * 60;

// ---------- Camera: follows both planes unless the player zooms or drags ----------
// A phone, upright or sideways. The styles use the same sizes.
const handheld = matchMedia('(max-width:640px),(max-width:999px) and (max-height:500px)');
const still0 = () => still.matches;
function setCam(c) {
  const m = $('map'), a = (m.clientWidth || 1) / (m.clientHeight || 1); cam = c;
  const w = Math.max(c.w, c.h * a), h = w / a;
  m.setAttribute('viewBox', `${c.x - w / 2} ${c.y - h / 2} ${w} ${h}`); if (tipFor && tipFor.dataset.c) placeMove(tipFor);
}
function glide(c) {
  cancelAnimationFrame(camRaf); if (!cam || still0()) return setCam(c);
  const a = { ...cam }; let t0 = 0;
  const f = (n) => { t0 = t0 || n; const t = Math.min(1, (n - t0) / 350), e = t * (2 - t), k = (p) => a[p] + (c[p] - a[p]) * e; setCam({ x: k('x'), y: k('y'), w: k('w'), h: k('h') }); if (t < 1) camRaf = requestAnimationFrame(f); };
  camRaf = requestAnimationFrame(f);
}
function around(pts) {
  const xs = pts.map(p => p[0]), ys = pts.map(p => p[1]), x0 = Math.min(...xs), x1 = Math.max(...xs), y0 = Math.min(...ys), y1 = Math.max(...ys);
  // Half a hex of margin all round, and room at the top for the zoom buttons.
  const w = Math.max(x1 - x0 + 84, 330), h = Math.max(y1 - y0 + 116, 270), m = $('map'), W = m.clientWidth || 1, H = m.clientHeight || 1, bar = 56, k = Math.max(w / W, h / Math.max(80, H - bar));
  return { x: (x0 + x1) / 2, y: (y0 + y1) / 2 - bar * k / 2, w: W * k, h: H * k };
}
// Planes worth keeping in view: everyone in a duel, otherwise the player's own corner of the fight.
function focus(ps) {
  const on = ps.filter(p => !p.out), i = ps[S.seat]; if (!many() || i.out) return on.length ? on : ps;
  const by = on.filter(p => p !== i).sort((a, b) => BM.dist(i, a) - BM.dist(i, b)), foe = by.find(p => p.side !== i.side), far = foe ? BM.dist(i, foe) : 0;
  // Nearby planes, and while the enemy is still far off, the first few of them as well.
  return [i, ...by.filter(p => BM.dist(i, p) <= 7 || (p.side !== i.side && far > 5 && BM.dist(i, p) <= far + 3))];
}
function aim(rec) {
  if (mode === 'all' || (mode === 'fit' && S.placing && S.setup.place === 'free')) return glide({ x: full.w / 2, y: full.h / 2, w: full.w, h: full.h });
  if (mode !== 'fit') return;
  if (S.placing) return glide(around(myZone().map(h => pos(h.q, h.r))));
  const here = ([q, r]) => BM.onBoard(S.game.board, q, r);
  if (rec) { const pts = focus(rec.before).flatMap(p => rec.paths[p.seat]).filter(here); return glide(around(pts.length ? pts.map(([q, r]) => pos(q, r)) : [[full.w / 2, full.h / 2]])); }
  const ps = view === null ? S.game.planes : S.history[view].after, pts = focus(ps).filter(p => !['wrong', 'home', 'fled'].includes(p.out) || !many()).map(p => pos(p.q, p.r));
  // Whatever the player may need to see this turn: every gun range in view, every hex they can fly through, and where their guns would point after it.
  // A small screen keeps closer in, and moves out for the picked maneuver only.
  const roomy = $('map').clientWidth >= 600 && $('map').clientHeight >= 420;
  const add = (l) => l.forEach(h => pts.push(pos(h.q, h.r)));
  if (!S.game.over) for (const p of focus(ps)) if (!p.out && rel(p) !== 'mate') add(reach(p));
  if (view === null && !S.game.over && !busy && !me().out) for (const c of myMoves().ok) {
    const f = BM.fly(me().q, me().r, me().h, c); f.path.filter(here).forEach(([q, r]) => pts.push(pos(q, r)));
    if ((roomy || c === S.sel) && here([f.q, f.r])) add(reach({ ...me(), q: f.q, r: f.r, h: f.h }));
  }
  glide(around(pts.length ? pts : [[full.w / 2, full.h / 2]]));
}
function setMode0() { mode = 'fit'; $('zfit').setAttribute('aria-pressed', true); }
function setMode(m) { mode = m; $('zfit').setAttribute('aria-pressed', m === 'fit'); $('zall').setAttribute('aria-pressed', m === 'all'); if (m !== 'hand') aim(); }
function zoomBy(k) { setMode('hand'); const w = Math.min(full.w * 1.3, Math.max(240, cam.w * k)), r = w / cam.w; glide({ ...cam, w, h: cam.h * r }); }
function outline(type, c) {
  const s = BM.P[type].obs ? 28 : 25, tri = type === 'DR1' || type === 'TRI';
  return `<path d="M${tri ? -7 : -3} ${-s + 3}h5v-3h10v${2 * s}h-10v-3h-5zM-25 -9h8v18h-8zM-27 -2l31 -3h13v10h-13l-31 -3z" fill="${c}" stroke="${c}" stroke-width="5" stroke-linejoin="round"/>`;
}
function plane(p, x, y, a, k = 1.05) {
  // Smoke and fire stream back from the tail. The pale edge marks them as part of the plane, since nothing on the ground has one.
  const puffs = (c, x = 0) => `<path d="M-14 0C-30 -7 -34 -11 -44 -9C-50 -18 -64 -17 -68 -8C-80 -8 -82 7 -71 10C-66 18 -52 17 -47 9C-36 10 -30 6 -14 0Z" fill="${c}"${x ? ` stroke="${x}" stroke-width="7" stroke-linejoin="round"` : ''}/>`;
  const smoke = p.fire ? `${puffs('#fff1c9', '#fff1c9')}${puffs('#d8401c')}<path d="M-14 0C-28 -5 -38 -8 -58 -3C-46 1 -52 5 -60 6C-42 8 -28 4 -14 0Z" fill="#ffc23d"/>`
    : p.smoke ? `${puffs('#fffdf0', '#fffdf0')}${puffs('#35322e')}<g fill="none" stroke="#8d8880" stroke-width="2.5" stroke-linecap="round"><path d="M-44 2c-4 -6 -11 -4 -11 1M-62 5c-3 -6 -11 -5 -11 0"/></g>` : '';
  return `<g transform="translate(${x + 5} ${y + 8}) rotate(${a}) scale(${k})">${shade(p.type)}</g><g transform="translate(${x} ${y}) rotate(${a}) scale(${k})">${smoke}${outline(p.type, GLOW[rel(p)])}${sprite(p.type, p.side, p.pilot.ace)}</g>`;
}
const aceOf = (p) => Aces.get(p.pilot.ace);
const label = (p) => p.seat === S.seat ? 'You' : aceOf(p) ? Aces.last(aceOf(p)) : many() ? p.pilot.name.split(' ').pop() : 'Enemy';
// Who a real ace was, and how their plane was painted.
const aceLine = (a) => `Real ace from ${a.country}, ${a.kills} victories. ${a.bio}`;
const aceLook = (a, type) => { const x = Aces.plane(a.id, type); return !x || !x.look ? '' : `Paint: ${x.look}.${x.unsure ? ' ' + x.unsure : ''}`; };
const tag = (p, x, y, below) => `<text x="${x}" y="${y + (below ? 50 : -37)}" text-anchor="middle" font-family="Barlow,sans-serif" font-weight="700" font-size="${(many() ? 13.5 : 15) + (handheld.matches ? 7 : 0)}" fill="${COLOR[rel(p)]}" stroke="#fffdf0" stroke-width="4" paint-order="stroke">${label(p)}</text>`;
// A wedge on the hex side the plane is facing.
const nose = (h, c, x, y) => `<path transform="translate(${x} ${y}) rotate(${ang(h)})" d="M25 -12L37 0L25 12Z" fill="${c}"/>`;
// Planes sharing a hex are drawn smaller, side by side or in a ring.
function spots(ps) {
  return ps.map((p) => {
    const [x, y] = pos(p.q, p.r), mates = ps.filter(o => !o.out && !p.out && o.q === p.q && o.r === p.r), n = mates.length, k = mates.indexOf(p);
    if (n < 2) return { x, y, k: 1.05, n: 1, i: 0 };
    const a = Math.PI + k * 2 * Math.PI / n, d = n < 3 ? 16 : 18; return { x: x + d * Math.cos(a), y: y + d * Math.sin(a), k: n < 3 ? .5 : .42, n, i: k };
  });
}
// Name tags go above a plane, or below it when another plane sits just above.
function tags(ps, sp) {
  return ps.map((p, i) => {
    if (p.out) return ''; const { x, y, n, i: k } = sp[i];
    if (n > 1) return tag(p, x + (n < 3 ? (k ? 12 : -12) : 0), pos(p.q, p.r)[1] + (n > 2 ? (k - (k % 2)) * 7 * (k % 2 ? 1 : -1) : 0), k % 2);
    const near = (up) => ps.some(o => o !== p && !o.out && BM.dist(o, p) <= 2 && (up ? o.r < p.r : o.r > p.r) && Math.abs(pos(o.q, o.r)[0] - x) < 70);
    return tag(p, x, y, near(true) && !near(false));
  }).join('');
}
const gone = (p) => ['shot', 'exploded', 'pilot'].includes(p.out);
function wreck(p) { const [x, y] = pos(p.q, p.r); return `<g transform="translate(${x} ${y})"><circle r="26" fill="#2b2520" opacity=".7"/><path d="M-14 -10L12 12M-12 13L14 -9M0 -18V16" stroke="#6b5a48" stroke-width="5"/><path d="M-6 4C-14 -10 2 -14 -1 -26C12 -14 14 -4 6 6Z" fill="#f08a2c"/></g>`; }
// The scenario's goal as it stood in the turn on screen, or undefined.
const goalNow = () => view === null ? S.game.goal : (S.history[view + 1] || {}).goal || S.game.goal;
function drawMarks() {
  const g = goalNow(); $('marks').innerHTML = !g || !g.spots ? '' : g.spots.map(([q, r], k) => { const [x, y] = pos(q, r), done = g.got.includes(k), c = done ? '#4b5a3a' : '#7a2f8f';
    return `<g transform="translate(${x} ${y})" opacity="${done ? .75 : 1}"><circle r="${U * 1.45}" fill="${c}" fill-opacity=".13" stroke="${c}" stroke-width="4" stroke-dasharray="10 8"/><rect x="-19" y="-12" width="38" height="26" rx="5" fill="${c}"/><rect x="-8" y="-17" width="16" height="7" rx="2" fill="${c}"/><circle cy="1" r="8" fill="#fffdf0"/><circle cy="1" r="4.5" fill="${c}"/>${done ? '<path d="M-14 0l10 12L18 -16" fill="none" stroke="#fff" stroke-width="6"/>' : ''}</g>`; }).join('');
}
// How far along the goal is now.
function progress() {
  const g = S.game.goal, p = S.game.planes[g.seat], left = (g.spots || []).filter((_, k) => !g.got.includes(k)), c = p.q + Math.floor(p.r / 2), far = p.side === 'allied' ? c + 1 : S.game.board.w - c, n = left.length ? Math.max(0, Math.min(...left.map(([q, r]) => BM.dist(p, { q, r }))) - 1) : far;
  const hexes = `${n} hex${n === 1 ? '' : 'es'}`, now = g.kind === 'hold' ? `Turn ${Math.min(S.game.turn, g.turns)} of ${g.turns}.` : left.length ? `${g.got.length} of ${g.spots.length} done, nearest mark ${hexes} away.` : `${g.spots ? 'All photographed, ' : ''}${hexes} to the edge.`;
  return now;
}
function drawGoal() {
  const g = S.game.goal, el = $('goal'); el.hidden = !g || !!S.game.over; if (el.hidden) return;
  el.innerHTML = `<b>Goal:</b> ${Scenarios.goalText(g, S.game.planes, S.seat)} <span>${progress()}</span>`;
}
// The story of this fight, or null for one the player built. A campaign mission brings its own.
const story = () => S.setup.brief || Scenarios.get(S.setup.scenario);
// What the fight is about, how to win it, and how it stands.
function openAim() {
  const g = S.game.goal, s = story(), over = S.game.over, mine = me().side, up = (side) => S.game.planes.filter(p => p.side === side && !p.out).length, a = up(mine), b = up(mine === 'allied' ? 'central' : 'allied'), planes = (n) => `${n} plane${n === 1 ? '' : 's'}`;
  $('aimT').textContent = s ? s.name : many() ? 'Your own fight' : 'A duel';
  const win = g ? Scenarios.goalText(g, S.game.planes, S.seat) + (g.seat === S.seat || g.kind === 'hold' || S.game.planes[g.seat].side === mine ? '' : ' You also win if it leaves the fight before the job is done.')
    : many() ? 'Be the last side with planes in the air. If nobody is left on either side, the side with more points wins.' : 'Shoot the enemy down. If a plane leaves the map instead, the pilot with more points wins.';
  $('aimText').innerHTML = `${s ? `<p>${s.date}. ${s.story}</p>${s.past ? `<p class="past">${s.past}</p>` : ''}` : ''}<h3>How to win</h3><p>${win}</p>
    <h3>${over ? 'How it ended' : 'How it stands'}</h3><p>${over ? over.side === null ? 'It was a draw.' : over.side === mine ? 'Your side won.' : 'The enemy won.' : `${g ? progress() + ' ' : `Turn ${S.game.turn}. `}Your side has ${planes(a)} in the air, the enemy ${b}.${many() ? '' : ` Points: ${me().score} to ${foes()[0].score}.`}`}</p>`;
  $('aim').showModal();
}
$('aimBtn').onclick = openAim; $('aimOk').onclick = () => $('aim').close();
// Why the goal was met or lost, in words.
function goalEnd() {
  const g = S.game.goal, w = S.game.over.why; if (!g || !w || w === 'clear') return '';
  const p = S.game.planes[g.seat], you = g.seat === S.seat, it = you ? 'You' : 'The ' + BM.P[p.type].name;
  return { hold: `${it} held out to the end of turn ${g.turns}.`, home: `${it} made it home.`, photo: `${it} brought the pictures home.`, down: `${it} ${you ? 'were' : 'was'} shot down before the job was done.`,
    empty: `${it} went home without all the pictures.`, left: `${it} left the fight before the job was done.` }[w];
}
function drawMap() {
  drawMarks(); if (S.placing) return drawPlacing();
  const now = view === null, ps = now ? S.game.planes : S.history[view].after, sp = spots(ps), rec = S.history[now ? S.history.length - 1 : view], mine = ps[S.seat];
  let o = '';
  if ($('arcs').checked) { if (ghost && now) o += arcs({ ...mine, ...ghost }, COLOR.me); else for (const p of ps) if (!p.out && rel(p) !== 'mate') o += arcs(p, COLOR[rel(p)]); }
  ps.forEach((p, i) => { if (!p.out) { const [x, y] = pos(p.q, p.r), c = COLOR[rel(p)]; o += `<polygon points="${hexPts(x, y, R - 2 - 6 * sp[i].i)}" fill="${c}" fill-opacity="${sp[i].i ? 0 : .16}" stroke="${c}" stroke-width="${rel(p) === 'mate' ? 3 : 4}"/>${nose(p.h, c, x, y)}`; } });
  if (ghost && now) {
    const [x, y] = pos(ghost.q, ghost.r);
    o += `<path d="M${ghost.path.map(([q, r]) => pos(q, r).join(' ')).join('L')}" fill="none" stroke="${COLOR.me}" stroke-width="5" stroke-dasharray="3 9" stroke-linecap="round"/><polygon points="${hexPts(x, y, R - 2)}" fill="#fff" fill-opacity=".45" stroke="${COLOR.me}" stroke-width="3" stroke-dasharray="7 5"/>${nose(ghost.h, COLOR.me, x, y)}`;
  }
  $('over').innerHTML = o;
  // A wreck stays on the map only for the turn it went down.
  $('air').innerHTML = ps.map((p, i) => gone(p) ? (rec && !rec.before[i].out ? wreck(p) : '') : p.out ? '' : plane(p, sp[i].x, sp[i].y, ang(p.h), sp[i].k)).join('')
    + (ghost && now ? `<g opacity=".75">${plane(mine, ...pos(ghost.q, ghost.r), ang(ghost.h))}</g>` : '') + tags(ps, sp);
  if (rec && !ghost) tracers(rec); else $('fx').innerHTML = '';
}

// ---------- Choosing where to start ----------
// While S.placing is set, the fight is dealt but hasn't begun. Enemy planes stay hidden, because they can't see yours either.
const teamZone = (side) => BM.zone(S.game.board, S.game.planes.filter(p => p.side === side).length, side);
const myZone = () => {
  const taken = (q, r) => S.game.planes.some(p => rel(p) === 'mate' && p.q === q && p.r === r), b = S.game.board, all = [];
  if (S.setup.place === 'area') return teamZone(me().side).filter(h => !taken(h.q, h.r));
  for (let r = 0; r < b.h; r++) for (let c = 0; c < b.w; c++) { const q = c - Math.floor(r / 2); if (!taken(q, r)) all.push({ q, r }); }
  return all;
};
function drawPlacing() {
  const ps = S.game.planes.map(p => rel(p) === 'foe' ? { ...p, out: 'fled' } : p), sp = spots(ps), mine = me(), [x, y] = pos(mine.q, mine.r);
  const shade = (l, c, o) => l.map(h => `<polygon points="${hexPts(...pos(h.q, h.r), R)}" fill="${c}" fill-opacity="${o}"/>`).join('');
  $('over').innerHTML = (S.setup.place === 'area' ? shade(teamZone(me().side), COLOR.me, .3) + shade(teamZone(foes()[0].side), COLOR.foe, .16) : '') + ($('arcs').checked ? arcs(mine, COLOR.me) : '')
    + `<polygon points="${hexPts(x, y, R - 2)}" fill="${COLOR.me}" fill-opacity=".16" stroke="${COLOR.me}" stroke-width="4"/>${nose(mine.h, COLOR.me, x, y)}`;
  $('air').innerHTML = ps.map((p, i) => p.out ? '' : plane(p, sp[i].x, sp[i].y, ang(p.h), sp[i].k)).join('') + tags(ps, sp); $('fx').innerHTML = '';
}
function drawPlacer() {
  const el = $('coach'); el.hidden = false; $('stage').classList.add('taught');
  el.innerHTML = `<h2>Choose where you start</h2><p>${S.setup.place === 'area' ? 'Tap a blue hex to move there.' : 'Tap any hex to move there. The others can be anywhere, facing any way.'} Tap your plane to turn it. You will see the enemy when the fight starts.</p><div><button id="turnL">Turn left</button><button id="turnR">Turn right</button></div>`;
  $('turnL').onclick = () => { turnStart(5); $('turnL').focus(); }; $('turnR').onclick = () => { turnStart(1); $('turnR').focus(); };
}
const turnStart = (n) => { const p = me(); p.h = BM.mod(p.h + n); save(); draw(); };
function moveStart(q, r) {
  const p = me(); if (p.q === q && p.r === r) return turnStart(1);
  if (!myZone().some(h => h.q === q && h.r === r)) return; p.q = q; p.r = r; save(); drawMap();
}
function startHere() { delete S.placing; hideTip(); openTurn(); save(); draw(); centre(); }

// Play one recorded turn: planes fly together, then the guns fire.
function animate(rec, done) {
  cancelAnimationFrame(raf); $('over').innerHTML = $('fx').innerHTML = '';
  aim(rec);
  const legs = rec.before.map((p, i) => {
    if (p.out) return { p };
    const m = BM.move(rec.orders[i].code), pts = rec.paths[i].map(([q, r]) => pos(q, r)), hs = [p.h, ...m.steps.map(d => p.h + d), p.h + m.turn];
    // hs: heading on the way into each hex, ending on the final facing
    return { p, pts, hs, loop: m.restricted };
  });
  const T = still.matches ? 1 : 1700, SH = still.matches ? 1 : 1500; let t0 = 0, fired = false;
  const step = (now) => {
    t0 = t0 || now; const t = Math.min(1, (now - t0) / T);
    $('air').innerHTML = legs.map(({ p, pts, hs, loop }, i) => {
      if (p.out) return '';
      const n = hs.length - 1, u = t * n, k = Math.min(n - 1, Math.floor(u)), f = u - k, e = f * f * (3 - 2 * f);
      const a = pts[Math.min(k, pts.length - 1)], b = pts[Math.min(k + 1, pts.length - 1)];
      const s = loop ? 1 + .3 * Math.sin(t * Math.PI) : 1, x = a[0] + (b[0] - a[0]) * f, y = a[1] + (b[1] - a[1]) * f;
      return `<g transform="translate(${x} ${y}) scale(${s}) translate(${-x} ${-y})">${plane(p, x, y, ang(hs[k] + (hs[k + 1] - hs[k]) * e))}</g>`;
    }).join('');
    if (t >= 1 && !fired) { fired = true; tracers(rec); }
    if (now - t0 < T + (rec.log.some(l => l.shot) ? SH : 150)) raf = requestAnimationFrame(step); else done();
  };
  raf = requestAnimationFrame(step);
}
function tracers(rec) {
  const sp = spots(rec.after.map((p, i) => rec.before[i].out ? p : { ...p, out: null })), shots = rec.log.filter(l => l.shot).map(l => l.shot), hurt = {};
  for (const s of shots) hurt[s.target] = (hurt[s.target] || 0) + s.blue + s.red;
  const lines = shots.map((s) => {
    const a = sp[s.seat], b = sp[s.target], c = COLOR[rel(rec.after[s.seat])], n = s.blue + s.red, side = rel(rec.after[s.seat]) === 'foe' ? 7 : -7, dx = b.x - a.x, dy = b.y - a.y, len = Math.hypot(dx, dy) || 1, ox = -dy / len * side, oy = dx / len * side;
    const mx = (a.x + b.x) / 2 + ox * 2.2, my = (a.y + b.y) / 2 + oy * 2.2 + 6;
    return [`<path d="M${a.x + ox} ${a.y + oy}L${b.x + ox} ${b.y + oy}" stroke="${c}" stroke-width="4" stroke-dasharray="9 6"/>`,
      `<text x="${mx}" y="${my}" text-anchor="middle" font-family="Barlow,sans-serif" font-weight="700" font-size="17" fill="#fff" stroke="${c}" stroke-width="6" paint-order="stroke">${n ? 'Hit' : s.value < 1 ? 'No chance' : 'Miss'}</text>`];
  });
  const burst = Object.entries(hurt).filter(([, n]) => n).map(([t, n]) => `<path transform="translate(${sp[t].x} ${sp[t].y}) scale(${Math.min(1.9, .8 + .12 * n)})" d="M0 -17L4 -6L15 -9L7 0L16 8L4 7L1 18L-5 7L-16 9L-8 0L-14 -10L-4 -7Z" fill="#f6a531" stroke="#a32716" stroke-width="2"/>`);
  $('fx').innerHTML = lines.map(l => l[0]).join('') + burst.join('') + lines.map(l => l[1]).join('');
}

// ---------- Panels ----------
// Fixed columns, so straights always stack in the middle and each left turn mirrors its right turn.
// Column 0 is straight ahead; -1 and 1 are the other straights; 2 to 6 are turns, working outward.
const ROWS = [[1, 1], [6, 11, 2], [12, 17, 3], [18, 24, 4], [25, 26, 5], [27, 31], [32, 36]];
const COL = { 1: 1, 2: 0, 3: 0, 4: 0, 5: 0, 6: -1, 7: 1, 12: -1, 13: 1, 18: -1, 19: 1, 25: -1, 26: 1,
  8: 2, 9: 3, 10: 4, 11: 5, 14: 2, 15: 3, 16: 4, 17: 5, 20: 2, 21: 3, 22: 4, 23: 5, 24: 6,
  27: 0, 28: 1, 29: 0, 30: 1, 31: 2, 32: -1, 33: 1, 34: -2, 35: 2, 36: 3 };
const column = (m) => m.num === 1 && m.tail === 'S' ? 0 : m.tail === 'L' ? -COL[m.num] : COL[m.num];
function drawChart() {
  const out = !!me().out, L = myMoves(), all = [...new Set([...BM.chart(me()), ...L.ok])], on = !busy && !S.game.over && view === null && !out;
  $('panel').hidden = out && !S.game.over || !!S.placing || !!S.replay; $('play').hidden = !!S.placing; $('skip').hidden = !out || !!S.game.over; $('bursts').hidden = out || !!S.placing || !!S.replay; $('bursts').style.display = $('bursts').hidden ? 'none' : 'contents';
  if (!out && L.forced === 'spin' && !S.sel) pick('0S2', false);
  const wide = Math.max(...all.map(c => Math.abs(column(BM.move(c)) || 0))) - 1; // turn columns on each side
  $('chart').style.gridTemplateColumns = `repeat(${wide}, minmax(0, 1fr)) 6px repeat(3, minmax(0, 1fr)) 6px repeat(${wide}, minmax(0, 1fr))`;
  const place = (m) => { const c = column(m); return wide + 3 + c + (c < -1 ? -1 : c > 1 ? 1 : 0); };
  let html = '', ruled = false, line = 1; const ask = (lesson() || {}).want;
  if (L.forced === 'spin') html += `<button class="mv" aria-pressed="true" style="grid-area:${line++}/1/auto/-1">Spin 0S2</button>`;
  for (const [lo, hi, plus] of ROWS) {
    const row = all.map(BM.move).filter(m => (m.num >= lo && m.num <= hi) || m.num === plus);
    if (!row.length) continue;
    if (lo === 1 && handheld.matches) html += `<div class="aside" style="grid-area:${line}/1/auto/span ${wide}">Stall: 1 in 3 falls into a spin</div>`;
    else if (lo === 1) html += `<div class="rule" style="grid-area:${line++}/1/auto/-1">Stall: 1 in 3 falls into a spin</div>`;
    if (lo === 6 && !handheld.matches) html += `<div class="rule" style="grid-area:${line++}/1/auto/-1">Normal flight</div>`;
    if (lo >= 27 && !ruled) { ruled = true; html += `<div class="rule" style="grid-area:${line++}/1/auto/-1">Restricted</div>`; }
    html += row.map(m => { const ok = on && L.ok.includes(m.code); return `<button class="mv" style="grid-area:${line}/${place(m)}" data-c="${m.code}"${ok && ask === m.code ? ' data-ask' : ''} aria-disabled="${!ok}" aria-pressed="${S.sel === m.code}">${mini(m.code)}${m.code}</button>`; }).join(''); line++;
  }
  $('chart').innerHTML = html;
  if (S.placing) { $('commit').disabled = false; $('commit').textContent = 'Start the fight here'; $('why').textContent = ''; $('why').className = ''; return; }
  if (S.replay) { $('commit').disabled = false; $('commit').textContent = rolling ? 'Pause' : view === null || S.fresh ? 'Play the whole fight' : 'Play on from here'; $('why').textContent = ''; $('why').className = ''; return; }
  const exit = ghost && ghost.off;
  $('commit').disabled = $('skip').disabled = out ? busy || view !== null || !!S.game.over : !on || !S.sel;
  $('commit').textContent = S.game.over ? (many() ? 'Fight over' : 'Duel over') : out ? 'Watch the next turn' : S.sel ? (exit ? 'Commit and leave the map' : `Commit ${S.sel}`) : 'Pick a maneuver';
  const w = $('why'); w.className = exit ? 'bad' : '';
  if (out && !S.game.over) w.textContent = 'You are out of the fight. Watch how it ends, turn by turn or all at once.';
  else if (exit) w.textContent = `This flies you off the map and ends ${many() ? 'your part in the fight' : 'the duel'}.` + (exit === (me().side === 'allied' ? 'west' : 'east') ? ' It is your home edge.' : ' It is the wrong edge, so your score is halved.');
  else if (L.forced === 'stall' && !S.game.over) w.textContent = 'Nothing else is flyable this turn, so the plane has to stall.';
  else if (L.forced === 'spin') w.textContent = 'You are in a spin. You recover on a roll of 3 or more.';
  else if (S.sel) { const m = BM.move(S.sel); w.textContent = `Speed ${m.speed}, ${BM.gliding(me()) ? 'gliding, no fuel used' : `uses ${m.speed} fuel`}.${m.stall ? ' This is a stall: it falls into a spin on a roll of 5 or 6.' : ''} ${oddsLine(S.sel)}`; }
  else if (lesson() && !lesson().free) w.textContent = '';
  else w.textContent = S.game.over ? '' : handheld.matches ? 'Tap a faded maneuver to see why it isn\'t legal.' : 'Faded maneuvers are not legal this turn. Tap one to see why.';
}
// Odds for every legal move this turn, worked out once per turn and burst setting.
let oddsKey = '', oddsNow = {};
const pct = (x) => x > 0 && x < .01 ? 'under 1%' : Math.round(x * 100) + '%';
function moveOdds(code) {
  const key = [S.game.turn, S.bursts, S.tail, S.game.rng].join();
  if (key !== oddsKey) { oddsKey = key; oddsNow = AI.odds(S.game, S.seat, S.bursts, S.tail, tailHint()); }
  return oddsNow[code];
}
function oddsLine(code) { const o = moveOdds(code); return o ? `Chance to hit ${pct(o.hit)}, to be hit ${pct(o.risk)}.` : ''; }
const TURN = ['keeps your heading', 'turns 60° right', 'turns 120° right', 'turns you around', 'turns 120° left', 'turns 60° left'];
function moveTip(code) {
  const m = BM.move(code), n = m.steps.length, why = myMoves().why[code];
  let t = `<b>${code}${m.stall ? ', stall' : m.restricted ? ', restricted' : m.sideslip && m.num === 10 ? ', sideslip' : ''}</b>${n ? `Flies ${n} hex${n > 1 ? 'es' : ''} and ` : 'Stays in this hex and '}${TURN[BM.mod(m.turn)]}. Speed ${m.speed}, ${m.speed} fuel.`;
  if (why) return t + `<br>Not legal now. ${why}`;
  if (me().jamF && m.tail === 'S' && !m.restricted && !me().spin) t += '<div><span>Chance to clear the jam</span><span>50%</span></div>';
  const o = moveOdds(code); if (!o || S.game.over || view !== null) return t;
  return t + `<div><span>Chance of a shot</span><span>${pct(o.shot)}</span></div><div><span>Chance to hit</span><span>${pct(o.hit)}</span></div><div><span>Chance of being hit</span><span>${pct(o.risk)}</span></div>`;
}
// Burst odds from straight behind or ahead, at speed 2 or less.
function burstTip(k) {
  const p = me(), d = BM.P[p.type], C = BM.CV, base = C.base[k] + C[d.stab][k] + (p.fwd === 1 ? C.single[k] : 0) + (!many() && p.firedAt.length ? C.again[k] : 0);
  if (p.fwd < 1) return '<b>No forward guns left</b>';
  return `<b>At ${k} hex${k > 1 ? 'es' : ''}, no deflection</b>` + [['S', 'Short'], ['M', 'Medium'], ['L', 'Long']].map(([b, n]) => { const v = base + C[b][k]; return `<div><span>${n}</span><span>${pct(AI.chance(v))} to hit, about ${AI.harm(v).toFixed(1)} boxes</span></div>`; }).join('') + 'Long bursts jam the guns 1 time in 3. Speed 3 or more, or firing across the target, lowers these.';
}
const ghostFor = (code) => { const p = me(), f = BM.fly(p.q, p.r, p.h, code), out = f.path.find(([q, r]) => !BM.onBoard(S.game.board, q, r)); return { ...f, off: out ? BM.edge(S.game.board, ...out) : null }; };
function pick(code, redraw = true) {
  S.sel = code; const p = me(), f = BM.fly(p.q, p.r, p.h, code), out = f.path.find(([q, r]) => !BM.onBoard(S.game.board, q, r));
  ghost = { ...f, off: out ? BM.edge(S.game.board, ...out) : null };
  if (redraw) { drawChart(); drawMap(); save(); aim(); }
}
function drawCards() {
  const ps = view === null ? S.game.planes : S.history[view].after, rank = { me: 0, mate: 1, foe: 2 }, order = ps.slice().sort((a, b) => rank[rel(a)] - rank[rel(b)]);
  $('cards').innerHTML = order.map((p) => {
    const d = BM.P[p.type], r = rel(p), show = known(p), small = many() && r !== 'me';
    const bar = (k, label, max) => {
      if (!show) return `<b>${label}</b><span class="veil">Hidden</span><i>${max} at start</i>`;
      const n = k === 'fuel' ? d.fuel : max, have = k === 'fuel' ? Math.ceil(p.fuel / (p.maxFuel / d.fuel)) : p[k], rows = Math.ceil(n / 20); let c = '';
      for (let j = 0; j < n; j++) { const x = j % 20, on = j < have; c += `<rect class="${on ? 'on' : 'no'}" x="${x * 10.5 + Math.floor(x / 5) * 4 + .5}" y="${Math.floor(j / 20) * 11 + .5}" width="8" height="8" rx="1.5"/>`; }
      return `<b>${label}</b><span class="pips ${k === 'fuel' ? 'f' : ''}"><svg viewBox="0 0 222 ${rows * 11}" aria-hidden="true">${c}</svg></span><i>${p[k]}/${max}</i>`;
    };
    const tags = [];
    if (p.out) tags.push({ shot: 'Shot down', exploded: 'Exploded', pilot: 'Pilot killed', home: 'Flew home', fled: 'Left the fight', wrong: 'Left over the wrong edge' }[p.out]);
    if (p.fire) tags.push('On fire'); if (p.smoke) tags.push('Smoking'); if (p.spin) tags.push('Spinning');
    if (d.obs && !p.obs) tags.push('Observer killed');
    if (show) {
      if (p.jamF) tags.push('Guns jammed: fly straight, then roll 4 or more'); if (p.jamO) tags.push('Observer gun jammed');
      if (p.noRestricted) tags.push('No restricted maneuvers'); if (p.noFast) tags.push('No speed 3 or 4');
      if (p.rudder) tags.push(`Rudder jammed ${p.rudder.dir === 'L' ? 'left' : 'right'}, ${p.rudder.turns} turn${p.rudder.turns > 1 ? 's' : ''}`);
      if (p.graze) tags.push(p.graze === 'slower' ? 'Pilot grazed: slow down' : 'Pilot grazed: fly straight');
      if (p.obsOut && p.obs) tags.push('Observer wounded'); if (BM.gliding(p)) tags.push('Gliding'); if (p.fwd < d.fwd) tags.push('Gun destroyed');
    }
    const mv = (c, l) => `<span>${l}${c ? mini(c) + c : '<br>–'}</span>`, new_ = `When new: engine ${d.engine}, wings ${d.wings}, fuselage ${d.fuselage}, tail ${d.tail}, fuel ${p.maxFuel}. `;
    const note = r === 'me' ? '' : !show ? (small ? new_ + 'Damage hidden.' : 'Enemy damage and fuel are hidden under these rules.') : small ? '' : S.game.rules === 'simplified' ? 'Simplified rules show enemy damage and fuel.' : 'The duel is over, so enemy damage and fuel are revealed.';
    const ace = aceOf(p), role = { me: ace ? `You, as ${ace.name}` : 'You', mate: p.pilot.name + ', your wingman', foe: p.pilot.name + (many() ? ', enemy' : '') }[r];
    return `<section class="${r}${p.out ? gone(p) ? ' outed down' : ' outed' : ''}" aria-label="${who(p)}, ${d.name}"><div class="top"><svg viewBox="-38 -31 76 62"><g transform="rotate(-90)">${sprite(p.type, p.side, p.pilot.ace)}</g></svg><div><h2>${gone(p) ? SKULL : ''}${d.name}</h2><p>${role}${r === 'me' || !many() ? `, ${p.side === 'allied' ? 'Allied' : 'Central'}` : ''}<br>Stability ${d.stab}, ${d.fwd} gun${d.fwd > 1 ? 's' : ''}${d.obs ? ' and observer' : ''}<br>${p.score} point${p.score === 1 ? '' : 's'}${p.kills ? `, ${p.kills} kill${p.kills > 1 ? 's' : ''}` : ''}</p></div><div class="last">${mv(p.last, 'Last')}${mv(p.prev, 'Before')}</div></div>
    ${small && !show ? '' : `<div class="boxes">${bar('engine', 'Engine', d.engine)}${bar('wings', 'Wings', d.wings)}${bar('fuselage', 'Fuselage', d.fuselage)}${bar('tail', 'Tail', d.tail)}${bar('fuel', 'Fuel', p.maxFuel)}</div>`}${note ? `<p class="secret">${note}</p>` : ''}${ace && !p.out ? `<details class="ace" data-ace="${p.seat}"${openAces.has(p.seat) ? ' open' : ''}><summary>About ${ace.name}</summary><p>${aceLine(ace)} ${aceLook(ace, p.type)}</p></details>` : ''}${tags.length ? `<div class="tags">${tags.map(t => `<span>${t}</span>`).join('')}</div>` : ''}</section>`;
  }).join('');
}
const SKULL = '<svg class="skull" viewBox="0 0 24 24" aria-hidden="true"><path d="M3 14.5 21 22M21 14.5 3 22" stroke="currentColor" stroke-width="2.6" stroke-linecap="round"/><path d="M12 1.5c-4.6 0-7.6 3-7.6 6.9 0 2.5 1.2 4.2 3 5.2v2.6c0 .7.5 1.2 1.2 1.200h6.800c.7 0 1.2-.5 1.2-1.200v-2.600c1.8-1 3-2.7 3-5.2 0-3.9-3-6.9-7.6-6.9z" fill="currentColor"/><g fill="var(--hole)"><circle cx="8.9" cy="9" r="2"/><circle cx="15.1" cy="9" r="2"/><path d="m12 11.3 1.2 2.300h-2.400z"/></g></svg>';
// Points table for team fights. A click on a row finds that plane on the map.
function drawStandings() {
  const box = $('standings'); box.hidden = !many(); if (box.hidden) return;
  const ps = view === null ? S.game.planes : S.history[view].after, word = { shot: 'shot down', exploded: 'shot down', pilot: 'shot down', home: 'flew home', fled: 'left the fight', wrong: 'left the map' }, whom = { me: 'You were', mate: 'Wingman', foe: 'Enemy' };
  const rows = ps.slice().sort((a, b) => b.score - a.score || b.kills - a.kills || (isOpen() ? a.taken - b.taken : 0));
  $('table').innerHTML = `<tr><th>Pilot</th><th>Plane</th><th>Kills</th><th>Points</th></tr>` + rows.map(p => `<tr class="${rel(p)}${p.out ? gone(p) ? ' outed down' : ' outed' : ''}"><td><button data-find="${p.seat}" ${p.out ? 'disabled' : ''}>${gone(p) ? SKULL : ''}<span><span class="name">${who(p)}</span>${p.out ? `<small>${rel(p) === 'me' && !gone(p) ? 'You' : whom[rel(p)]} ${word[p.out]}</small>` : ''}</span></button></td><td>${BM.P[p.type].name}</td><td>${p.kills}</td><td>${p.score}</td></tr>`).join('');
}
const chits = (list) => list.map(c => `<span class="${c.color === 'blue' ? 'B' : 'R'}">${c.text}</span>`).join(', ');
// One thing that happened to a plane, in words, or '' if the player isn't allowed to know.
function eventLine(l, rec) {
  const p = rec.after[l.seat];
  if (l.text === 'burn') return `${whose(p)} plane is burning${known(p) ? ': ' + chits(l.chits) : ''}.`;
  if (l.end) return ending(p, l, rec);
  if (!known(p) && (l.secret || /jammed|cleared/.test(l.text))) return '';
  return `${who(p)}: ${l.text}${/!$/.test(l.text) ? '' : '.'}`;
}
function drawLog() {
  $('log').innerHTML = S.history.slice().reverse().map(rec => {
    const o = [list(rec.after.filter(p => rec.orders[p.seat]).sort((a, b) => (b.seat === S.seat) - (a.seat === S.seat)).map(p => `${who(p)} flew ${rec.orders[p.seat].code}`)) + '.'];
    if (!rec.log.some(l => l.shot)) o.push('Nobody had a shot.');
    for (const l of rec.log) {
      if (l.shot) { const [a, b] = shotLine(l.shot, rec); o.push(`${a}<small>${b}</small>`); }
      else { const t = eventLine(l, rec); if (t) o.push(t); }
    }
    return `<h3>Turn ${rec.turn}</h3>${o.map(x => `<p>${x}</p>`).join('')}`;
  }).join('') || `<p>Nothing yet. ${many() ? 'Both sides' : 'Both planes'} are closing in.</p>`;
}
// What one gun did this turn, in plain words.
function shotLine(s, rec) {
  const a = rec.after[s.seat], b = rec.after[s.target], n = s.blue + s.red, you = s.seat === S.seat;
  const name = s.gun === 'obs' ? `${whose(a)} observer` : who(a), at = `${many() ? `at ${s.target === S.seat ? 'you' : who(b)} ` : ''}${s.d ? `from ${s.d} hex${s.d > 1 ? 'es' : ''} away` : 'from the same hex'}`;
  const sum = `${s.parts.map(([a, v], k) => `${a} ${k && v > 0 ? '+' : ''}${v}`).join(', ')} = ${s.value}${s.die ? `, plus a roll of ${s.die} = ${s.value + s.die}` : ''}`;
  if (s.value < 1) return [`${name} fired ${at} with no chance to hit. The modifiers cancelled the shot.`, sum];
  if (!n) return [`${name} fired ${at} and missed. The total was ${s.value + s.die}, and a hit needs 5.`, sum];
  if (s.late) return [`${name} fired ${at} and <b>hit</b>, but the plane was already going down.`, sum];
  const c = [s.blue && `<span class="B">${s.blue} light</span>`, s.red && `<span class="R">${s.red} heavy</span>`].filter(Boolean).join(' and ');
  const what = known(b) ? ': ' + chits(s.chits) : you ? '. Damage to the enemy stays hidden' : '';
  return [`${name} fired ${at} and <b>hit</b>, ${c}${what}.`, sum];
}
// How a plane left the fight, told as a story but always naming the part that gave out. e is its closing log entry.
function ending(p, e, rec) {
  const you = p.seat === S.seat, name = who(p), own = whose(p), fire = e.burned, part = ['wings', 'fuselage', 'tail'].find(k => p[k] <= 0);
  const by = many() && e.by && e.by.length ? ` ${e.by.length > 1 ? 'Shared kill' : 'Kill'} for ${list(e.by.map(k => k === S.seat ? 'you' : rec.after[k].pilot.name))}.` : '';
  if (p.out === 'exploded') return `${own} fuel tank exploded in a ball of flame!${by}`;
  if (p.out === 'pilot') return `${name} ${you ? 'were' : 'was'} hit and killed at the controls!${by}`;
  if (p.out === 'shot') return ({
    wings: fire ? `Fire ate through ${you ? 'your' : own} wings and they folded!` : `${own} wings were shot to pieces and folded!`,
    fuselage: fire ? `${own} fuselage burned through and broke apart!` : `${own} fuselage was shot to pieces and broke apart!`,
    tail: fire ? `${own} tail burned away!` : `${own} tail was shot off!` }[part] || `${name} ${you ? 'were' : 'was'} shot down!`) + by;
  if (S.game.goal && S.game.goal.seat === p.seat && S.game.goal.kind !== 'hold' && p.out !== 'wrong') return `${name} crossed the lines and headed for home.`;
  return { wrong: `${name} strayed off the wrong edge of the map and lost half the points.`, home: `${name} limped home with honor.`, fled: `${name} broke off and ran for home.` }[p.out] || '';
}
// Before the first move: which real aces are up.
function aceNews() {
  const l = S.game.planes.filter(p => aceOf(p) && p.seat !== S.seat), guest = l.find(p => p.pilot.guest), mine = aceOf(me()); if (S.setup.tutorial || (!l.length && !mine)) return '';
  const say = (p) => `${aceOf(p).name} (${p.side === me().side ? 'with you' : 'against you'}, ${aceOf(p).kills} victories)`;
  return `<p>${mine ? `You are flying as ${mine.name}. ` : ''}${guest ? `Word from the field: a real ace is up today. Look out for ${say(guest)}.` : l.length ? `<b>Real aces in this fight:</b> ${list(l.map(say))}.` : ''}</p>`;
}
function report() {
  const g = S.game, rec = S.history[view === null ? S.history.length - 1 : view], el = $('report');
  const scene = story();
  if (!rec) { el.innerHTML = `${scene ? `<p><b>${scene.name}, ${scene.date}.</b> ${scene.story}</p>` : ''}${aceNews()}<p>Pick a maneuver, then commit. Your guns fire by themselves if an enemy ends up in the shaded hexes ahead of you.</p>`; return; }
  let o = ''; const p = (t) => { if (t) o += `<p>${t}</p>`; }, ends = rec.log.filter(l => l.end);
  if (g.over && view === null) {
    const won = g.over.side === null ? 'A draw' : g.over.side === me().side ? (many() ? 'Your side wins' : 'You win') : many() ? 'The enemy wins' : `${foes()[0].pilot.name} wins`, top = g.planes[g.over.best];
    const points = many() ? `Top pilot: ${who(top)}, with ${top.score} points${top.kills ? ` and ${top.kills} kill${top.kills > 1 ? 's' : ''}` : ''}.` : `Points: ${me().score} to ${foes()[0].score}.`;
    o += `${S.setup.tutorial || S.replay ? '' : `<div class="ends">${S.setup.campaign ? '<button id="toHq" class="main">Back to headquarters</button>' : '<button id="another">New fight</button><button id="rematch">Fly it again</button>'}<button id="keep"${S.kept ? ' disabled' : ''}>${S.kept ? 'Battle saved' : 'Save this battle'}</button></div>`}<p><h2>${won}</h2>${goalEnd()} ${ends.map(l => ending(rec.after[l.seat], l, rec)).join(' ')} ${points}</p>`;
  }
  const shots = rec.log.filter(l => l.shot).map(l => l.shot), mine = shots.filter(s => s.seat === S.seat), atMe = shots.filter(s => s.target === S.seat), rest = shots.filter(s => !mine.includes(s) && !atMe.includes(s));
  if (!rec.before[S.seat].out) { if (mine.length) mine.forEach(s => p(shotLine(s, rec)[0])); else p(`You had no shot: ${BM.noShot(rec, S.seat)}.`); }
  atMe.forEach(s => p(shotLine(s, rec)[0]));
  rec.log.filter(l => l.seat === S.seat && !l.shot && !l.end).forEach(l => p(eventLine(l, rec)));
  if (!me().spin || view !== null) p(stallWhy(rec)); // a spin's cause is in the alert
  if (!g.over || view !== null) ends.forEach(l => p(eventLine(l, rec)));
  rest.forEach(s => p(shotLine(s, rec)[0]));
  rec.log.filter(l => l.seat !== S.seat && !l.shot && !l.end).forEach(l => p(eventLine(l, rec)));
  el.innerHTML = o; el.scrollTop = 0;
  if ($('rematch')) { $('rematch').onclick = () => begin(S.setup); $('another').onclick = () => openSetup(); }
  if ($('toHq')) $('toHq').onclick = () => open('campaign'); if ($('keep')) $('keep').onclick = keepFight;
}
// Why a plane has nothing left to fly but a stall: the limits that would each have to go, or all of them when no single one is enough.
function stallLimits(p) {
  const glide = BM.gliding(p), all = [
    glide && [{ engine: 9, fuel: 99 }, 'you could only glide'],
    p.rudder && [{ rudder: null }, `your rudder was jammed ${p.rudder.dir === 'L' ? 'left' : 'right'}`],
    p.graze && [{ graze: null }, p.graze === 'slower' ? 'your grazed pilot had to slow down' : 'your grazed pilot had to fly straight'],
    p.noFast && [{ noFast: false }, 'damage ruled out speed 3 and 4'],
    (p.noRestricted || p.fire) && [{ noRestricted: false, fire: false }, p.fire ? 'the fire ruled out restricted maneuvers' : 'wing damage ruled out restricted maneuvers'],
    !glide && p.fuel < 4 && [{ fuel: 99 }, `you had only ${p.fuel} fuel left`],
    !glide && p.speed !== null && [{ speed: null }, `after speed ${p.speed} you could only fly speed ${Math.max(0, p.speed - 1)} to ${Math.min(4, p.speed + 1)}`]].filter(Boolean);
  const key = all.filter(([x]) => BM.legal({ ...p, ...x }).forced !== 'stall');
  return list((key.length ? key : all).map(a => a[1]));
}
// The player's stall in this turn, explained. '' if there was none.
function stallWhy(rec) {
  const o = rec && !rec.before[S.seat].out && rec.orders[S.seat]; if (!o || !BM.move(o.code).stall) return '';
  const p = rec.before[S.seat], why = BM.legal(p).forced === 'stall' && stallLimits(p);
  return why === false ? `You flew ${o.code} on turn ${rec.turn}. That is a stall, and every stall falls into a spin on a roll of 5 or 6.`
    : `You had to stall on turn ${rec.turn}${why ? ', because ' + why : ''}. No other maneuver was left, and every stall falls into a spin on a roll of 5 or 6.`;
}
function alarm() {
  const p = me(), el = $('alarm'), a = [], obs = BM.P[p.type].obs; el.hidden = true;
  if (S.game.over || view !== null || busy || p.out) return;
  if (p.jamF) a.push('<b>Guns jammed.</b> Fly a straight (S) maneuver from above the Restricted line, then roll 4 or more to clear them.');
  if (p.jamO && p.obs) a.push('<b>Observer gun jammed.</b> It rolls to clear by itself each turn.');
  if (p.fwd < 1 && !(obs && p.obs)) a.push('<b>No working guns.</b> You can fly home over your own edge with honor.');
  if (p.fire) a.push('<b>You are on fire.</b> You can\'t shoot. A sideslip (10, 16 or 17) makes the fire easier to put out.');
  if (p.spin) a.push(`<b>You are spinning.</b> ${stallWhy(S.history.slice().reverse().find(stallWhy))} You can't shoot, and you recover on a roll of 3 or more.`);
  else if (BM.legal(p).forced === 'stall') a.push(`<b>You have to stall this turn.</b> No other maneuver is left, because ${stallLimits(p)}. A stall falls into a spin on a roll of 5 or 6.`);
  if (BM.gliding(p)) a.push(`<b>${p.engine <= 0 ? 'Engine dead' : 'Out of fuel'}.</b> You can only glide.`);
  el.innerHTML = a.map(x => `<div>${x}</div>`).join(''); el.hidden = !a.length;
}
function drawRest() {
  const scene = story(); $('aimBtn').hidden = !!S.setup.tutorial; $('rulesNow').textContent = S.setup.tutorial ? 'Tutorial' : (scene ? scene.name + '. ' : '') + 'Rules: ' + RULES[S.game.rules].split(':')[0];
  const n = S.history.length, at = view === null ? n : view + 1, g = S.game;
  $('first').disabled = $('back').disabled = busy || at <= 1; $('fwd').disabled = $('live').disabled = busy || view === null; $('again').disabled = busy || !n;
  $('when').textContent = !n ? 'No turns flown yet' : view === null ? `After turn ${n}` : `Looking back at turn ${at} of ${n}`;
  const t = $('hint'), after = foes().filter(e => BM.canTail(g.rules, e, me())).map(e => e.pilot.name), can = tailable(), way = { L: 'left', S: 'straight', R: 'right' }, o = [];
  if (S.tail !== null) o.push(`You are tailing ${g.planes[S.tail].pilot.name}. Their next move goes ${way[tailHint()]}.`);
  else if (can.length) o.push(`You can tail one of these planes and see which way it goes next. Your choice stands for this turn. ${can.map(e => `<button data-tail="${e.seat}">Tail ${e.pilot.name}</button>`).join(' ')}`);
  const { see, lead } = S.placing ? { see: g.planes.map(() => []), lead: [] } : AI.links(g, S.tails), name = (i) => g.planes[i].pilot.name, goes = see[S.seat].filter(i => S.orders[i]).map(i => `${name(i)} goes ${way[BM.move(S.orders[i].code).tail]}`), behind = see.flatMap((l, i) => l.includes(S.seat) ? [name(i)] : []), wing = lead.flatMap((l, i) => l === S.seat ? [name(i)] : []);
  const terse = handheld.matches; // a phone has no room for whole sentences here
  if (goes.length) o.push(terse ? `Next move you can see: ${list(goes)}.` : `You are behind ${goes.length > 1 ? 'friends' : 'a friend'} and can see the next move: ${list(goes)}.`);
  if (wing.length) o.push(terse ? `In formation, usually follow${wing.length > 1 ? '' : 's'} you: ${list(wing)}.` : `${list(wing)} ${wing.length > 1 ? 'are' : 'is'} flying in formation with you and will usually follow your move.`);
  if (behind.length) o.push(terse ? `Behind you, will see which way you go: ${list(behind)}.` : `${list(behind)} ${behind.length > 1 ? 'are' : 'is'} behind you and will see whether you go left, straight or right.`);
  if (after.length) o.push(`${list(after)} ${after.length > 1 ? 'are in position to tail you and may' : many() ? 'is in position to tail you and may' : 'is tailing you and will'} see whether you go left, straight or right.`);
  t.hidden = !!g.over || !!me().out || !o.length; t.innerHTML = o.map(x => `<div>${x}</div>`).join('');
  $('status').textContent = S.placing ? 'Choose where you start' : S.replay ? 'Watching a replay' : busy ? 'Planes are moving' : g.over ? `The ${many() ? 'fight' : 'duel'} is over` : me().out ? `Turn ${g.turn}: the fight goes on without you` : `Turn ${g.turn}: choose your maneuver`;
}
function drawBursts() {
  $('bursts').innerHTML = [['0–1 hex', 1], ['2 hexes', 2], ['3 hexes', 3]].map(([l, k]) => `<label data-burst="${k}">Burst, ${l}<select id="b${k}">${[['S', 'Short'], ['M', 'Medium'], ['L', 'Long']].map(([v, n]) => `<option value="${v}"${S.bursts[k] === v ? ' selected' : ''}>${n}</option>`).join('')}</select></label>`).join('');
}
// The tutorial's lesson, shown under the map.
function drawCoach() {
  if (S.replay) return drawBanner();
  if (S.placing) return drawPlacer();
  const el = $('coach'), c = lesson(), shown = !!c && (S.game.over || S.game.turn < 6 || !c.free); el.hidden = !shown; $('stage').classList.toggle('taught', shown && !S.game.over); if (!shown) return;
  const g = S.game, n = Tutorial.CARDS.length, fired = S.history.flatMap(t => t.log).filter(l => l.shot && l.shot.seat === S.seat).map(l => l.shot).pop();
  if (g.over) {
    const won = g.over.side === me().side && !me().out;
    el.innerHTML = `<h2>${won ? 'Well flown' : 'He got away this time'}</h2><p>${won ? 'That\'s all you need to get started. Mirror Image is a good first mission.' : 'It happens to everyone. Try the tutorial again, or go straight to a first mission.'}</p><div><button id="cDone" class="main">Fly a first mission</button><button id="cAgain">Start over</button></div>`;
    $('cDone').onclick = () => { Object.assign(pickS, own(Scenarios.get('mirror'))); openSetup('scenario', true); }; $('cAgain').onclick = () => begin(Tutorial.setup); return;
  }
  el.innerHTML = `<h2>${c.title} <small>${S.card + 1} of ${n}</small></h2><p>${typeof c.text === 'function' ? c.text(fired) : c.text}</p>${c.want || c.free ? '' : '<div><button id="cNext" class="main">Next</button></div>'}`;
  if ($('cNext')) { $('cNext').disabled = busy; $('cNext').onclick = () => { S.card++; draw(); }; }
}
function draw() { $('fight').classList.toggle('over', !!S.game.over && !S.replay); drawCoach(); drawMap(); drawChart(); drawCards(); drawStandings(); drawLog(); drawRest(); report(); drawGoal(); alarm(); aim(); fold();
  const ask = $('chart').querySelector('[data-ask]'); if (ask && handheld.matches && S.sel === null) ask.scrollIntoView({ block: 'nearest', behavior: still.matches ? 'auto' : 'smooth' });
}
// On a phone the report shows its first lines, and a tap opens the rest.
function fold() { const el = $('report'); el.classList.remove('open', 'cut'); el.classList.toggle('cut', handheld.matches && el.scrollHeight > el.clientHeight + 4); }
$('report').addEventListener('click', (e) => { if (e.target.closest('button') || !$('report').classList.contains('cut')) return; $('report').classList.toggle('open'); $('report').scrollTop = 0; });
handheld.addEventListener('change', () => { if (S && !$('fight').hidden && !busy) draw(); });
function more(open) { $('tools').classList.toggle('open', open); $('moreBtn').setAttribute('aria-expanded', open); }
$('moreBtn').onclick = () => more(!$('tools').classList.contains('open'));
addEventListener('click', (e) => { if (!e.target.closest('#moreBtn')) more(false); });

// ---------- Turns ----------
// Enemies the player may tail this turn, leaving out any that would close a circle.
const tailable = () => me().out || S.game.over || (S.setup.tutorial && S.game.turn < 4) ? [] : foes().filter(e => BM.canTail(S.game.rules, me(), e) && !BM.closesCircle(S.tails, S.seat, e.seat));
const tailHint = () => S.tail === null ? null : BM.move(S.orders[S.tail].code).tail;
// Start of a turn: every AI pilot commits now, except those tailing the player, who wait for the player's move.
function openTurn() {
  S.tail = null; S.tails = S.orders = S.game.planes.map(() => null);
  if (S.game.over) return;
  S.tails = AI.tails(S.game); S.orders = AI.plan(S.game, S.tails);
  const act = S.setup.tutorial && Tutorial.FOE[S.game.turn]; if (act) { S.tails[1] = null; S.orders[1] = { code: act, bursts: 'SSSS', tail: null }; }
  const can = tailable(); if (can.length === 1) S.tail = can[0].seat; // with a choice of targets, the player decides
}
function advance() {
  const { game, record } = BM.resolve(S.game, AI.plan(S.game, S.tails, S.orders));
  S.game = game; S.history.push(record); S.sel = null; ghost = null; openTurn(); return record;
}
function commit() {
  if (!S || $('fight').hidden) return;
  if (S.placing) return startHere();
  if (S.replay) return roll();
  if (busy || view !== null || S.game.over) return;
  if (!me().out) {
    if (!S.sel || !myMoves().ok.includes(S.sel)) return;
    S.orders[S.seat] = { code: S.sel, bursts: S.bursts, tail: S.tail };
  }
  if (lesson() && !lesson().free) S.card++;
  const rec = advance(); save(); play(rec, null);
}
// The player is out: fly the rest of the fight without stopping, a few turns at a time so the page stays alive.
function skip() {
  if (busy || view !== null || S.game.over || !me().out) return;
  busy = true; drawChart(); const keep = S;
  const go = () => {
    if (S !== keep || !busy) return; const t = Date.now();
    while (!S.game.over && S.game.turn < 400 && Date.now() - t < 60) advance();
    if (!S.game.over && S.game.turn < 400) { $('status').textContent = `Flying on: turn ${S.game.turn}`; return setTimeout(go); }
    busy = false; save(); draw();
  };
  go();
}
function play(rec, then, after) {
  busy = true; leaveMap(); const keep = S.game, h = S.history;
  drawChart(); if ($('cNext')) $('cNext').disabled = true; if (!S.replay) $('commit').textContent = 'Planes are moving'; if (!S.replay) $('status').textContent = 'Planes are moving'; $('hint').hidden = $('alarm').hidden = true; $('why').textContent = ''; $('report').innerHTML = `<p>${many() ? 'All' : 'Both'} planes are moving.</p>`;
  for (const id of ['first', 'back', 'again', 'fwd', 'live']) $(id).disabled = true;
  animate(rec, () => { busy = false; if (S.game !== keep) return; view = then; draw(); if (after) after(); });
}
// Names, styles and real aces are dealt out fresh for each fight. A setup that already names its pilots keeps them.
function crew(setup) {
  if (setup.planes.every(p => p.pilot.fixed)) return setup.planes; // a campaign mission names everybody
  const scene = Scenarios.get(setup.scenario), when = scene ? Scenarios.when(scene) : null, ps = Aces.cast(Levels.unshift(setup.planes), { when, guests: !!scene && !setup.skill });
  const st = Object.keys(AI.STYLES), { names, recent } = Names.deal(ps.map(p => p.type), Store.recentNames(), Math.random, when);
  Store.keepNames(recent);
  return Levels.shift(setup.level, ps.map((p, i) => p.pilot.kind === 'human' || p.pilot.fixed || p.pilot.ace ? p : { ...p, pilot: { ...p.pilot, id: null, name: names[i], style: st[Math.floor(Math.random() * st.length)] } }));
}
function begin(setup) {
  cancelAnimationFrame(raf); busy = rolling = false; view = null; ghost = null; if (mode === 'hand') setMode0();
  const own = setup.place === 'area' || setup.place === 'free', full = { ...setup, planes: crew(own ? { ...setup, planes: setup.planes.map(({ at, ...p }) => p) } : setup) }, seat = full.planes.findIndex(p => p.pilot.kind === 'human');
  openAces.clear();
  S = { v: 2, setup: full, game: BM.newGame(full), history: [], seat, sel: null, bursts: S ? S.bursts : 'MMMM', tail: null, tails: [], orders: [] };
  if (setup.tutorial) { S.card = 0; S.bursts = 'MMMM'; }
  if (own) { S.placing = true; S.tails = S.orders = S.game.planes.map(() => null); } else openTurn();
  save(); laid = false; open(setup.tutorial ? 'tutorial' : setup.campaign ? 'mission' : 'fight');
}
function centre() { const c = $('chart').parentNode; c.scrollLeft = (c.scrollWidth - c.clientWidth) / 2; }
const side0 = () => S && (S.setup.tutorial || S.replay); // the tutorial and replays never replace the fight in progress
const save = () => { if (!side0()) Store.save(S); };

// ---------- Saved battles ----------
let rolling = false, waiting = null, sharing = null, sure = null; // playing a whole fight; a fight that needs a slot; the battle being shared; the one about to be deleted
const sayDate = (t) => t ? new Date(t).toLocaleDateString(undefined, { day: 'numeric', month: 'long', year: 'numeric' }) : '';
function aboutFight() {
  const g = S.game, won = g.over.side === null ? 'A draw' : g.over.side === me().side ? 'Won' : 'Lost', n = S.history.length;
  return `${won} in ${n} turn${n > 1 ? 's' : ''}, flying the ${BM.P[me().type].name}. ${g.planes.filter(p => p.side === me().side).length} against ${foes().length}.`;
}
async function keepFight() {
  const scene = story(), from = S.replay, what = { s: S, x: { title: from ? from.title : scene ? scene.name : many() ? 'My big fight' : 'My duel', by: from ? from.by : '', at: from ? from.at : Date.now(), about: aboutFight() } };
  sharing = null; if (Battles.list().length >= Battles.MAX) { waiting = what; return openBattles(`All ${Battles.MAX} slots are full. Choose a battle to replace.`); }
  await keepIn(what);
}
async function keepIn(what, replace) {
  const b = await Battles.add(what.s, what.x, replace); waiting = null;
  if (!b) return openBattles('Your browser would not save this battle. It may be out of space.');
  if (what.s.replay) what.s.replay.kept = true; else what.s.kept = b.id; if (S === what.s) { save(); if (!busy) draw(); }
  openBattles('Saved. You can give it a name of your own.'); const t = $('btList').querySelector('input'); if (t) t.select();
}
function openBattles(say = '') { $('btSaid').textContent = say; sure = null; drawBattles(); if (!$('battles').open) $('battles').showModal(); }
function drawBattles() {
  const l = Battles.list();
  $('btList').innerHTML = l.map(b => { const t = Battles.words(b.title, 60), on = sharing && sharing.id === b.id;
    return `<div class="battle" data-id="${Battles.words(b.id, 20)}"><label>Name<input data-title maxlength="60" value="${t}"></label><p>${Battles.words(b.about)}${b.by ? ` From ${Battles.words(b.by, 40)}.` : ''} ${sayDate(b.at)}</p><div class="acts">${waiting ? '<button data-do="replace" class="main">Replace this one</button>'
      : `<button data-do="watch" class="main">Watch</button><button data-do="share" aria-expanded="${!!on}">Share</button><button data-do="delete">${sure === b.id ? 'Yes, delete it' : 'Delete'}</button>`}</div>${on && !waiting ? shareBox() : ''}</div>`; }).join('')
    || '<p>No battles saved yet. When a fight ends, choose Save this battle and it will wait here for you.</p>';
}
const shareBox = () => `<div class="share"><label>Your name, if you want it shown<input id="shBy" maxlength="40" value="${Battles.words(sharing.by, 40)}"></label><div class="acts"><button data-do="link">Copy link</button><button data-do="file">Save as a file</button></div><p>The link holds the whole fight, so it is long: about ${(Math.round(sharing.data.length / 100) * 100).toLocaleString()} characters. If a chat app cuts it short, send the file instead. They open it from Saved battles.</p></div>`;
async function shared() { // the battle with the name the player typed
  const b = Battles.get(sharing.id), s = await Battles.read(b.data), by = Battles.words($('shBy').value, 40); try { localStorage.setItem('blue-max-tester', by); } catch (e) {}
  return { title: b.title, data: await Battles.pack(s, { title: b.title, by, at: b.at }) };
}
$('btList').addEventListener('change', (e) => { if (e.target.matches('[data-title]')) { Battles.rename(e.target.closest('[data-id]').dataset.id, e.target.value); $('btSaid').textContent = 'Name saved.'; } });
$('btList').addEventListener('click', async (e) => {
  const b = e.target.closest('[data-do]'); if (!b) return; const id = b.closest('[data-id]').dataset.id, go = b.dataset.do, say = (t) => { $('btSaid').textContent = t; };
  const again = (k) => { drawBattles(); const x = $('btList').querySelector(`[data-id="${id}"] [data-do="${k}"]`); if (x) x.focus(); };
  if (go === 'replace') return keepIn(waiting, id);
  if (go === 'watch') { $('battles').close(); return openBattle('saved-' + id); }
  if (go === 'delete') { if (sure !== id) { sure = id; return again('delete'); } Battles.remove(id); sure = null; if (S && S.kept === id) { S.kept = null; save(); if (!busy && !$('fight').hidden) draw(); } say('Deleted.'); return drawBattles(); }
  if (go === 'share') { let by = ''; try { by = localStorage.getItem('blue-max-tester') || ''; } catch (e) {} by = by || Account.name || ''; const x = Battles.get(id); sharing = sharing && sharing.id === id ? null : { ...x, by: x.by || by }; return again('share'); }
  try {
    const x = await shared();
    if (go === 'link') { const url = location.href.split('#')[0] + '#battle=' + Battles.toLink(x.data); await navigator.clipboard.writeText(url); say('Link copied.'); }
    else { const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([x.data], { type: 'text/plain' })); a.download = `Iron and Laurel - ${x.title.replace(/[^\w -]+/g, '')}.txt`; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 5000); say('File saved. Send it to anyone who should see the fight.'); }
  } catch (err) { say(go === 'link' ? 'Your browser blocked copying. Save it as a file instead.' : 'This battle could not be shared.'); }
});
$('btFile').onchange = async (e) => {
  const f = e.target.files[0]; e.target.value = ''; if (!f) return;
  try { if (f.size > 6e5) throw 0; const text = await f.text(), b = await Battles.read(text); $('battles').close(); watch(b, 'battle=' + Battles.toLink(await Battles.pack(b, b)), true); }
  catch (err) { $('btSaid').textContent = 'That file has no Iron & Laurel battle in it.'; }
};
$('btClose').onclick = () => $('battles').close(); $('battles').addEventListener('close', () => { waiting = sharing = sure = null; });
// Opens a battle from its address: one of the player's own slots, or a whole fight carried in a link.
async function openBattle(h) {
  const own = h.startsWith('saved-') && Battles.get(h.slice(6));
  try { watch({ ...await Battles.read(own ? own.data : Battles.fromLink(h.slice(7))), ...(own ? { title: Battles.words(own.title, 60) } : {}) }, h, !own); }
  catch (err) { if (location.hash === '#' + h) history.replaceState(null, '', location.pathname + location.search); show('home'); openBattles(h.startsWith('saved-') ? 'That battle is no longer saved here.' : 'That link has no complete battle in it. It may have been cut short, so ask for the file instead.'); }
}
function watch(b, hash, outside) {
  cancelAnimationFrame(raf); busy = rolling = false; ghost = null; if (mode === 'hand') setMode0();
  S = { v: 2, setup: b.setup, game: b.game, history: b.history, seat: b.seat, sel: null, bursts: 'MMMM', tail: null, tails: [], orders: [], fresh: true, replay: { title: b.title, by: b.by, at: b.at, hash, outside } };
  view = S.history.length > 1 ? 0 : null; laid = false; open(hash);
}
// Plays the turns one after another until the end or a pause.
function roll() {
  if (rolling) { rolling = false; $('commit').textContent = 'Pausing after this turn'; return; }
  if (busy) return; const end = S.history.length - 1, keep = S;
  const next = (k) => play(S.history[k], k >= end ? null : k, () => { if (S !== keep || !rolling) return; if (k >= end) { rolling = false; draw(); } else setTimeout(() => { if (S === keep && rolling && !busy) next(k + 1); else if (S === keep && !busy) draw(); }, still.matches ? 900 : 250); });
  rolling = true; $('coach').hidden = true; const from = S.fresh || view === null ? 0 : view + 1; S.fresh = false; next(from);
}
function drawBanner() {
  const el = $('coach'), r = S.replay; el.hidden = rolling || (!S.fresh && view !== null); // out of the way while watching
  $('stage').classList.remove('taught');
  el.innerHTML = `<h2>${r.title}</h2><p>${r.by ? `You are watching from ${r.by}'s cockpit, so "you" means ${r.by}.` : r.outside ? 'You are watching from the cockpit of the pilot who shared this.' : 'You are watching one of your saved battles.'} ${sayDate(r.at)}</p><div>${r.outside ? `<button id="bKeep"${r.kept ? ' disabled' : ''}>${r.kept ? 'Saved' : 'Save to my battles'}</button>` : ''}<button id="bList">Saved battles</button></div>`;
  if ($('bKeep')) $('bKeep').onclick = keepFight; $('bList').onclick = () => openBattles();
}

// ---------- Start page ----------
// Each screen has its own address, so the browser's back button works and a refresh stays where you were.
let laid = false; // whether the map is drawn for the fight in S
function show(name) {
  hideTip(); leaveMap();
  const kind = !S ? '' : S.setup.tutorial ? 'tutorial' : S.replay ? S.replay.hash : S.setup.campaign ? 'mission' : 'fight', other = kind === 'fight' ? name === 'mission' : name !== kind;
  if (S ? other : name === 'mission') { rolling = false; cancelAnimationFrame(raf); busy = false; view = null; ghost = null; S = null; resume(Store.load(name === 'mission')); }
  if (name === 'mission' && !S) { name = 'campaign'; history.replaceState(null, '', '#campaign'); resume(Store.load()); }
  if (name !== 'campaign' && !S) name = 'home';
  $('home').hidden = name !== 'home'; $('hq').hidden = name !== 'campaign'; $('fight').hidden = name === 'home' || name === 'campaign';
  if (name === 'home') return drawHome(); if (name === 'campaign') return drawHq();
  if (!laid) { laid = true; layMap(); drawBursts(); if (S.sel) pick(S.sel, false); draw(); centre(); } else if (!busy) draw();
}
const route = () => { const h = location.hash; if (h === '#tutorial' && !(S && S.setup.tutorial)) begin(Tutorial.setup); else if (/^#(saved-|battle=)/.test(h) && !(S && S.replay && S.replay.hash === h.slice(1))) openBattle(h.slice(1)); else show(S && S.replay && S.replay.hash === h.slice(1) ? S.replay.hash : h === '#tutorial' ? 'tutorial' : h === '#fight' && S ? 'fight' : h === '#mission' || h === '#campaign' ? h.slice(1) : 'home'); };
function resume(old) { if (old) { S = old; laid = false; if (!S.orders) openTurn(); } }
function open(name) { const h = name === 'home' ? '' : '#' + name; if (location.hash !== h) history.pushState(null, '', h || location.pathname + location.search); show(name); scrollTo(0, 0); }
addEventListener('popstate', route);
let painted = false;
function drawHome() {
  if (!painted) { painted = true; paintSky(); paintSteps(); }
  const g = S && S.game, scene = S && Scenarios.get(S.setup.scenario), worth = g && (S.history.length || scene || S.setup.scenario === null), name = scene ? scene.name : 'Your own fight';
  const item = (id, title, text, x = '') => `<button data-go="${id}" ${x}>${title}<small>${text}</small></button>`;
  $('menu').innerHTML = (worth ? item('fight', g.over ? 'Look back at your last fight' : 'Continue your fight', `${name}, ${g.over ? `finished in ${g.turn - 1} turns` : `turn ${g.turn}`}, flying the ${BM.P[me().type].name}`, `class="wide${g.over ? '' : ' lead'}"`) : '')
    + item('scenario', 'Single dogfight', `Fly one mission. Choose from ${Scenarios.LIST.length} stories, from early 1917 to the last weeks of the war.`, `class="big${worth && !g.over ? '' : ' lead'}"`)
    + item('campaign', 'Campaign', campaignLine(), 'class="big"') + item('tutorial', 'Tutorial', 'Learn to move, shoot and tail in one short guided duel') + item('own', 'Build your own fight', 'Pick the planes, the pilots and the odds') + item('battles', 'Saved battles', 'Watch your best fights again, or share them') + item('help', 'How to play', 'The rules in brief');
  $('picksHome').innerHTML = [['mirror', 'An even one-on-one, and the easiest place to start.'], ['photos', 'Bring the camera plane home, or stop it.'], ['alone', 'You, a red triplane and three enemies.']].map(([id, t]) => { const s = Scenarios.get(id); return `<button data-scene="${id}">${s.name}<small>${s.date}. ${t}</small></button>`; }).join('');
}
$('home').addEventListener('click', (e) => {
  const b = e.target.closest('button'); if (!b) return; const go = b.dataset.go;
  if (b.dataset.scene) { Object.assign(pickS, own(Scenarios.get(b.dataset.scene))); openSetup('scenario', true); }
  else if (go === 'fight') open('fight'); else if (go === 'tutorial') begin(Tutorial.setup); else if (go === 'help') $('help').showModal(); else if (go === 'battles') openBattles(); else if (go === 'campaign') open('campaign'); else if (go) openSetup(go);
});
$('homeBtn').onclick = () => open('home');
// The picture at the top: our own fields and planes, caught in the middle of a fight.
function paintSky() {
  const fly = (type, side, x, y, a, k) => `<g transform="translate(${x + 16 * k} ${y + 26 * k}) rotate(${a}) scale(${k})">${shade(type)}</g><g transform="translate(${x} ${y}) rotate(${a}) scale(${k})">${sprite(type, side, type === 'DR1' && 'richthofen')}</g>`;
  const shots = (x, y, a) => `<g transform="translate(${x} ${y}) rotate(${a})" stroke="#fff3c4" stroke-width="4" stroke-linecap="round"><path d="M70 -6h26M118 -6h34M176 -6h26M88 6h30M140 6h26M190 6h34"/></g>`;
  $('sky').innerHTML = `<g transform="translate(-120 -170) scale(1.05)">${land({ w: 21, h: 15 }).o}</g>${shots(1010, 420, 208)}${fly('SE5', 'allied', 700, 262, 196, 2.5)}${fly('DR1', 'central', 1010, 420, 208, 2.7)}${fly('CAM', 'allied', 1060, 130, 152, 2.2)}`;
}
function paintSteps() {
  const pic = (o) => `<svg viewBox="-37 -37 74 74" aria-hidden="true">${o}</svg>`, small = (t, s, x, y, a) => `<g transform="translate(${x} ${y}) rotate(${a}) scale(.62)">${sprite(t, s, t === 'DR1' && 'richthofen')}</g>`;
  $('steps').innerHTML = [
    ['Pick a maneuver', 'Every plane has its own set of turns, slips and loops. Some turn tighter, some run faster.', mini('14R2').replace('<svg', '<svg x="-30" y="-32" width="60" height="64"')],
    ['Everyone moves at once', 'You choose without seeing what the others chose, so think about where they will be.', small('CAM', 'allied', -14, 12, -60) + small('DR1', 'central', 15, -13, 120)],
    ['The guns do the rest', 'If an enemy ends up in your sights, you fire. The closer you are, the worse for them.', '<path d="M-6 0H16" stroke="#fff" stroke-width="3" stroke-dasharray="6 4"/>' + small('SE5', 'allied', -19, 0, 0) + small('AL5', 'central', 20, 0, 0)],
  ].map(([t, p, o]) => `<div class="step">${pic(o)}<div><h3>${t}</h3><p>${p}</p></div></div>`).join('');
}


// ---------- Controls ----------
let lastPick = { c: '', t: 0 };
$('zin').onclick = () => zoomBy(.75); $('zout').onclick = () => zoomBy(1.33);
$('zfit').onclick = () => setMode('fit'); $('zall').onclick = () => setMode('all');
$('map').addEventListener('wheel', (e) => { e.preventDefault(); leaveMap(); zoomBy(e.deltaY > 0 ? 1.18 : .85); }, { passive: false });
// Hover and keyboard focus: a tip for every control, and a map preview for legal maneuvers.
const TIP = '[data-c],[data-tip],[data-burst]'; let tipFor = null;
// The card with a maneuver's details. It must never hide the player's plane, any hex a legal maneuver flies through or ends in, or another maneuver
// button, and it should stay put while the player compares maneuvers. So it goes to a corner of the map that is free of all of
// them, elsewhere on the map if no corner is, or next to the map, and it only moves when its place is no longer free.
let spot = null, tall = { key: '' };
function placeMove(el) {
  const t = $('tip'), map = $('map'), m = map.getScreenCTM(), box = $('mapbox').getBoundingClientRect(), p = me(), k = m.a, w = t.offsetWidth, gap = 8;
  // Room for the longest text of this turn, so the place suits every maneuver.
  const key = [S.game.turn, S.game.rng, S.bursts, S.tail, w].join();
  if (tall.key !== key) { const now = t.innerHTML; let h = 0; for (const b of $('chart').querySelectorAll('[data-c]')) { t.innerHTML = moveTip(b.dataset.c); h = Math.max(h, t.offsetHeight); } t.innerHTML = now; tall = { key, h }; }
  const h = tall.h, dot = (q, r) => { const [x, y] = pos(q, r); return [x * k + m.e, y * m.d + m.f]; }, hexes = (l) => [...new Map(l.map(x => [x.join(), dot(...x)])).values()];
  const mine = hexes([[p.q, p.r], ...myMoves().ok.flatMap(c => { const f = BM.fly(p.q, p.r, p.h, c); return [...f.path, [f.q, f.r]]; })]), others = hexes(S.game.planes.filter(x => x !== p && !x.out).map(x => [x.q, x.r]));
  const hit = (l, x, y, R1) => l.filter(([a, b]) => Math.hypot(a - Math.max(x, Math.min(x + w, a)), b - Math.max(y, Math.min(y + h, b))) < R1).length;
  const x0 = Math.max(box.left, 0) + gap, x1 = Math.min(box.right, innerWidth) - w - gap, y0 = Math.max(box.top, 0) + gap, y1 = Math.min(box.bottom, innerHeight) - h - gap, under = $('zoom').getBoundingClientRect();
  const free = (s) => !hit(mine, s.x, s.y, R * k * 1.15), fits = (s) => s.x >= gap - 1 && s.y >= gap - 1 && s.x + w <= innerWidth - gap + 1 && s.y + h <= innerHeight - gap + 1;
  const onMap = (s) => s.x >= x0 - 1 && s.x <= x1 + 1 && s.y >= y0 - 1 && s.y <= y1 + 1, chart = [...$('chart').querySelectorAll('[data-c]')].map(b => b.getBoundingClientRect()), onChart = (s) => chart.some(c => c.right > s.x && c.left < s.x + w && c.bottom > s.y && c.top < s.y + h);
  const put = (s) => { spot = s; t.style.left = s.x + 'px'; t.style.top = s.y + 'px'; };
  const e = el.getBoundingClientRect(), over = (s) => e.right > s.x && e.left < s.x + w && e.bottom > s.y && e.top < s.y + h; // tight: a small screen full of maneuvers
  if (spot && fits(spot) && free(spot) && (spot.tight ? !over(spot) : !onChart(spot)) && (onMap(spot) || spot.off)) return put(spot);
  const top = Math.max(y0, Math.min(under.bottom + gap, y1)), l = [];
  if (x1 >= x0 && y1 >= y0) {
    l.push({ x: x1, y: y1 }, { x: x0, y: y1 }, { x: x0, y: y0 }, { x: x1, y: top });
    for (let a = 0; a <= 12; a++) for (let b = 0; b <= 12; b++) l.push({ x: x0 + (x1 - x0) * a / 12, y: y0 + (y1 - y0) * b / 12 });
  }
  const good = l.filter(s => free(s) && !onChart(s)), corner = good.filter(s => l.indexOf(s) < 4), pool = corner.length ? corner : good;
  if (pool.length) return put(pool.map(s => [hit(others, s.x, s.y, R * k), s]).sort((a, b) => a[0] - b[0])[0][1]);
  // Beside the map: under it, over it, or under or over the maneuvers.
  const c = $('panel').getBoundingClientRect(), side = [[box.left + gap, box.bottom + gap], [box.right - w - gap, box.bottom + gap], [box.left + gap, box.top - h - gap], [c.left + gap, c.bottom + gap], [c.right - w - gap, c.bottom + gap], [c.left + gap, c.top - h - gap], [box.left + gap, innerHeight - h - gap], [e.left, e.top - h - gap], [e.left, e.bottom + gap]].map(([x, y]) => ({ x: Math.max(gap, Math.min(innerWidth - w - gap, x)), y, off: true })).filter(fits);
  const tight = side.find(s => free(s) && !over(s)); if (tight) tight.tight = onChart(tight);
  put(side.find(s => free(s) && !onChart(s)) || tight || side.sort((a, b) => hit(mine, a.x, a.y, R * k) - hit(mine, b.x, b.y, R * k))[0] || { x: gap, y: gap, off: true });
}
function showTip(el) {
  if (!el || busy && el.dataset.c) return hideTip();
  const t = $('tip'); tipFor = el;
  if (el.dataset.c) t.innerHTML = moveTip(el.dataset.c); else if (el.dataset.burst) t.innerHTML = burstTip(+el.dataset.burst); else t.textContent = el.dataset.tip;
  t.classList.toggle('move', !!el.dataset.c); t.hidden = false; if (el.dataset.c) return placeMove(el);
  const r = el.getBoundingClientRect(), w = t.offsetWidth, h = t.offsetHeight;
  t.style.left = Math.max(8, Math.min(innerWidth - w - 8, r.left + r.width / 2 - w / 2)) + 'px';
  t.style.top = (r.top - h - 8 > 4 ? r.top - h - 8 : Math.min(innerHeight - h - 8, r.bottom + 8)) + 'px';
}
function hideTip() { $('tip').hidden = true; tipFor = null; }
function preview(code) {
  if (busy || S.game.over || view !== null || me().out) return;
  const c = code && myMoves().ok.includes(code) ? code : S.sel; ghost = c ? ghostFor(c) : null; drawMap();
}
addEventListener('pointerover', (e) => {
  if (e.pointerType !== 'mouse') return; const el = e.target.closest && e.target.closest(TIP);
  if (el === tipFor) return; const was = tipFor && tipFor.dataset.c; showTip(el);
  if (el && el.dataset.c) preview(el.dataset.c); else if (was) preview(null);
});
document.documentElement.addEventListener('pointerleave', () => { if (tipFor && tipFor.dataset.c) preview(null); hideTip(); });
addEventListener('focusin', (e) => { const el = e.target.matches(':focus-visible') && e.target.closest(TIP); if (el) showTip(el); });
addEventListener('focusout', hideTip); addEventListener('scroll', hideTip, true); addEventListener('pointerdown', hideTip, true);
addEventListener('keydown', (e) => { if (e.key === 'Escape') { hideTip(); more(false); } });
// ---------- Pointing at the map ----------
// What a hex holds, using only what the player may know. Returns '' for an ordinary hex.
const row = (a, b) => `<div><span>${a}</span><span>${b}</span></div>`;
// Where t lies as seen from a, such as "ahead, to the right".
function bearing(a, t) {
  const [x, y] = BM.xy(t.q - a.q, t.r - a.r), [hx, hy] = BM.xy(...BM.DIR[a.h]), w = Math.atan2(hx * y - hy * x, hx * x + hy * y) * 180 / Math.PI, b = Math.abs(w), s = w > 0 ? 'right' : 'left';
  return b < 10 ? 'straight ahead' : b < 75 ? `ahead, to the ${s}` : b < 105 ? `to the ${s}` : b < 170 ? `behind, to the ${s}` : 'straight behind';
}
function planeTip(p, me0, brief) { // brief: several planes share the hex
  const d = BM.P[p.type], r = rel(p), show = known(p), upto = S.history.slice(0, view === null ? undefined : view + 1);
  let o = `<b>${r === 'me' ? 'You' : p.pilot.name}</b>${d.name}${r === 'me' ? '' : r === 'mate' ? ', your wingman' : ', enemy'}${aceOf(p) ? '' : p.pilot.level ? ', ' + p.pilot.level : ''}`;
  if (aceOf(p)) o += row(r === 'me' ? 'Flying as' : 'Real ace', r === 'me' ? aceOf(p).name : `${aceOf(p).kills} victories`);
  if (r !== 'me' && !me0.out) { const n = BM.dist(me0, p); o += row('From you', n ? `${n} hex${n > 1 ? 'es' : ''}, ${bearing(me0, p)}` : 'same hex'); }
  o += row('Last move', p.last ? `${p.last}, speed ${p.speed}` : 'none yet');
  if (show && brief) o += row('Boxes left', ['engine', 'wings', 'fuselage', 'tail'].map(k => `${k} ${p[k]}`).join(', '));
  else if (show) {
    for (const [k, n] of [['engine', 'Engine'], ['wings', 'Wings'], ['fuselage', 'Fuselage'], ['tail', 'Tail']]) o += row(n, `${p[k]} of ${d[k]}`);
    o += row('Fuel', `${p.fuel} of ${p.maxFuel}`);
  } else {
    let light = 0, heavy = 0; for (const t of upto) for (const l of t.log) if (l.shot && l.shot.target === p.seat && !l.shot.late) { light += l.shot.blue; heavy += l.shot.red; }
    o += row('Hits taken', light + heavy ? [light && `${light} light`, heavy && `${heavy} heavy`].filter(Boolean).join(', ') : 'none') + (brief ? '' : row('Damage and fuel', 'hidden'));
  }
  if (!brief) o += row(show ? 'Guns' : 'Guns when new', `${fwd(p)}${d.obs ? p.obs ? ' and observer' : ', observer out' : ''}`) + row('Points', `${p.score}${p.kills ? `, ${p.kills} kill${p.kills > 1 ? 's' : ''}` : ''}`);
  const now = [p.fire && 'On fire.', p.smoke && 'Smoking.', p.spin && 'Spinning.', show && p.jamF && 'Guns jammed.', show && BM.gliding(p) && 'Gliding.'];
  if (r === 'foe' && view === null && !S.game.over && !me0.out) now.push(BM.canTail(S.game.rules, me0, p) && 'You are in position to tail it.', BM.canTail(S.game.rules, p, me0) && 'It is in position to tail you.');
  const g = S.game.goal; if (g && g.seat === p.seat && !S.game.over) now.push('The goal depends on this plane.');
  const t = now.filter(Boolean).join(' '); return o + (t ? `<p>${t}</p>` : '');
}
function hexTip(q, r) {
  if (S.placing) return S.setup.place === 'area' && teamZone(foes()[0].side).some(h => h.q === q && h.r === r) ? `<b>Enemy start area</b>${foes().length > 1 ? 'The enemy planes start' : 'The enemy starts'} somewhere in here.` : '';
  const ps = view === null ? S.game.planes : S.history[view].after, mine = ps[S.seat], b = S.game.board, out = [];
  if (!BM.onBoard(b, q, r)) {
    const c = q + Math.floor(r / 2); if (Math.max(-c, c - b.w + 1, -r, r - b.h + 1) > 2) return '';
    const e = BM.edge(b, q, r), of = { west: 'allied', east: 'central' }[e], g = S.game.goal, aim = g && !S.game.over && g.kind !== 'hold' && S.game.planes[g.seat].side === of;
    if (!of) return `<b>The ${e} edge</b>Nobody's way home. A plane that leaves here is out of the fight and loses half its points.`;
    return `<b>${of === mine.side ? 'Your home edge' : 'The enemy\'s home edge'}</b>${of === mine.side ? g && !S.game.over && g.seat === S.seat && g.kind === 'hold' ? 'If you leave here, you keep your points but lose the goal.' : 'You can leave the fight here and keep your points.' : 'If you leave here, you lose half your points.'}${aim ? ` The ${BM.P[S.game.planes[g.seat].type].name} has to get out this way.` : ''}`;
  }
  const here = ps.filter(p => !p.out && p.q === q && p.r === r); here.forEach(p => out.push(planeTip(p, mine, here.length > 1)));
  const rec = S.history[view === null ? S.history.length - 1 : view];
  if (rec && !ghost) ps.forEach((p, i) => { if (gone(p) && !rec.before[i].out && p.q === q && p.r === r) out.push(`<b>${who(p)}</b>${ending(p, rec.log.find(l => l.end && l.seat === i) || {}, rec)}`); });
  const g = goalNow(); if (g && g.spots) g.spots.forEach(([x, y], k) => { if (BM.dist({ q, r }, { q: x, r: y }) <= 1) out.push(`<b>Camera mark</b>${g.got.includes(k) ? 'Already photographed.' : `The ${BM.P[ps[g.seat].type].name} takes the picture by flying through any hex in this circle.`}`); });
  if (out.length) return out.join('<hr>');
  const now = view === null && !busy, me1 = ghost && now ? { ...mine, ...ghost } : mine, t = { q, r, h: 0 }, reach = (p) => !p.out && BM.dist(p, t) && ((fwd(p) && BM.bears(p, t, 'fwd')) || (p.obs && BM.bears(p, t, 'obs')));
  if (ghost && now && ghost.q === q && ghost.r === r) return `<b>Where you will be</b>You end ${S.sel && BM.fly(mine.q, mine.r, mine.h, S.sel).q === q && BM.fly(mine.q, mine.r, mine.h, S.sel).r === r ? S.sel : 'this maneuver'} here.`;
  if (!$('arcs').checked || S.game.over) return '';
  if (reach(me1)) { const n = BM.dist(me1, t); return `<b>Your gun range</b>${n} hex${n > 1 ? 'es' : ''} from ${me1 === mine ? 'you' : 'where you end this move'}. Everyone moves before the guns fire, so what counts is who is here afterward.`; }
  const by = me1 === mine ? ps.filter(p => rel(p) === 'foe' && reach(p)) : [];
  return by.length ? `<b>Enemy gun range</b>${list(by.map(p => p.pilot.name))} ${by.length > 1 ? 'point their guns' : 'points guns'} here now, but will move before firing.` : '';
}
function hexAt(e) {
  const m = $('map').getScreenCTM(); if (!m) return null; const p = new DOMPoint(e.clientX, e.clientY).matrixTransform(m.inverse());
  const r0 = Math.round((p.y - PAD - V * .67) / V); let best = null;
  for (let r = r0 - 1; r <= r0 + 1; r++) { const q = Math.round((p.x - PAD) / U - .5 - r / 2), [x, y] = pos(q, r), d = Math.hypot(x - p.x, y - p.y); if (!best || d < best.d) best = { q, r, d }; }
  return best;
}
let over = null; // the hex under the pointer, and where the pointer is
function pointMap(e, force) {
  const h = busy ? null : hexAt(e), key = h && h.q + ',' + h.r; if (!force && over && over.key === key) { over.e = e; if (!$('tip').hidden) placeTip(e); return; }
  const html = h ? hexTip(h.q, h.r) : ''; over = { key, e }; const t = $('tip'); tipFor = null;
  $('spot').innerHTML = html && BM.onBoard(S.game.board, h.q, h.r) ? `<polygon points="${hexPts(...pos(h.q, h.r), R)}" fill="none" stroke="#fffdf0" stroke-width="4"/>` : '';
  t.hidden = !html; if (html) { t.innerHTML = html; placeTip(e); }
}
function placeTip(e) {
  const t = $('tip'), w = t.offsetWidth, h = t.offsetHeight, x = e.clientX + 22, y = e.clientY + 22;
  t.style.left = Math.max(8, x + w > innerWidth - 8 ? e.clientX - w - 22 : x) + 'px'; t.style.top = Math.max(8, Math.min(innerHeight - h - 8, y)) + 'px';
}
function leaveMap() { if (!over) return; over = null; $('spot').innerHTML = ''; $('tip').hidden = true; }
$('map').addEventListener('pointerleave', leaveMap);
// A tap shows the same information. The next touch anywhere hides it.
$('map').addEventListener('click', (e) => { if (S.placing) { const h = !panned && hexAt(e); if (h) moveStart(h.q, h.r); } if (!panned && e.pointerType && e.pointerType !== 'mouse') pointMap(e, true); });
addEventListener('pointerdown', (e) => { if (e.pointerType !== 'mouse') leaveMap(); }, true);
let drag = null, panned = false; const fingers = new Map(); let pinch = null;
// Two fingers zoom the map around the point between them, and move it along.
const span = () => { const [a, b] = [...fingers.values()]; return { d: Math.max(20, Math.hypot(a.x - b.x, a.y - b.y)), x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 }; };
function startPinch() {
  leaveMap(); cancelAnimationFrame(camRaf); if (mode !== 'hand') setMode('hand'); drag = null; panned = true;
  const s = span(), v = $('map').viewBox.baseVal, box = $('map').getBoundingClientRect(), k = v.width / box.width;
  pinch = { d: s.d, w: v.width, h: v.height, px: v.x + (s.x - box.left) * k, py: v.y + (s.y - box.top) * k };
}
function movePinch() {
  const s = span(), box = $('map').getBoundingClientRect(), w = Math.min(full.w * 1.3, Math.max(240, pinch.w * pinch.d / s.d)), h = w * pinch.h / pinch.w, k = w / box.width;
  setCam({ x: pinch.px + (box.width / 2 - (s.x - box.left)) * k, y: pinch.py + (box.height / 2 - (s.y - box.top)) * k, w, h });
}
$('map').addEventListener('pointerdown', (e) => { fingers.set(e.pointerId, { x: e.clientX, y: e.clientY }); if (fingers.size === 2) startPinch(); if (fingers.size > 1) return; panned = false; drag = { x: e.clientX, y: e.clientY, x0: e.clientX, y0: e.clientY }; $('map').setPointerCapture(e.pointerId); });
$('map').addEventListener('pointermove', (e) => {
  if (fingers.has(e.pointerId)) fingers.set(e.pointerId, { x: e.clientX, y: e.clientY }); if (pinch) { if (fingers.size > 1) movePinch(); return; }
  if (!drag) { if (e.pointerType === 'mouse') pointMap(e); return; } const dx = e.clientX - drag.x, dy = e.clientY - drag.y; if (mode !== 'hand' && Math.hypot(dx, dy) < 6) return;
  leaveMap(); cancelAnimationFrame(camRaf); if (mode !== 'hand') setMode('hand'); const k = $('map').viewBox.baseVal.width / $('map').clientWidth;
  setCam({ ...cam, x: cam.x - dx * k, y: cam.y - dy * k }); if (Math.hypot(e.clientX - drag.x0, e.clientY - drag.y0) > 8) panned = true; Object.assign(drag, { x: e.clientX, y: e.clientY });
});
for (const t of ['pointerup', 'pointercancel']) $('map').addEventListener(t, (e) => { drag = null; fingers.delete(e.pointerId); if (fingers.size < 2) pinch = null; });
const mapSize = new ResizeObserver(() => { if (cam && $('map').clientWidth) setCam(cam); }); mapSize.observe($('mapbox'));
$('chart').addEventListener('click', (e) => {
  const b = e.target.closest('[data-c]'); if (!b || busy || S.game.over) return;
  const twice = b.dataset.c === lastPick.c && e.timeStamp - lastPick.t < 450; lastPick = { c: b.dataset.c, t: e.timeStamp };
  if (twice && b.dataset.c === S.sel) return commit();
  if (b.getAttribute('aria-disabled') === 'true') { $('why').className = 'bad'; $('why').textContent = `${b.dataset.c}: ${view !== null ? 'go back to the latest turn to choose a move.' : myMoves().why[b.dataset.c]}`; return; }
  pick(b.dataset.c); $('chart').querySelector(`[data-c="${b.dataset.c}"]`).focus({ preventScroll: true });
});
$('commit').onclick = commit; $('skip').onclick = skip;
$('hint').addEventListener('click', (e) => { const b = e.target.closest('[data-tail]'); if (!b || busy || view !== null || S.tail !== null) return; S.tail = +b.dataset.tail; save(); drawChart(); drawRest(); });
$('table').addEventListener('click', (e) => { const b = e.target.closest('[data-find]'); if (!b || S.placing) return; const p = (view === null ? S.game.planes : S.history[view].after)[+b.dataset.find], [x, y] = pos(p.q, p.r); setMode('hand'); glide({ x, y, w: 520, h: 380 }); });
$('order').addEventListener('change', () => { const v = [1, 2, 3].map(k => $('b' + k).value); S.bursts = v[0] + v.join(''); save(); if (!busy) drawChart(); });
$('arcs').onchange = drawMap;
$('cards').addEventListener('toggle', (e) => { const k = e.target.dataset.ace; if (k !== undefined) openAces[e.target.open ? 'add' : 'delete'](+k); }, true); // stays open when the cards are redrawn
const look = (k) => { S.fresh = false; if (rolling) return; view = k >= S.history.length - 1 ? null : Math.max(0, k); draw(); };
$('first').onclick = () => look(0);
$('back').onclick = () => look((view === null ? S.history.length - 1 : view) - 1);
$('fwd').onclick = () => look(view + 1);
$('live').onclick = () => look(1e9);
$('again').onclick = () => play(S.history[view === null ? S.history.length - 1 : view], view);
$('helpBtn').onclick = () => $('help').showModal();
$('helpOk').onclick = () => $('help').close();
$('cancel').onclick = () => $('setup').close();
// The New duel form. rows holds one entry per plane: yours first on your side, then wingmen, and the enemies.
let rows = null; const MAX = 9, openAces = new Set();
const asList = (l, sel) => `<option value="">Yourself</option>${l.map(a => `<option value="${a.id}"${a.id === sel ? ' selected' : ''}>${a.name}, ${a.kills} victories</option>`).join('')}`;
const other = (side) => side === 'allied' ? 'central' : 'allied', usual = { allied: ['CAM', 'SE5', 'S13', 'SNI', 'N28'], central: ['DR1', 'DV7', 'AL5', 'PF3', 'SS3'] };
function drawForm() {
  const opt = (m, sel) => Object.entries(m).map(([k, n]) => `<option value="${k}"${String(k) === String(sel) ? ' selected' : ''}>${n}</option>`).join('');
  const planes = (sel) => ['allied', 'central'].map(s => `<optgroup label="${s === 'allied' ? 'Allied' : 'Central'}">${opt(Object.fromEntries(Object.entries(BM.P).filter(([, d]) => d.side === s).map(([k, d]) => [k, d.name])), sel)}</optgroup>`).join('');
  const row = (t, k) => { const r = rows[t][k], you = t === 'mine' && !k, n = t === 'mine' ? `Wingman${rows.mine.length > 2 ? ' ' + k : ''}` : `Enemy${rows.foes.length > 1 ? ' ' + (k + 1) : ''}`;
    return `<div class="unit"><label>${you ? 'Your' : n} plane<select data-row="${t},${k},type">${planes(r.type)}</select></label>${you ? '' : `<label>${n} pilot<select data-row="${t},${k},level">${opt({ ...LEVELS, ace: Aces.flew(r.type, null, t === 'foes').length ? 'Any ace' : 'Ace' }, r.ace ? '' : r.level)}${Aces.flew(r.type, null, t === 'foes').length ? `<optgroup label="A real ace">${Aces.flew(r.type, null, t === 'foes').map(a => `<option value="@${a.id}"${r.ace === a.id ? ' selected' : ''}>${Aces.last(a)}, ${a.kills} victories</option>`).join('')}</optgroup>` : ''}</select></label>`}${you || (t === 'foes' && rows.foes.length < 2) ? '' : `<button data-drop="${t},${k}" aria-label="Remove ${n.toLowerCase()}" data-tip="Remove this plane">×</button>`}</div>`; };
  const flyAs = (() => { const l = Aces.flew(rows.mine[0].type); return l.length ? `<label>Fly as<select data-row="mine,0,ace">${asList(l, rows.mine[0].ace)}</select></label>` : ''; })();
  const size = rows.mine.length === rows.foes.length ? rows.mine.length : 0;
  $('form').innerHTML = `<div id="sizes" role="group" aria-label="Size of the fight">${[1, 2, 3, 4, 6].map(n => `<button data-size="${n}" aria-pressed="${n === size}">${n} against ${n}</button>`).join('')}</div>
  <div class="team"><h3>Your side</h3>${rows.mine.map((_, k) => row('mine', k) + (k ? '' : flyAs)).join('')}<button data-add="mine" ${rows.mine.length >= MAX ? 'disabled' : ''}>Add a wingman</button></div>
  <div class="team"><h3>Enemy side</h3>${rows.foes.map((_, k) => row('foes', k)).join('')}<button data-add="foes" ${rows.foes.length >= MAX ? 'disabled' : ''}>Add an enemy</button></div>
  <label>Fuel, all planes<select data-opt="fuel">${opt(TANKS, rows.fuel)}</select></label>
  <label>Map size<select data-opt="board">${opt({ auto: 'Fits the fight', ...SIZES }, rows.board)}</select></label>
  <label style="grid-column:1/-1">Starting positions<select data-opt="place">${opt(PLACES, rows.place)}</select></label>
  <label style="grid-column:1/-1">Rules<select data-opt="rules">${opt(RULES, rows.rules)}</select></label>`;
}
// The scenario list. pickS holds the chosen scenario, the plane you fly in it, and your settings.
const TANKS = { 1: 'Normal tank', 2: 'Double', 3: 'Triple', 4: 'Four times', 5: 'Five times' }, SIZES = { small: 'Small, 17 by 11', medium: 'Medium, 23 by 15', large: 'Large, 29 by 19', huge: 'Very large, 37 by 25' };
const own = (s) => ({ id: s.id, seat: s.lead || 0, fuel: s.fuel, board: s.board, place: s.place || 'exact', as: null });
const PLACES = { exact: 'Fixed: planes line up for you', area: 'Your side: choose a hex near your own edge', free: 'Anywhere: planes are scattered over the map' };
const firstLevel = Store.level() || 'cadet'; Store.level(firstLevel); // somebody new starts as a cadet
let pickS = { ...own(Scenarios.LIST[0]), level: firstLevel, rules: 'advanced' }, kind = 'scenario';
const count = (types) => list([...new Set(types)].map(t => { const n = types.filter(x => x === t).length; return (n > 1 ? n + ' × ' : '') + BM.P[t].name; }));
function drawScenes() {
  const opt = (m, sel) => m.map(([k, n]) => `<option value="${k}"${String(k) === String(sel) ? ' selected' : ''}>${n}</option>`).join('');
  $('scenes').innerHTML = Scenarios.LIST.map(s => {
    const on = s.id === pickS.id, all = Scenarios.types(s), n = s.allied.length, canBe = on ? Aces.flew(all[pickS.seat], Scenarios.when(s)) : [];
    const seats = (from, to) => all.map((t, i) => [i, t]).filter(([i, t]) => i >= from && i < to && all.indexOf(t, from) === i).map(([i, t]) => [i, BM.P[t].name]);
    return `<button class="scene" data-scene="${s.id}" aria-pressed="${on}">${s.name}<small>${s.date}, ${n} against ${s.central.length}</small></button>${!on ? '' : `<div class="brief"><p>${s.story}</p>${s.past ? `<p class="past">${s.past}</p>` : ''}
      <p><b>Allied:</b> ${count(s.allied)}<br><b>Central:</b> ${count(s.central)}<br><b>Goal:</b> ${Scenarios.goalText(s.goal, Scenarios.setup(s).planes, pickS.seat)}</p><div class="picks">
      <label>You fly<select data-pick="seat"><optgroup label="Allied">${opt(seats(0, n), pickS.seat)}</optgroup><optgroup label="Central">${opt(seats(n, all.length), pickS.seat)}</optgroup></select></label>
      ${canBe.length ? `<label>Fly as<select data-pick="as">${asList(canBe, pickS.as === null ? (s.aces || {})[pickS.seat] : pickS.as)}</select></label>` : ''}
      <label>Difficulty<select data-pick="level">${opt(Levels.ORDER.map(k => [k, Levels.LIST[k].name]), pickS.level)}</select></label>
      <label>Rules<select data-pick="rules">${opt(Object.entries(RULES), pickS.rules)}</select></label>
      <label>Fuel, all planes<select data-pick="fuel">${opt(Object.entries(TANKS), pickS.fuel)}</select></label>
      <label>Map size<select data-pick="board">${opt(Scenarios.boards(s).map(b => [b, SIZES[b]]), pickS.board)}</select></label>
      <label>Starting positions<select data-pick="place">${opt(Scenarios.places(s).map(p => [p, p === 'exact' ? 'Fixed by the scenario' : PLACES[p]]), pickS.place)}</select></label></div>
      <p class="odds"><b>${Levels.LIST[pickS.level].name}:</b> ${Levels.LIST[pickS.level].mission}</p><p class="odds">${pickS.fuel !== s.fuel || pickS.board !== s.board || pickS.place !== (s.place || 'exact') ? 'The rating only fits the scenario\'s own fuel, map and starting positions.' : `<b>${Scenarios.chances(s, pickS.seat)}</b> for your side ${pickS.level === 'veteran' ? '' : 'on Veteran'}, going by test fights between computer pilots.${{ cadet: ' Cadet is easier.', ace: ' Ace is harder.' }[pickS.level] || ''}`.replace(' ,', ',')}</p></div>`}`;
  }).join('');
}
function showKind(k) {
  kind = k; $('scenes').hidden = k !== 'scenario'; $('form').hidden = k !== 'own';
  for (const b of $('kind').children) b.setAttribute('aria-pressed', b.dataset.kind === k);
  if (k === 'own') drawForm(); else drawScenes();
}
$('kind').addEventListener('click', (e) => { const b = e.target.closest('[data-kind]'); if (b) showKind(b.dataset.kind); });
$('scenes').addEventListener('click', (e) => {
  const b = e.target.closest('[data-scene]'); if (!b || b.dataset.scene === pickS.id) return; Object.assign(pickS, own(Scenarios.get(b.dataset.scene)));
  drawScenes(); const a = $('scenes').querySelector(`[data-scene="${pickS.id}"]`); a.focus({ preventScroll: true }); a.scrollIntoView({ block: 'nearest' }); a.nextElementSibling.scrollIntoView({ block: 'nearest' });
});
$('scenes').addEventListener('change', (e) => { const k = e.target.dataset.pick; if (!k) return; if (k === 'seat') pickS.as = null; pickS[k] = k === 'seat' || k === 'fuel' ? +e.target.value : e.target.value; if (k === 'level') Store.level(pickS.level); drawScenes(); $('scenes').querySelector(`[data-pick="${k}"]`).focus(); });
function resize(t, n) {
  const l = rows[t], side = t === 'mine' ? BM.P[rows.mine[0].type].side : other(BM.P[rows.mine[0].type].side);
  while (l.length > n) l.pop();
  while (l.length < n) l.push({ type: usual[side][l.length % 5], level: l.length ? l[l.length - 1].level || 'veteran' : 'veteran' });
}
// Opens the New fight screen on one of its two tabs. chosen: keep the scenario already picked instead of the last one flown.
function openSetup(k, chosen) {
  const from = S && !S.replay && !S.setup.campaign, s = from ? S.setup : { scenario: undefined, rules: 'advanced', fuel: 2, planes: [{ type: 'CAM', side: 'allied', pilot: {} }, { type: 'DR1', side: 'central', pilot: { level: 'veteran' } }] };
  const seat = from ? S.seat : 0, side = s.planes[seat].side, pick = (p) => ({ type: p.type, level: p.pilot.guest ? 'veteran' : p.pilot.level, ace: s.scenario === null && p.pilot.pick || '' });
  rows = { mine: [pick(s.planes[seat]), ...s.planes.filter((p, i) => p.side === side && i !== seat).map(pick)], foes: s.planes.filter(p => p.side !== side).map(pick), fuel: s.fuel, rules: s.rules, board: s.board || 'auto', place: s.scenario === null && s.place || 'area' };
  const c = Scenarios.get(s.scenario);
  if (c && !chosen) pickS = { id: c.id, seat, level: Levels.of(s.level), rules: s.asked || s.rules, fuel: s.goal || !c.goal ? s.fuel : c.fuel, board: Scenarios.boards(c).includes(s.board) ? s.board : c.board, place: s.place || c.place || 'exact', as: (s.planes[seat].pilot.pick || '') === ((c.aces || {})[seat] || '') ? null : s.planes[seat].pilot.pick || '' };
  const kept = side0() || S && S.setup.campaign ? Store.load() : S, risk = kept && kept.history.length && !kept.game.over;
  $('replaces').hidden = !risk; $('replaces').textContent = risk ? `Starting a new fight replaces the one you have in progress, now at turn ${kept.game.turn}.` : '';
  showKind(k || (s.scenario === null ? 'own' : 'scenario')); $('setup').showModal();
  if (kind === 'scenario') $('scenes').querySelector('[aria-pressed=true]').scrollIntoView({ block: 'nearest' });
}
$('newBtn').onclick = () => openSetup();
$('form').addEventListener('change', (e) => {
  const d = e.target.dataset; if (d.opt) rows[d.opt] = d.opt === 'fuel' ? +e.target.value : e.target.value;
  if (d.row) { const [t, k, f] = d.row.split(','); const r = rows[t][k], v = e.target.value;
    if (f === 'level') { r.ace = v[0] === '@' ? v.slice(1) : ''; r.level = r.ace ? 'ace' : v; } else r[f] = v;
    if (f === 'type' && !Aces.plane(r.ace, v)) r.ace = '';
    if (r.ace) for (const x of [...rows.mine, ...rows.foes]) if (x !== r && x.ace === r.ace) x.ace = ''; // nobody can be in two planes
    drawForm(); const again = $('form').querySelector(`[data-row="${d.row}"]`); if (again) again.focus(); }
});
$('form').addEventListener('click', (e) => {
  const b = e.target.closest('button'); if (!b) return; const d = b.dataset;
  if (d.size) { resize('mine', +d.size); resize('foes', +d.size); } else if (d.add) resize(d.add, rows[d.add].length + 1); else if (d.drop) { const [t, k] = d.drop.split(','); rows[t].splice(+k, 1); } else return;
  drawForm(); const again = $('form').querySelector(d.size ? `[data-size="${d.size}"]` : `[data-add="${d.add || d.drop.split(',')[0]}"]`); if (again) again.focus();
});
// ---------- Campaign ----------
let war = null, fresh = null, tab = 'top', everyone = false, asking = null; // the campaign; the new pilot's form, when open
const loadWar = () => { try { return Campaign.upgrade(Store.campaign()); } catch (e) { return null; } };
const picture = (type, side) => `<svg viewBox="-38 -31 76 62" aria-hidden="true"><g transform="rotate(-90)">${sprite(type, side)}</g></svg>`;
function campaignLine() {
  const c = loadWar(); if (!c) return 'Follow one pilot through the war, mission by mission, with the real aces around you.'; const e = Campaign.me(c), d = document.createElement('i');
  d.textContent = `${e.name}, ${e.kills} ${e.kills === 1 ? 'victory' : 'victories'}, ${c.over ? c.over === 'dead' ? 'killed in action' : 'war over' : Campaign.say(c.mission ? c.mission.day : c.day)}`; return d.innerHTML;
}
const keepWar = () => { if (!Store.keepCampaign(war)) $('hqBody').insertAdjacentHTML('afterbegin', '<section>Your browser has no room to save this campaign. Delete a saved battle to make room.</section>'); };
function drawHq() {
  war = loadWar(); const f = Store.load(true); let flight = !!(war && war.mission && f && f.setup.campaign && f.setup.campaign.n === war.mission.n && f.setup.campaign.war === war.key);
  // A finished mission is counted here, once, however the player got back.
  if (flight && f.game.over) { Campaign.finish(war, f.setup, f.game, f.history); Store.dropMission(); keepWar(); flight = false; } else if (f && !flight) Store.dropMission();
  if (!war && !fresh) fresh = newPilot(); if (fresh && fresh.again && (!war || war.over !== 'dead')) fresh = war ? null : newPilot();
  $('hqBody').innerHTML = fresh ? HQ.form(fresh, RULES, picture, fresh.again ? war : null) + (war ? '<p class="quit"><button data-hq="cancel">Back to my campaign</button></p>' : '') : HQ.page(war, { inFlight: flight, picture, tab, all: everyone }) + cloudLine();
}
const NEWBIE = { british: 'Lt. Newcomer', american: 'Lt. Newcomer', french: 'S/Lt. Newcomer', german: 'Ltn. Newcomer' };
const newPilot = (again) => { const f = { name: NEWBIE.british, service: 'british', from: '1917-01', squad: '', rules: 'advanced', level: Store.level() || 'cadet', again: !!again }; if (again) { f.level = war.level; f.service = Campaign.me(war).service; f.rules = war.rules; f.squad = Campaign.me(war).squad; } return fit(f); };
// Keeps the choices possible: a start this country has, and a squadron that exists by then.
function fit(f) {
  if (Object.values(NEWBIE).includes(f.name)) f.name = NEWBIE[f.service];
  if (!f.again && !Campaign.STARTS[f.service].starts.includes(f.from)) f.from = Campaign.STARTS[f.service].starts[0];
  const l = Campaign.choices(f.service, f.again ? Campaign.month(war.day) : f.from); if (!l.includes(f.squad)) f.squad = l[0]; return f;
}
$('hq').addEventListener('input', (e) => { if (e.target.dataset.new === 'name') fresh.name = e.target.value; });
$('hq').addEventListener('change', (e) => { if (e.target.id === 'level') { Campaign.setLevel(war, e.target.value); Store.level(war.level); keepWar(); drawHq(); return $('level').focus({ preventScroll: true }); } const k = e.target.dataset.new; if (!k || k === 'name') return; fresh[k] = e.target.value; fit(fresh); drawHq(); $('hqBody').querySelector(`[data-new="${k}"]`).focus(); });
$('hq').addEventListener('click', (e) => {
  const b = e.target.closest('[data-hq],[data-tab]'); if (!b) return; const k = b.dataset.hq;
  if (b.dataset.tab) { tab = b.dataset.tab; everyone = false; drawHq(); return $('hqBody').querySelector(`[data-tab="${tab}"]`).focus({ preventScroll: true }); }
  if (k === 'home') return open('home'); if (k === 'account') return openAccount(); if (k === 'all') { everyone = !everyone; return drawHq(); }
  if (k === 'fly') { const f = Store.load(true); if (f) return open('mission'); const s = Campaign.setup(war, war.rules); s.campaign.war = war.key; return begin(s); }
  if (k === 'fresh') { // a running campaign asks first
    if (war && !war.over && asking !== 'fresh') { asking = 'fresh'; b.textContent = 'This ends your campaign for good. Sure?'; return; } fresh = newPilot(); }
  else if (k === 'again') fresh = newPilot(true); else if (k === 'cancel') fresh = null;
  else if (k === 'start' || k === 'enlist') {
    const name = Battles.words(fresh.name, 28) || NEWBIE[fresh.service];
    if (k === 'start') { war = Campaign.start({ name, service: fresh.service, from: fresh.from, squad: fresh.squad, level: fresh.level, seed: Math.floor(Math.random() * 4294967296) }); war.key = Math.random().toString(36).slice(2, 10); tab = 'top'; Store.dropMission(); } else Campaign.enlist(war, name, fresh.squad);
    if (k === 'enlist') Campaign.setLevel(war, fresh.level); Store.level(fresh.level); war.rules = fresh.rules; fresh = null; keepWar();
  } else if (k === 'join' || k === 'stay') { Campaign.answer(war, k === 'join'); keepWar();
  } else if (k === 'rest') { Campaign.rest(war); keepWar(); } else if (k === 'wait') { Campaign.wait(war); keepWar(); } else if (k === 'stand') { Campaign.standIn(war, $('standIn').value); keepWar(); }
  asking = null; drawHq(); scrollTo(0, 0);
});
// ---------- Version ----------
// Version.NOW comes with the code in this page, so it is what is really running. version.json on the site says what the newest one is.
for (const b of document.querySelectorAll('.ver')) { b.textContent = 'v' + Version.NOW; b.setAttribute('aria-label', `Version ${Version.NOW}. What's new`); b.onclick = () => $('news').showModal(); }
$('newsList').innerHTML = Version.NEWS.map((n, i) => `<h3>v${n.v}${i ? '' : ', the one you are playing'}</h3><ul>${n.what.map(t => `<li>${t}</li>`).join('')}</ul>`).join('');
$('newsOk').onclick = () => $('news').close();
let asked = 0;
async function checkNewer() {
  if (!/^http/.test(location.protocol) || Date.now() - asked < 6e5) return; asked = Date.now();
  try {
    const r = await fetch('version.json?' + asked, { cache: 'no-store' }), v = r.ok && (await r.json()).version; if (!Version.newer(v, Version.NOW)) return;
    for (const b of document.querySelectorAll('.newer')) { b.hidden = false; b.textContent = `Update to v${v}`; b.dataset.tip = 'Loads the new version. Your fight is kept'; b.onclick = update; }
  } catch (e) {} // offline, or a copy without a version file
}
async function update() { save(); try { await fetch(location.pathname + location.search, { cache: 'reload' }); } catch (e) {} location.reload(); }
checkNewer(); document.addEventListener('visibilitychange', () => { if (!document.hidden) checkNewer(); });
// ---------- Problem reports ----------
const oops = []; addEventListener('error', (e) => { if (oops.length < 5) oops.push(`${e.message} (${String(e.filename).split('/').pop()}:${e.lineno})`); });
let packed = '';
function writeReport() {
  const plain = (html) => { const d = document.createElement('div'); d.innerHTML = html; return d.textContent; }, d = S.draft || {};
  $('bugOut').value = `Iron & Laurel: problem report\nFrom: ${d.name || '(no name)'}\nWhat went wrong: ${d.text || '(nothing written)'}\n
Fight: ${S.game.planes.map(p => `${who(p)} in ${BM.P[p.type].name} (${p.side}${p.pilot.level ? ', ' + p.pilot.level : ''})`).join('; ')}. Rules: ${RULES[S.game.rules].split(':')[0]}, fuel x${S.setup.fuel}
${Scenarios.get(S.setup.scenario) ? `Scenario: ${Scenarios.get(S.setup.scenario).name}\n` : ''}Turns flown: ${S.history.length}${view === null ? '' : `, looking back at turn ${S.history[view].turn}`}${S.game.over ? ', fight over' : ''}
Under the map: ${plain($('report').innerHTML.replace(/<button.*?<\/button>/g, '').replace(/<\/(p|h2|button)>/g, ' ')).replace(/\s+/g, ' ').trim()}
Game version: v${Version.NOW}
Browser: ${navigator.userAgent}, window ${innerWidth}x${innerHeight}${oops.length ? '\nErrors: ' + oops.join('; ') : ''}\n
Duel data, please keep this part:\n${packed}\n`;
}
$('bugBtn').onclick = async () => {
  const d = S.draft || {}; let name = d.name || ''; try { name = name || localStorage.getItem('blue-max-tester') || ''; } catch (e) {} name = name || Account.name || '';
  S.draft = { name, text: d.text || '' }; $('bugName').value = name; $('bugText').value = S.draft.text; $('bugSaid').textContent = ''; $('bugCopy').disabled = true;
  $('bug').showModal(); packed = await Report.pack(S); writeReport(); $('bugCopy').disabled = false;
};
$('bug').addEventListener('input', () => { S.draft = { name: $('bugName').value.trim(), text: $('bugText').value.trim() }; try { localStorage.setItem('blue-max-tester', S.draft.name); } catch (e) {} save(); writeReport(); $('bugSaid').textContent = ''; });
$('bugCopy').onclick = async () => {
  if (!$('bugText').value.trim()) { $('bugSaid').textContent = 'Write a few words about what went wrong first.'; $('bugText').focus(); return; }
  try { await navigator.clipboard.writeText($('bugOut').value); $('bugSaid').textContent = 'Copied. Now paste it into a message to whoever invited you.'; S.draft.text = ''; save(); } // the next report starts empty
  catch (e) { $('bug').querySelector('details').open = true; $('bugOut').focus(); $('bugOut').select(); $('bugSaid').textContent = 'Your browser blocked copying. The report is selected, so copy it with Ctrl+C or Cmd+C.'; }
};
$('bugClose').onclick = () => $('bug').close();
$('start').onclick = () => {
  $('setup').close();
  if (kind === 'scenario') return begin({ ...Scenarios.setup(Scenarios.get(pickS.id), pickS.seat, { rules: pickS.rules, fuel: pickS.fuel, board: pickS.board, place: pickS.place, level: pickS.level, as: pickS.as }) });
  const side = BM.P[rows.mine[0].type].side, ai = (s) => (r) => ({ type: r.type, side: s, pilot: { kind: 'ai', level: r.level || 'veteran', ...(r.ace ? { pick: r.ace } : {}) } });
  begin({ scenario: null, rules: rows.rules, fuel: rows.fuel, place: rows.place, board: rows.board === 'auto' ? undefined : rows.board, planes: [{ type: rows.mine[0].type, side, pilot: { id: 'me', name: 'You', kind: 'human', ...(rows.mine[0].ace ? { pick: rows.mine[0].ace } : {}) } }, ...rows.mine.slice(1).map(ai(side)), ...rows.foes.map(ai(other(side)))] });
};
addEventListener('keydown', (e) => { if (e.key === 'Enter' && e.target === document.body) commit(); });
// While choosing a start, the arrow keys move the plane as well.
addEventListener('keydown', (e) => {
  const d = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.key]; if (!d || !S || !S.placing || $('fight').hidden || document.querySelector('dialog[open]') || /SELECT|INPUT|TEXTAREA/.test(e.target.tagName)) return;
  e.preventDefault(); const p = me(), r = p.r + d[1], c = p.q + Math.floor(p.r / 2) + d[0]; moveStart(c - Math.floor(r / 2), r);
});

// ---------- Accounts ----------
// The sign-in button, the account window, and what happens on screen when saves arrive from another device.
const G = '<svg viewBox="0 0 48 48" aria-hidden="true"><path fill="#EA4335" d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z"/><path fill="#4285F4" d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z"/><path fill="#FBBC05" d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z"/><path fill="#34A853" d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z"/></svg>';
const SAYS = { saved: 'Everything is saved to your account.', saving: 'Saving to your account.', offline: 'Your account can\'t be reached right now. Your saves are safe on this device and go online by themselves when it\'s back.', expired: 'You have been signed out. Sign in again to keep saving online. Your saves are still on this device.',
  old: 'Your account has a save from a newer version of the game. Reload this page to get that version.', full: 'This browser has no room for the saves in your account. Delete a saved battle to make room.', undecided: 'This device and your account hold two different campaigns. Choose which one to keep.' };
let acView = '', sureOut = false, asked1 = false; const esc = (t) => String(t).replace(/[&<>"]/g, c => `&#${c.charCodeAt(0)};`), shown = () => Account.on && (Online.open || !!Account.user || Account.state !== 'guest' || location.hash === '#account' || asked1);
function drawWho() {
  if (location.hash === '#account') asked1 = true; const b = $('who'), st = Account.state, bad = ['expired', 'old', 'full', 'undecided'].includes(st); b.hidden = !shown();
  b.className = bad ? 'warn' : ''; b.textContent = st === 'expired' ? 'Sign in again' : Account.user ? Account.name || 'Choose a name' : 'Sign in'; const c = $('hqBody').querySelector('.cloud'); if (c) c.outerHTML = cloudLine();
  if ($('account').open && acView === 'you') $('acState').textContent = SAYS[st] || '';
}
const cloudLine = () => !shown() ? '' : `<p class="cloud">${Account.user || Account.state === 'expired' ? SAYS[Account.state] || '' : 'This campaign is saved on this device only.'}${Account.state === 'undecided' ? '<button data-hq="account">Choose</button>' : Account.user ? '' : '<button data-hq="account">Sign in</button>'}</p>`;
function openAccount(v) {
  acView = v || (!Account.user ? 'in' : Account.name ? 'you' : 'name'); if (Account.state === 'undecided' && !v) return Account.sync(); sureOut = false; $('acSaid').textContent = '';
  const go = (t) => { $('acGo').innerHTML = t; };
  if (acView === 'in') { $('acT').textContent = Account.state === 'expired' ? 'Sign in again' : 'Play on any device'; $('acBody').innerHTML = `<p>Sign in and your campaign, your fight in progress and your saved battles follow you to any phone, tablet or computer. What you have on this device comes along.</p><button id="google">${G}Continue with Google</button><small>We get your name, email address and profile picture from Google, never your mail or files. Other players only ever see the name you choose here. You don't need an account to play.</small>`; go('<button data-ac="close">Not now</button>'); }
  else if (acView === 'name') { $('acT').textContent = Account.name ? 'Change your name' : 'Choose your name'; $('acBody').innerHTML = `<p>This is what other players will call you. It isn't your email address or your Google name, and you can change it later.</p><label>Your name in the game<input id="acName" maxlength="20" autocomplete="off" autocapitalize="words" spellcheck="false" value="${esc(Account.name || '')}"></label><small>3 to 20 letters and numbers. Spaces, dots, hyphens and apostrophes are fine too.</small>`; go('<button data-ac="close">Later</button><button data-ac="name" class="main">Use this name</button>'); }
  else { $('acT').textContent = Account.name; $('acBody').innerHTML = `<p id="acState">${SAYS[Account.state] || ''}</p><p><button data-ac="rename">Change your name</button></p><p>You stay signed in on this device until you sign out.</p>`; go('<button class="plain" data-ac="remove">Delete my account</button><button data-ac="out">Sign out</button><button class="main" data-ac="close">Close</button>'); }
  if (!$('account').open) $('account').showModal(); if (acView === 'name') $('acName').focus();
}
$('who').onclick = () => openAccount(); $('account').addEventListener('close', () => { if (location.hash === '#account') history.replaceState(null, '', location.pathname + location.search); });
const home0 = () => { S = null; location.replace(location.pathname); };
$('account').addEventListener('keydown', (e) => { if (e.key === 'Enter' && e.target.id === 'acName') { e.preventDefault(); $('acGo').querySelector('.main').click(); } });
$('account').addEventListener('click', async (e) => {
  const b = e.target.closest('button'); if (!b) return; const go = b.id === 'google' ? 'google' : b.dataset.ac, say = (t) => { $('acSaid').textContent = t; }, lost = 'That didn\'t work. Check your connection and try again.';
  if (go === 'close') return $('account').close(); if (go === 'rename') return openAccount('name'); b.disabled = true; say('');
  try {
    if (go === 'google') { say('Opening Google.'); await Account.signIn(); return; }
    if (go === 'name') { const r = await Account.choose($('acName').value); if (r === 'ok') { $('account').close(); return; } say(r === 'taken' ? 'Somebody already has that name. Try another.' : /@/.test($('acName').value) ? 'Please don\'t use an email address. Pick a name other players may see.' : 'That name won\'t work. Use 3 to 20 letters and numbers, starting with one.'); $('acName').focus(); }
    if (go === 'out') { say('Saving first.'); if (await Account.signOut(sureOut)) return home0(); sureOut = true; b.textContent = 'Sign out anyway'; say('Some of your latest turns are not in your account yet. If you sign out now, they are lost.'); }
    if (go === 'remove') { if (acView !== 'you!') { acView = 'you!'; b.textContent = 'Yes, delete everything'; say('This deletes your account, your name, your campaign, your fight in progress and your saved battles, here and online. It can\'t be undone.'); } else { await Account.remove(); return home0(); } }
  } catch (err) { say(lost); }
  b.disabled = false;
});
// Two campaigns went different ways. The player sees both and picks. Closing the window leaves both as they are.
function chooseCampaign(text, o) {
  const tell = (t) => { try { const l = JSON.parse(t), c = Campaign.upgrade(JSON.parse(l[0])); if (!c) return 'No campaign'; const e = Campaign.me(c); return `${esc(e.name)}<small>${c.over ? 'War over' : Campaign.say(c.mission ? c.mission.day : c.day)}. ${e.sorties} mission${e.sorties === 1 ? '' : 's'} flown, ${e.kills} ${e.kills === 1 ? 'victory' : 'victories'}.</small>`; } catch (err) { return 'A campaign'; } };
  $('two').innerHTML = `<button data-keep="here"><small>On this device</small>${tell(text)}</button><button data-keep="account"><small>${o.old ? 'From the old address' : `In your account, from your ${esc(o.device || 'other device')}, ${new Date(o.at).toLocaleString(undefined, { day: 'numeric', month: 'long', hour: 'numeric', minute: '2-digit' })}`}</small>${tell(o.text)}</button>`;
  $('clWhy').textContent = `${o.old ? 'There is a campaign on this device, and another one came from the game\'s old address.' : 'This device and your account have both moved on since they last matched.'} Only one of these can continue. The other is replaced for good.`; $('clLater').textContent = o.old ? 'Keep the one here' : 'Decide later';
  return new Promise((done) => { const d = $('clash'); d.returnValue = ''; $('account').close(); d.showModal(); d.addEventListener('close', () => done(['here', 'account'].includes(d.returnValue) ? d.returnValue : null), { once: true }); });
}
$('two').addEventListener('click', (e) => { const b = e.target.closest('[data-keep]'); if (b) $('clash').close(b.dataset.keep); }); $('clLater').onclick = () => $('clash').close('');
// A save arrived from the account. Whatever is on screen from the old one is drawn again from the new one.
function arrived(slot) {
  const mine = S && !side0(), mission = mine && !!S.setup.campaign; if (slot === 'fight') pickS.level = Store.level() || 'cadet'; if (slot === 'battles') { if ($('battles').open && !waiting) drawBattles(); return; }
  if (slot === 'campaign') fresh = null; const open1 = !$('fight').hidden && mine;
  if (mine && mission === (slot === 'campaign')) { cancelAnimationFrame(raf); busy = rolling = false; view = null; ghost = null; S = null; laid = false; if (slot === 'fight' || !open1) resume(Store.load()); }
  if (!S && location.hash !== '#mission') resume(Store.load()); if (open1 || !$('home').hidden || !$('hq').hidden) route();
}
function startAccount() {
  Account.start({ change: drawWho, pulled: arrived, choose: chooseCampaign, failed: (no) => { asked1 = true; drawWho(); openAccount('in'); $('acSaid').textContent = no ? 'You didn\'t finish signing in. Nothing has changed.' : 'Signing in didn\'t work. Please try again.'; }, arrived: async () => { const ok = await Account.sync(); drawWho(); if (ok && !Account.name) openAccount('name'); } });
  drawWho(); if (Account.on && location.hash === '#account') openAccount();
}

// Somebody arrives from the game's old address with their saves in the link. Only that page may send them.
async function unload() {
  const link = location.hash.slice(7), from = document.referrer.startsWith(Moving.OLD + '/'); history.replaceState(null, '', location.pathname + location.search);
  const say = (t, p, again) => { $('mvT').textContent = t; $('mvText').textContent = p; $('mvAgain').hidden = !again; $('mvAgain').href = Moving.AGAIN; $('moved').showModal(); };
  try { if (!from) throw 0; const got = await Moving.take(link, (here, text) => chooseCampaign(here, { text, old: true })); got.forEach(arrived); drawHome(); say('Welcome to the new address', got.length ? 'Your saves came along. Everything is as you left it.' : 'Everything you had is already here.'); }
  catch (e) { say('Your saves are still at the old address', e.full ? 'This browser has no room for them here. Delete a saved battle, then try again.' : 'They could not be brought along this time. Nothing is lost.', true); }
}
$('mvOk').onclick = () => $('moved').close();
function start(data) {
  let old = null; try { old = Store.upgrade(data); } catch (e) {} old = old || Store.load();
  resume(old);
  const bring = /^#bring=/.test(location.hash) && unload(); route(); if (bring) bring.then(startAccount); else startAccount();
}
const hot = window.claude && window.claude.hot;
if (hot && hot.snapshot) hot.snapshot(() => S ? { ...Report.slim(S), draft: S.draft } : null);
if (hot && hot.ready) hot.ready(start); else start(hot && hot.data);
}
