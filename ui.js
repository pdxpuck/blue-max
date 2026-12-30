// Blue Max duel: map, chart, cards, log and controls.
{
const $ = (id) => document.getElementById(id);
const U = 60, V = U * Math.sqrt(3) / 2, PAD = 62;
const still = matchMedia('(prefers-reduced-motion: reduce)');
const LOOK = { // upper wing, fuselage, tail
  F2B: ['#6d6a3c', '#5b5933', '#e9e2c8'], N17: ['#c9c6b4', '#b9b6a4', '#e8e4d4'], N28: ['#7f7a4a', '#8b6b45', '#d8d2ba'],
  SE5: ['#75673a', '#6a5d35', '#d9cfae'], CAM: ['#7a6236', '#8a4f33', '#e5dcc0'], SNI: ['#686a3e', '#5a5c36', '#ddd4b4'],
  TRI: ['#5f5230', '#33302a', '#d9cfae'], SP7: ['#cdb98a', '#c2ac7c', '#ece3c9'], S13: ['#a99461', '#8d7a4e', '#e2d6b2'],
  AL3: ['#6f7f58', '#c98f4e', '#c98f4e'], AL5: ['#7b6d8f', '#b9854a', '#f0ead8'], DR1: ['#c8321f', '#b32a19', '#f3eee0'],
  DV7: ['#56708c', '#e9e4d4', '#e9e4d4'], HAL: ['#8a7f9c', '#6f7d62', '#d6cfb8'], PF3: ['#b9bfc2', '#a9b0b4', '#e6e6e0'],
  P12: ['#5f7f6c', '#a05a3c', '#e9e2cf'], SS1: ['#b8b196', '#a49d82', '#ded8c2'], SS3: ['#6c6f92', '#b8a26a', '#f0ead8'], SS4: ['#47536b', '#d8d4c8', '#c8321f'],
};
const NAMES = { allied: ['Lt. Ashworth', 'Capt. Merrick', 'Sgt. Duvallier', 'Lt. Pembry'], central: ['Ltn. Brandauer', 'Oblt. Kessling', 'Vfw. Rohrmann', 'Ltn. Steinhoff'] };
const RULES = { simplified: 'Simplified: no tailing, open damage', standard: 'Standard: adds tailing, hidden damage', advanced: 'Advanced: adds special damage', nokills: 'Advanced, no instant kills' };
let full = { w: 1, h: 1 }, cam = null, mode = 'fit', camRaf = 0;
let S = null, ghost = null, busy = false, view = null, raf = 0;
const KEY = 'blue-max-duel';

// ---------- Drawing ----------
const pos = (q, r) => { const [x, y] = BM.xy(q, r); return [PAD + (x + .5) * U, PAD + y * U + V * .67]; };
const hexPts = (x, y, s) => [0, 1, 2, 3, 4, 5].map(k => { const a = Math.PI / 6 + k * Math.PI / 3; return (x + s * Math.cos(a)).toFixed(1) + ',' + (y + s * Math.sin(a)).toFixed(1); }).join(' ');
const R = U / Math.sqrt(3);

function sprite(type, side) {
  const [w, f, t] = LOOK[type], tri = type === 'DR1' || type === 'TRI', big = BM.P[type].obs ? 1.12 : 1;
  const span = 25 * big, badge = (y) => side === 'allied'
    ? `<circle cx="7" cy="${y}" r="4.4" fill="#26468c"/><circle cx="7" cy="${y}" r="3" fill="#f3eee0"/><circle cx="7" cy="${y}" r="1.5" fill="#c8321f"/>`
    : `<path d="M2.5 ${y}h9M7 ${y - 4.5}v9" stroke="#f3eee0" stroke-width="4.4"/><path d="M3 ${y}h8M7 ${y - 4}v8" stroke="#16181a" stroke-width="2.6"/>`;
  const wing = (x, s, c) => `<rect x="${x}" y="${-s}" width="10" height="${2 * s}" rx="4" fill="${c}"/>`;
  return `${wing(-3, span - 3, f)}${tri ? wing(-7, span - 6, w) : ''}
  <path d="M17 -3.5 L17 3.5 L4 4.5 L-22 1.6 L-22 -1.6 L4 -4.5Z" fill="${f}"/>
  <path d="M-25 -9 q7 0 8 9 q-1 9 -8 9 q2 -9 0 -18Z" fill="${t}"/><path d="M-27 -1h9v2h-9z" fill="${w}"/>
  ${wing(2, span, w)}<rect x="10" y="${-span + 2}" width="1.6" height="${2 * span - 4}" fill="#fff" opacity=".28"/>${badge(-span + 8)}${badge(span - 8)}
  <circle cx="-4" cy="0" r="2.6" fill="#2a221a"/>${BM.P[type].obs ? '<circle cx="-11" cy="0" r="2.4" fill="#2a221a"/>' : ''}
  <rect x="15" y="-4" width="5" height="8" rx="2" fill="#3a3a38"/><ellipse cx="21" cy="0" rx="1.6" ry="13" fill="#fff" opacity=".38"/>`;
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
function land(b) {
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
  for (let k = 0; k < 9; k++) { const x = rnd() * W, y = rnd() * H; for (let n = 0; n < 13; n++) { const a = x + (rnd() - .5) * 110, c = y + (rnd() - .5) * 70, s = 5 + rnd() * 6; o += `<circle cx="${(a + 3).toFixed(0)}" cy="${(c + 4).toFixed(0)}" r="${s.toFixed(1)}" fill="#4c5a38"/><circle cx="${a.toFixed(0)}" cy="${c.toFixed(0)}" r="${s.toFixed(1)}" fill="#6d8050"/>`; } }
  let hx = '';
  for (let r = 0; r < b.h; r++) for (let c = 0; c < b.w; c++) { const [x, y] = pos(c - Math.floor(r / 2), r); hx += `<polygon points="${hexPts(x, y, R)}"/>`; }
  const side = (c, k) => { let d = ''; for (let r = 0; r < b.h; r++) { const [x, y] = pos(c - Math.floor(r / 2), r); d += (r ? 'L' : 'M') + `${x + k * U / 2} ${y - R / 2}L${x + k * U / 2} ${y + R / 2}`; } return d; };
  const wst = side(0, -1), est = side(b.w - 1, 1);
  o += `<rect x="-900" y="-900" width="${W + 1800}" height="${H + 1800}" fill="#e6e2c4" opacity=".34"/><g fill="none" stroke="#5d6647" stroke-width="1.3" opacity=".6">${hx}</g>
  <g fill="none" stroke-width="9"><path d="${wst}" stroke="#f3eee0"/><path d="${wst}" stroke="#26468c" stroke-dasharray="17 34"/><path d="${wst}" stroke="#c8321f" stroke-dasharray="17 34" stroke-dashoffset="-34"/><path d="${est}" stroke="#e8b93a"/><path d="${est}" stroke="#16181a" stroke-dasharray="17 17"/></g>`;
  return { W, H, o };
}
function layMap() {
  const l = land(S.game.board);
  full = { w: l.W, h: l.H };
  $('map').innerHTML = `<g>${l.o}</g><g id="over"></g><g id="air"></g><g id="fx"></g>`;
}

const COLOR = ['#1f5fa8', '#a32716'];
function arcs(p, c) {
  let o = '';
  for (let q = -3; q <= 3; q++) for (let r = -3; r <= 3; r++) {
    const t = { q: p.q + q, r: p.r + r, h: p.h }; if (!BM.onBoard(S.game.board, t.q, t.r) || !BM.dist(p, t)) continue;
    if ((p.fwd && BM.bears(p, t, 'fwd')) || (p.obs && BM.bears(p, t, 'obs'))) o += `<polygon points="${hexPts(...pos(t.q, t.r), R)}" fill="${c}" opacity=".3"/>`;
  }
  return o;
}
const ang = (h) => h * 60;

// ---------- Camera: follows both planes unless the player zooms or drags ----------
const still0 = () => still.matches;
function setCam(c) {
  const m = $('map'), a = (m.clientWidth || 1) / (m.clientHeight || 1); cam = c;
  const w = Math.max(c.w, c.h * a), h = w / a;
  m.setAttribute('viewBox', `${c.x - w / 2} ${c.y - h / 2} ${w} ${h}`);
}
function glide(c) {
  cancelAnimationFrame(camRaf); if (!cam || still0()) return setCam(c);
  const a = { ...cam }; let t0 = 0;
  const f = (n) => { t0 = t0 || n; const t = Math.min(1, (n - t0) / 350), e = t * (2 - t), k = (p) => a[p] + (c[p] - a[p]) * e; setCam({ x: k('x'), y: k('y'), w: k('w'), h: k('h') }); if (t < 1) camRaf = requestAnimationFrame(f); };
  camRaf = requestAnimationFrame(f);
}
function around(pts) {
  const xs = pts.map(p => p[0]), ys = pts.map(p => p[1]), x0 = Math.min(...xs), x1 = Math.max(...xs), y0 = Math.min(...ys), y1 = Math.max(...ys);
  return { x: (x0 + x1) / 2, y: (y0 + y1) / 2, w: Math.max(x1 - x0 + 110, 330), h: Math.max(y1 - y0 + 130, 270) };
}
function aim(extra) {
  if (mode === 'all') return glide({ x: full.w / 2, y: full.h / 2, w: full.w, h: full.h });
  if (mode !== 'fit') return;
  const ps = view === null ? S.game.planes : S.history[view].after, on = ps.filter(p => !['wrong', 'home', 'fled'].includes(p.out)), pts = (on.length ? on : ps).map(p => pos(p.q, p.r));
  if (extra) pts.push(...extra);
  else if (view === null && !S.game.over && !busy) for (const c of BM.legal(me()).ok) { const f = BM.fly(me().q, me().r, me().h, c); if (BM.onBoard(S.game.board, f.q, f.r)) pts.push(pos(f.q, f.r)); }
  glide(around(pts));
}
function setMode0() { mode = 'fit'; $('zfit').setAttribute('aria-pressed', true); }
function setMode(m) { mode = m; $('zfit').setAttribute('aria-pressed', m === 'fit'); $('zall').setAttribute('aria-pressed', m === 'all'); if (m !== 'hand') aim(); }
function zoomBy(k) { setMode('hand'); const w = Math.min(full.w * 1.3, Math.max(240, cam.w * k)), r = w / cam.w; glide({ ...cam, w, h: cam.h * r }); }
function outline(type, c) {
  const s = BM.P[type].obs ? 28 : 25, tri = type === 'DR1' || type === 'TRI';
  return `<path d="M${tri ? -7 : -3} ${-s + 3}h5v-3h10v${2 * s}h-10v-3h-5zM-25 -9h8v18h-8zM-27 -2l31 -3h13v10h-13l-31 -3z" fill="${c}" stroke="${c}" stroke-width="5" stroke-linejoin="round"/>`;
}
function plane(p, i, x, y, a, k = 1.05) {
  const smoke = p.fire ? '<path d="M-20 0C-34 -9 -44 6 -62 -3C-46 11 -34 12 -20 0" fill="#f08a2c"/><circle cx="-56" cy="3" r="9" fill="#3b3833" opacity=".6"/>' : p.smoke ? '<g fill="#4a4844" opacity=".55"><circle cx="-30" r="6"/><circle cx="-43" cy="4" r="9"/><circle cx="-60" cy="-2" r="11"/></g>' : '';
  return `<g transform="translate(${x + 5} ${y + 8}) rotate(${a}) scale(${k})">${shade(p.type)}</g><g transform="translate(${x} ${y}) rotate(${a}) scale(${k})">${smoke}${outline(p.type, i ? '#fbe3dc' : '#dcecfb')}${sprite(p.type, p.side)}</g>`;
}
const tag = (i, x, y, below) => `<text x="${x}" y="${y + (below ? 50 : -37)}" text-anchor="middle" font-family="Barlow,sans-serif" font-weight="700" font-size="15" fill="${COLOR[i]}" stroke="#fffdf0" stroke-width="4" paint-order="stroke">${i ? 'Enemy' : 'You'}</text>`;
// A wedge on the hex side the plane is facing.
const nose = (p, i, x, y) => `<path transform="translate(${x} ${y}) rotate(${ang(p.h)})" d="M25 -12L37 0L25 12Z" fill="${COLOR[i]}"/>`;
// Two planes in one hex are drawn smaller and side by side.
function spots(ps) {
  const same = !ps[0].out && !ps[1].out && BM.dist(ps[0], ps[1]) === 0;
  return ps.map((p, i) => { const [x, y] = pos(p.q, p.r); return same ? { x: x + (i ? 16 : -16), y, k: .5, same } : { x, y, k: 1.05 }; });
}
const gone = (p) => ['shot', 'exploded', 'pilot'].includes(p.out);
function wreck(p) { const [x, y] = pos(p.q, p.r); return `<g transform="translate(${x} ${y})"><circle r="26" fill="#2b2520" opacity=".7"/><path d="M-14 -10L12 12M-12 13L14 -9M0 -18V16" stroke="#6b5a48" stroke-width="5"/><path d="M-6 4C-14 -10 2 -14 -1 -26C12 -14 14 -4 6 6Z" fill="#f08a2c"/></g>`; }
function drawMap() {
  const now = view === null, ps = now ? S.game.planes : S.history[view].after, sp = spots(ps);
  let o = '';
  if ($('arcs').checked) { if (ghost && now) o += arcs({ ...ps[0], ...ghost }, COLOR[0]); else ps.forEach((p, i) => { if (!p.out) o += arcs(p, COLOR[i]); }); }
  ps.forEach((p, i) => { if (!p.out) { const [x, y] = pos(p.q, p.r); o += `<polygon points="${hexPts(x, y, sp[i].same && i ? R - 8 : R - 2)}" fill="${COLOR[i]}" fill-opacity=".16" stroke="${COLOR[i]}" stroke-width="4"/>${nose(p, i, x, y)}`; } });
  if (ghost && now) {
    const [x, y] = pos(ghost.q, ghost.r);
    o += `<path d="M${ghost.path.map(([q, r]) => pos(q, r).join(' ')).join('L')}" fill="none" stroke="${COLOR[0]}" stroke-width="5" stroke-dasharray="3 9" stroke-linecap="round"/><polygon points="${hexPts(x, y, R - 2)}" fill="#fff" fill-opacity=".45" stroke="${COLOR[0]}" stroke-width="3" stroke-dasharray="7 5"/>${nose(ghost, 0, x, y)}`;
  }
  $('over').innerHTML = o;
  const high = !sp[0].same && ps[0].r > ps[1].r; // keep labels on the outside when planes are close
  $('air').innerHTML = ps.map((p, i) => { if (gone(p)) return wreck(p); return p.out ? '' : plane(p, i, sp[i].x, sp[i].y, ang(p.h), sp[i].k); }).join('')
    + (ghost && now ? `<g opacity=".75">${plane(ps[0], 0, ...pos(ghost.q, ghost.r), ang(ghost.h))}</g>` : '')
    + ps.map((p, i) => p.out ? '' : tag(i, sp[i].x + (sp[i].same ? (i ? 12 : -12) : 0), sp[i].y, i ? !high : high)).join('');
  const rec = S.history[now ? S.history.length - 1 : view];
  if (rec && !ghost) tracers(rec); else $('fx').innerHTML = '';
}

// Play one recorded turn: planes fly together, then the guns fire.
function animate(rec, done) {
  cancelAnimationFrame(raf); $('over').innerHTML = $('fx').innerHTML = '';
  aim(rec.paths.flat().filter(([q, r]) => BM.onBoard(S.game.board, q, r)).map(([q, r]) => pos(q, r)));
  const legs = rec.before.map((p, i) => {
    const m = BM.move(rec.orders[i].code), pts = rec.paths[i].map(([q, r]) => pos(q, r)), hs = [p.h, ...m.steps.map(d => p.h + d), p.h + m.turn];
    // hs: heading on the way into each hex, ending on the final facing
    return { p, pts, hs, loop: m.restricted };
  });
  const T = still.matches ? 1 : 1700, SH = still.matches ? 1 : 1500; let t0 = 0, fired = false;
  const step = (now) => {
    t0 = t0 || now; const t = Math.min(1, (now - t0) / T);
    $('air').innerHTML = legs.map(({ p, pts, hs, loop }, i) => {
      if (p.out) return gone(p) ? wreck(p) : '';
      const n = hs.length - 1, u = t * n, k = Math.min(n - 1, Math.floor(u)), f = u - k, e = f * f * (3 - 2 * f);
      const a = pts[Math.min(k, pts.length - 1)], b = pts[Math.min(k + 1, pts.length - 1)];
      const s = loop ? 1 + .3 * Math.sin(t * Math.PI) : 1, x = a[0] + (b[0] - a[0]) * f, y = a[1] + (b[1] - a[1]) * f;
      return `<g transform="translate(${x} ${y}) scale(${s}) translate(${-x} ${-y})">${plane(p, i, x, y, ang(hs[k] + (hs[k + 1] - hs[k]) * e))}</g>`;
    }).join('');
    if (t >= 1 && !fired) { fired = true; tracers(rec); }
    if (now - t0 < T + (rec.log.some(l => l.shot) ? SH : 150)) raf = requestAnimationFrame(step); else done();
  };
  raf = requestAnimationFrame(step);
}
function tracers(rec) {
  const sp = spots(rec.after.map(p => ({ ...p, out: null })));
  $('fx').innerHTML = rec.log.filter(l => l.shot).map(({ shot: s }) => {
    const a = sp[s.seat], b = sp[1 - s.seat], n = s.blue + s.red, side = s.seat ? 7 : -7, dx = b.x - a.x, dy = b.y - a.y, len = Math.hypot(dx, dy) || 1, ox = -dy / len * side, oy = dx / len * side;
    const mx = (a.x + b.x) / 2 + ox * 2.2, my = (a.y + b.y) / 2 + oy * 2.2 + 6;
    const burst = n ? `<path transform="translate(${b.x} ${b.y}) scale(${.8 + .12 * n})" d="M0 -17L4 -6L15 -9L7 0L16 8L4 7L1 18L-5 7L-16 9L-8 0L-14 -10L-4 -7Z" fill="#f6a531" stroke="#a32716" stroke-width="2"/>` : '';
    return `<path d="M${a.x + ox} ${a.y + oy}L${b.x + ox} ${b.y + oy}" stroke="${COLOR[s.seat]}" stroke-width="4" stroke-dasharray="9 6"/>${burst}<text x="${mx}" y="${my}" text-anchor="middle" font-family="Barlow,sans-serif" font-weight="700" font-size="17" fill="#fff" stroke="${COLOR[s.seat]}" stroke-width="6" paint-order="stroke">${n ? 'Hit' : s.value < 1 ? 'No chance' : 'Miss'}</text>`;
  }).join('');
}

// ---------- Panels ----------
// Fixed columns, so straights always stack in the middle and each left turn mirrors its right turn.
// Column 0 is straight ahead; -1 and 1 are the other straights; 2 to 6 are turns, working outward.
const ROWS = [[1, 1], [6, 11, 2], [12, 17, 3], [18, 24, 4], [25, 26, 5], [27, 31], [32, 36]];
const COL = { 1: 1, 2: 0, 3: 0, 4: 0, 5: 0, 6: -1, 7: 1, 12: -1, 13: 1, 18: -1, 19: 1, 25: -1, 26: 1,
  8: 2, 9: 3, 10: 4, 11: 5, 14: 2, 15: 3, 16: 4, 17: 5, 20: 2, 21: 3, 22: 4, 23: 5, 24: 6,
  27: 0, 28: 1, 29: 0, 30: 1, 31: 2, 32: -1, 33: 1, 34: -2, 35: 2, 36: 3 };
const column = (m) => m.num === 1 && m.tail === 'S' ? 0 : m.tail === 'L' ? -COL[m.num] : COL[m.num];
const me = () => S.game.planes[0], foe = () => S.game.planes[1];
function drawChart() {
  const L = BM.legal(me()), all = [...new Set([...BM.chart(me()), ...L.ok])], on = !busy && !S.game.over && view === null;
  if (L.forced === 'spin' && !S.sel) pick('0S2', false);
  const wide = Math.max(...all.map(c => Math.abs(column(BM.move(c)) || 0))) - 1; // turn columns on each side
  $('chart').style.gridTemplateColumns = `repeat(${wide}, minmax(0, 1fr)) 6px repeat(3, minmax(0, 1fr)) 6px repeat(${wide}, minmax(0, 1fr))`;
  const place = (m) => { const c = column(m); return wide + 3 + c + (c < -1 ? -1 : c > 1 ? 1 : 0); };
  let html = '', ruled = false, line = 1;
  if (L.forced === 'spin') html += `<button class="mv" aria-pressed="true" style="grid-area:${line++}/1/auto/-1">Spin 0S2</button>`;
  for (const [lo, hi, plus] of ROWS) {
    const row = all.map(BM.move).filter(m => (m.num >= lo && m.num <= hi) || m.num === plus);
    if (!row.length) continue;
    if (lo >= 27 && !ruled) { ruled = true; html += `<div class="rule" style="grid-area:${line++}/1/auto/-1">Restricted</div>`; }
    html += row.map(m => { const ok = on && L.ok.includes(m.code); return `<button class="mv" style="grid-area:${line}/${place(m)}" data-c="${m.code}" aria-disabled="${!ok}" aria-pressed="${S.sel === m.code}">${mini(m.code)}${m.code}</button>`; }).join(''); line++;
  }
  $('chart').innerHTML = html;
  const exit = ghost && ghost.off;
  $('commit').disabled = !on || !S.sel;
  $('commit').textContent = S.game.over ? 'Duel over' : S.sel ? (exit ? 'Commit and leave the map' : `Commit ${S.sel}`) : 'Pick a maneuver';
  const w = $('why'); w.className = exit ? 'bad' : '';
  if (exit) w.textContent = 'This flies you off the map and ends the duel.' + (exit === (me().side === 'allied' ? 'west' : 'east') ? ' It is your home edge.' : ' It is the wrong edge, so your score is halved.');
  else if (L.forced === 'stall' && !S.game.over) w.textContent = 'Nothing else is flyable this turn, so the plane has to stall.';
  else if (L.forced === 'spin') w.textContent = 'You are in a spin. You recover on a roll of 3 or more.';
  else if (S.sel) { const m = BM.move(S.sel); w.textContent = `Speed ${m.speed}, ${BM.gliding(me()) ? 'gliding, no fuel used' : `uses ${m.speed} fuel`}.${m.stall ? ' A stall risks a spin on a 5 or 6.' : ''} ${oddsLine(S.sel)}`; }
  else w.textContent = S.game.over ? '' : 'Faded maneuvers are not legal this turn. Tap one to see why.';
}
// Odds for every legal move this turn, worked out once per turn and burst setting.
let oddsKey = '', oddsNow = {};
const pct = (x) => x > 0 && x < .01 ? 'under 1%' : Math.round(x * 100) + '%';
function moveOdds(code) {
  const key = [S.game.turn, S.bursts, S.foeName, S.history.length, S.game.planes[0].type].join();
  if (key !== oddsKey) { oddsKey = key; const t = BM.canTail(S.game.rules, me(), foe()); oddsNow = AI.odds(S.game, 0, S.bursts, t && S.foeOrder ? BM.move(S.foeOrder.code).tail : null); }
  return oddsNow[code];
}
function oddsLine(code) { const o = moveOdds(code); return o ? `Chance to hit ${pct(o.hit)}, to be hit ${pct(o.risk)}.` : ''; }
const TURN = ['keeps your heading', 'turns 60° right', 'turns 120° right', 'turns you around', 'turns 120° left', 'turns 60° left'];
function moveTip(code) {
  const m = BM.move(code), n = m.steps.length, why = BM.legal(me()).why[code];
  let t = `<b>${code}${m.stall ? ', stall' : m.restricted ? ', restricted' : m.sideslip && m.num === 10 ? ', sideslip' : ''}</b>${n ? `Flies ${n} hex${n > 1 ? 'es' : ''} and ` : 'Stays in this hex and '}${TURN[BM.mod(m.turn)]}. Speed ${m.speed}, ${m.speed} fuel.`;
  if (why) return t + `<br>Not legal now. ${why}`;
  if (me().jamF && m.tail === 'S' && !m.restricted && !me().spin) t += '<div><span>Chance to clear the jam</span><span>50%</span></div>';
  const o = moveOdds(code); if (!o || S.game.over || view !== null) return t;
  return t + `<div><span>Chance of a shot</span><span>${pct(o.shot)}</span></div><div><span>Chance to hit</span><span>${pct(o.hit)}</span></div><div><span>Chance of being hit</span><span>${pct(o.risk)}</span></div>`;
}
// Burst odds from straight behind or ahead, at speed 2 or less.
function burstTip(k) {
  const p = me(), d = BM.P[p.type], C = BM.CV, base = C.base[k] + C[d.stab][k] + (p.fwd === 1 ? C.single[k] : 0) + (p.firedLast ? C.again[k] : 0);
  if (p.fwd < 1) return '<b>No forward guns left</b>';
  return `<b>At ${k} hex${k > 1 ? 'es' : ''}, no deflection</b>` + [['S', 'Short'], ['M', 'Medium'], ['L', 'Long']].map(([b, n]) => { const v = base + C[b][k]; return `<div><span>${n}</span><span>${pct(AI.chance(v))} to hit, about ${AI.harm(v).toFixed(1)} boxes</span></div>`; }).join('') + 'Long bursts jam the guns 1 time in 3. Speed 3 or more, or firing across the target, lowers these.';
}
const ghostFor = (code) => { const p = me(), f = BM.fly(p.q, p.r, p.h, code), out = f.path.find(([q, r]) => !BM.onBoard(S.game.board, q, r)); return { ...f, off: out ? BM.edge(S.game.board, ...out) : null }; };
function pick(code, redraw = true) {
  S.sel = code; const p = me(), f = BM.fly(p.q, p.r, p.h, code), out = f.path.find(([q, r]) => !BM.onBoard(S.game.board, q, r));
  ghost = { ...f, off: out ? BM.edge(S.game.board, ...out) : null };
  if (redraw) { drawChart(); drawMap(); save(); }
}
function drawCards() {
  const ps = view === null ? S.game.planes : S.history[view].after, open = S.game.rules === 'simplified' || S.game.over;
  $('cards').innerHTML = ps.map((p, i) => {
    const d = BM.P[p.type], show = i === 0 || open;
    const bar = (k, label, max) => {
      if (!show) return `<b>${label}</b><span class="veil">Hidden</span><i>${max} at start</i>`;
      const n = k === 'fuel' ? d.fuel : max, have = k === 'fuel' ? Math.ceil(p.fuel / (p.maxFuel / d.fuel)) : p[k], rows = Math.ceil(n / 20); let c = '';
      for (let j = 0; j < n; j++) { const x = j % 20, on = j < have; c += `<rect class="${on ? 'on' : 'no'}" x="${x * 10.5 + Math.floor(x / 5) * 4 + .5}" y="${Math.floor(j / 20) * 11 + .5}" width="8" height="8" rx="1.5"/>`; }
      return `<b>${label}</b><span class="pips ${k === 'fuel' ? 'f' : ''}"><svg viewBox="0 0 222 ${rows * 11}" aria-hidden="true">${c}</svg></span><i>${p[k]}/${max}</i>`;
    };
    const tags = [];
    if (p.fire) tags.push('On fire'); if (p.smoke) tags.push('Smoking'); if (p.spin) tags.push('Spinning');
    if (d.obs && !p.obs) tags.push('Observer killed');
    if (show) {
      if (p.jamF) tags.push('Guns jammed: fly straight, then roll 4 or more'); if (p.jamO) tags.push('Observer gun jammed');
      if (p.noRestricted) tags.push('No restricted maneuvers'); if (p.noFast) tags.push('No speed 3 or 4');
      if (p.rudder) tags.push(`Rudder jammed ${p.rudder.dir === 'L' ? 'left' : 'right'}, ${p.rudder.turns} turn${p.rudder.turns > 1 ? 's' : ''}`);
      if (p.graze) tags.push(p.graze === 'slower' ? 'Pilot grazed: slow down' : 'Pilot grazed: fly straight');
      if (p.obsOut && p.obs) tags.push('Observer wounded'); if (BM.gliding(p)) tags.push('Gliding'); if (p.fwd < d.fwd) tags.push('Gun destroyed');
    }
    const mv = (c, l) => `<span>${l}${c ? mini(c) + c : '<br>–'}</span>`;
    return `<section aria-label="${i ? 'Enemy plane' : 'Your plane'}"><div class="top"><svg viewBox="-38 -31 76 62"><g transform="rotate(-90)">${sprite(p.type, p.side)}</g></svg><div><h2>${d.name}</h2><p>${i ? S.foeName : 'You'}, ${p.side === 'allied' ? 'Allied' : 'Central'}<br>Stability ${d.stab}, ${d.fwd} gun${d.fwd > 1 ? 's' : ''}${d.obs ? ' and observer' : ''}<br>${p.score} point${p.score === 1 ? '' : 's'}</p></div><div class="last">${mv(p.last, 'Last')}${mv(p.prev, 'Before')}</div></div>
    <div class="boxes">${bar('engine', 'Engine', d.engine)}${bar('wings', 'Wings', d.wings)}${bar('fuselage', 'Fuselage', d.fuselage)}${bar('tail', 'Tail', d.tail)}${bar('fuel', 'Fuel', p.maxFuel)}</div>${i === 0 ? '' : `<p class="secret">${!show ? 'Enemy damage and fuel are hidden under these rules.' : S.game.rules === 'simplified' ? 'Simplified rules show enemy damage and fuel.' : 'The duel is over, so enemy damage and fuel are revealed.'}</p>`}${tags.length ? `<div class="tags">${tags.map(t => `<span>${t}</span>`).join('')}</div>` : ''}</section>`;
  }).join('');
}
const chits = (list) => list.map(c => `<span class="${c.color === 'blue' ? 'B' : 'R'}">${c.text}</span>`).join(', ');
function drawLog() {
  const open = S.game.rules === 'simplified' || S.game.over, nm = [ 'You', S.foeName ];
  $('log').innerHTML = S.history.slice().reverse().map(rec => {
    const o = [`${nm[0]} flew ${rec.orders[0].code}, ${nm[1]} flew ${rec.orders[1].code}.`];
    if (!rec.log.some(l => l.shot)) o.push('Nobody had a shot.');
    for (const l of rec.log) {
      if (l.shot) {
        const [a, b] = shotLine(l.shot, open); o.push(`${a}<small>${b}</small>`);
      } else if (l.text === 'burn') o.push(`${l.seat ? nm[1] + "'s" : 'Your'} plane burns${!l.seat || open ? ': ' + chits(l.chits) : ''}.`);
      else if (l.seat && !open && (l.secret || /jammed|cleared/.test(l.text))) continue;
      else if (l.end) o.push(ending(rec.after[l.seat], l.seat, rec));
      else o.push(`${l.seat ? nm[1] : 'You'}: ${l.text}${/!$/.test(l.text) ? '' : '.'}`);
    }
    return `<h3>Turn ${rec.turn}</h3>${o.map(x => `<p>${x}</p>`).join('')}`;
  }).join('') || '<p>Nothing yet. Both planes are closing in.</p>';
}
// What the guns did this turn, in plain words.
function shotLine(s, open) {
  const n = s.blue + s.red, who = (s.seat ? S.foeName : 'You') + (s.gun === 'obs' ? (s.seat ? "'s observer" : 'r observer') : ''), at = s.d ? `from ${s.d} hex${s.d > 1 ? 'es' : ''} away` : 'from the same hex';
  const sum = `${s.parts.map(([a, v], k) => `${a} ${k && v > 0 ? '+' : ''}${v}`).join(', ')} = ${s.value}${s.die ? `, plus a roll of ${s.die} = ${s.value + s.die}` : ''}`;
  if (s.value < 1) return [`${who} fired ${at} with no chance to hit. The modifiers cancelled the shot.`, sum];
  if (!n) return [`${who} fired ${at} and missed. The total was ${s.value + s.die}, and a hit needs 5.`, sum];
  const c = [s.blue && `<span class="B">${s.blue} light</span>`, s.red && `<span class="R">${s.red} heavy</span>`].filter(Boolean).join(' and ');
  const what = s.seat || open ? ': ' + chits(s.chits) : '. Damage to the enemy stays hidden';
  return [`${who} fired ${at} and <b>hit</b>, ${c}${what}.`, sum];
}
// How a plane's duel ended, told as a story but always naming the part that gave out.
// A burn entry in the last turn means the fire did it, because a plane already down doesn't burn.
function ending(p, seat, rec) {
  const who = seat ? S.foeName : 'You', whose = seat ? S.foeName + "'s" : 'Your';
  const fire = rec.log.some(l => l.text === 'burn' && l.seat === seat), part = ['wings', 'fuselage', 'tail'].find(k => p[k] <= 0);
  if (p.out === 'exploded') return `${whose} fuel tank exploded in a ball of flame!`;
  if (p.out === 'pilot') return seat ? `${who} was hit and killed at the controls!` : 'You were hit and killed at the controls!';
  if (p.out === 'shot') return {
    wings: fire ? `Fire ate through ${seat ? whose : 'your'} wings and they folded!` : `${whose} wings were shot to pieces and folded!`,
    fuselage: fire ? `${whose} fuselage burned through and broke apart!` : `${whose} fuselage was shot to pieces and broke apart!`,
    tail: fire ? `${whose} tail burned away!` : `${whose} tail was shot off!` }[part] || `${who} ${seat ? 'was' : 'were'} shot down!`;
  return { wrong: `${who} strayed off the wrong edge of the map and lost half the points.`, home: `${who} limped home with honor.`, fled: `${who} broke off and ran for home.` }[p.out] || '';
}
function report() {
  const g = S.game, rec = S.history[view === null ? S.history.length - 1 : view], open = g.rules === 'simplified' || g.over, el = $('report');
  if (!rec) { el.innerHTML = '<p>Pick a maneuver, then commit. Your guns fire by themselves if the enemy ends up in the shaded hexes ahead of you.</p>'; return; }
  let o = '';
  if (g.over && view === null) {
    const [a, b] = g.planes;
    o += `<button id="rematch">Fly it again</button><p><h2>${g.over.win === 0 ? 'You win' : g.over.win === 1 ? `${S.foeName} wins` : 'A draw'}</h2>${[ending(b, 1, rec), ending(a, 0, rec)].filter(Boolean).join(' ')} Points: ${a.score} to ${b.score}.</p>`;
  }
  const shots = rec.log.filter(l => l.shot).map(l => l.shot), mine = shots.filter(s => !s.seat), theirs = shots.filter(s => s.seat);
  o += (mine.length ? mine.map(s => `<p>${shotLine(s, open)[0]}</p>`).join('') : `<p>You had no shot: ${BM.noShot(rec.after[0], rec.after[1], rec.before[0])}.</p>`) + theirs.map(s => `<p>${shotLine(s, open)[0]}</p>`).join('');
  o += rec.log.filter(l => !l.shot && l.text !== 'burn' && !l.end && (!l.seat || open || !(l.secret || /jammed|cleared/.test(l.text)))).map(l => `<p>${l.seat ? S.foeName : 'You'}: ${l.text}.</p>`).join('');
  o += rec.log.filter(l => l.text === 'burn').map(l => `<p>${l.seat ? S.foeName + "'s" : 'Your'} plane is burning${!l.seat || open ? ': ' + chits(l.chits) : ''}.</p>`).join('');
  el.innerHTML = `${o}`; el.scrollTop = 0;
  if ($('rematch')) $('rematch').onclick = () => begin(S.opts);
}
function alarm() {
  const p = me(), el = $('alarm'), a = [], obs = BM.P[p.type].obs; el.hidden = true;
  if (S.game.over || view !== null || busy) return;
  if (p.jamF) a.push('<b>Guns jammed.</b> Fly a straight (S) maneuver from above the Restricted line, then roll 4 or more to clear them.');
  if (p.jamO && p.obs) a.push('<b>Observer gun jammed.</b> It rolls to clear by itself each turn.');
  if (p.fwd < 1 && !(obs && p.obs)) a.push('<b>No working guns.</b> You can fly home over your own edge with honor.');
  if (p.fire) a.push('<b>You are on fire.</b> You can\'t shoot. A sideslip (10, 16 or 17) makes the fire easier to put out.');
  if (p.spin) a.push('<b>You are spinning.</b> You can\'t shoot until you recover.');
  if (BM.gliding(p)) a.push(`<b>${p.engine <= 0 ? 'Engine dead' : 'Out of fuel'}.</b> You can only glide.`);
  el.innerHTML = a.map(x => `<div>${x}</div>`).join(''); el.hidden = !a.length;
}
function drawRest() {
  $('rulesNow').textContent = 'Rules: ' + RULES[S.game.rules].split(':')[0];
  const n = S.history.length, at = view === null ? n : view + 1, g = S.game;
  $('first').disabled = $('back').disabled = busy || at <= 1; $('fwd').disabled = $('live').disabled = busy || view === null; $('again').disabled = busy || !n;
  $('when').textContent = !n ? 'No turns flown yet' : view === null ? `After turn ${n}` : `Looking back at turn ${at} of ${n}`;
  const t = $('hint'), tails = [BM.canTail(g.rules, me(), foe()), BM.canTail(g.rules, foe(), me())];
  t.hidden = g.over || !(tails[0] || tails[1]);
  if (tails[0]) t.textContent = `You are tailing ${S.foeName}. Their next move goes ${{ L: 'left', S: 'straight', R: 'right' }[BM.move(S.foeOrder.code).tail]}.`;
  else if (tails[1]) t.textContent = `${S.foeName} is tailing you and will see whether you go left, straight or right.`;
  $('status').textContent = busy ? 'Planes are moving' : g.over ? 'The duel is over' : `Turn ${g.turn}: choose your maneuver`;
}
function drawBursts() {
  $('bursts').innerHTML = [['0–1 hex', 1], ['2 hexes', 2], ['3 hexes', 3]].map(([l, k]) => `<label data-burst="${k}">Burst, ${l}<select id="b${k}">${[['S', 'Short'], ['M', 'Medium'], ['L', 'Long']].map(([v, n]) => `<option value="${v}"${S.bursts[k] === v ? ' selected' : ''}>${n}</option>`).join('')}</select></label>`).join('');
}
function draw() { drawMap(); drawChart(); drawCards(); drawLog(); drawRest(); report(); alarm(); aim(); }

// ---------- Turns ----------
function planFoe() { // The enemy commits now, unless it is tailing you.
  S.foeOrder = null;
  if (S.game.over || BM.canTail(S.game.rules, foe(), me())) return;
  S.foeOrder = AI.choose(S.game, 1, S.opts.level, S.style);
}
function commit() {
  if (busy || view !== null || !S.sel || S.game.over || !BM.legal(me()).ok.includes(S.sel)) return;
  const order = { code: S.sel, bursts: S.bursts };
  const theirs = S.foeOrder || AI.choose(S.game, 1, S.opts.level, S.style, BM.move(S.sel).tail);
  const { game, record } = BM.resolve(S.game, [order, theirs]);
  S.game = game; S.history.push(record); S.sel = null; ghost = null; planFoe(); save();
  play(record, null);
}
function play(rec, then) {
  busy = true; const keep = S.game, h = S.history;
  drawChart(); $('commit').textContent = 'Planes are moving'; $('status').textContent = 'Planes are moving'; $('hint').hidden = $('alarm').hidden = true; $('why').textContent = ''; $('report').innerHTML = '<p>Both planes are moving.</p>';
  for (const id of ['first', 'back', 'again', 'fwd', 'live']) $(id).disabled = true;
  animate(rec, () => { busy = false; if (S.game !== keep) return; view = then; draw(); });
}
function begin(opts) {
  cancelAnimationFrame(raf); busy = false; view = null; ghost = null; if (mode === 'hand') setMode0();
  const game = BM.newGame(opts), names = NAMES[game.planes[1].side], st = Object.keys(AI.STYLES);
  S = { v: 1, opts, game, history: [], sel: null, bursts: S ? S.bursts : 'MMMM', foeName: names[Math.floor(Math.random() * names.length)], style: st[Math.floor(Math.random() * st.length)], foeOrder: null };
  planFoe(); layMap(); drawBursts(); draw(); centre(); save();
}
function centre() { const c = $('chart').parentNode; c.scrollLeft = (c.scrollWidth - c.clientWidth) / 2; }
function save() { try { localStorage.setItem(KEY, JSON.stringify(S)); } catch (e) {} }

// ---------- Controls ----------
let lastPick = { c: '', t: 0 };
$('zin').onclick = () => zoomBy(.75); $('zout').onclick = () => zoomBy(1.33);
$('zfit').onclick = () => setMode('fit'); $('zall').onclick = () => setMode('all');
$('map').addEventListener('wheel', (e) => { e.preventDefault(); zoomBy(e.deltaY > 0 ? 1.18 : .85); }, { passive: false });
// Hover and keyboard focus: a tip for every control, and a map preview for legal maneuvers.
const TIP = '[data-c],[data-tip],[data-burst]'; let tipFor = null;
function showTip(el) {
  if (!el || busy && el.dataset.c) return hideTip();
  const t = $('tip'); tipFor = el;
  if (el.dataset.c) t.innerHTML = moveTip(el.dataset.c); else if (el.dataset.burst) t.innerHTML = burstTip(+el.dataset.burst); else t.textContent = el.dataset.tip;
  t.hidden = false; const r = el.getBoundingClientRect(), w = t.offsetWidth, h = t.offsetHeight;
  const box = $('mapbox').getBoundingClientRect(), panel = $('panel').getBoundingClientRect();
  if (el.dataset.c && panel.left >= box.right) { // beside the chart, in the map's corner, so it never covers other maneuvers
    t.style.left = box.right - w - 8 + 'px'; t.style.top = Math.max(8, Math.min(box.bottom, innerHeight) - h - 8) + 'px'; return;
  }
  t.style.left = Math.max(8, Math.min(innerWidth - w - 8, r.left + r.width / 2 - w / 2)) + 'px';
  t.style.top = (r.top - h - 8 > 4 ? r.top - h - 8 : Math.min(innerHeight - h - 8, r.bottom + 8)) + 'px';
}
function hideTip() { $('tip').hidden = true; tipFor = null; }
function preview(code) {
  if (busy || S.game.over || view !== null) return;
  const c = code && BM.legal(me()).ok.includes(code) ? code : S.sel; ghost = c ? ghostFor(c) : null; drawMap();
}
addEventListener('pointerover', (e) => {
  if (e.pointerType !== 'mouse') return; const el = e.target.closest && e.target.closest(TIP);
  if (el === tipFor) return; const was = tipFor && tipFor.dataset.c; showTip(el);
  if (el && el.dataset.c) preview(el.dataset.c); else if (was) preview(null);
});
document.documentElement.addEventListener('pointerleave', () => { if (tipFor && tipFor.dataset.c) preview(null); hideTip(); });
addEventListener('focusin', (e) => { const el = e.target.matches(':focus-visible') && e.target.closest(TIP); if (el) showTip(el); });
addEventListener('focusout', hideTip); addEventListener('scroll', hideTip, true); addEventListener('pointerdown', hideTip, true);
addEventListener('keydown', (e) => { if (e.key === 'Escape') hideTip(); });
let drag = null;
$('map').addEventListener('pointerdown', (e) => { drag = { x: e.clientX, y: e.clientY }; $('map').setPointerCapture(e.pointerId); });
$('map').addEventListener('pointermove', (e) => {
  if (!drag) return; const dx = e.clientX - drag.x, dy = e.clientY - drag.y; if (mode !== 'hand' && Math.hypot(dx, dy) < 6) return;
  cancelAnimationFrame(camRaf); if (mode !== 'hand') setMode('hand'); const k = $('map').viewBox.baseVal.width / $('map').clientWidth;
  setCam({ ...cam, x: cam.x - dx * k, y: cam.y - dy * k }); drag = { x: e.clientX, y: e.clientY };
});
for (const t of ['pointerup', 'pointercancel']) $('map').addEventListener(t, () => { drag = null; });
const mapSize = new ResizeObserver(() => { if (cam) setCam(cam); }); mapSize.observe($('mapbox'));
$('chart').addEventListener('click', (e) => {
  const b = e.target.closest('[data-c]'); if (!b || busy || S.game.over) return;
  const twice = b.dataset.c === lastPick.c && e.timeStamp - lastPick.t < 450; lastPick = { c: b.dataset.c, t: e.timeStamp };
  if (twice && b.dataset.c === S.sel) return commit();
  if (b.getAttribute('aria-disabled') === 'true') { $('why').className = 'bad'; $('why').textContent = `${b.dataset.c}: ${view !== null ? 'go back to the latest turn to choose a move.' : BM.legal(me()).why[b.dataset.c]}`; return; }
  pick(b.dataset.c); $('chart').querySelector(`[data-c="${b.dataset.c}"]`).focus({ preventScroll: true });
});
$('commit').onclick = commit;
$('order').addEventListener('change', () => { const v = [1, 2, 3].map(k => $('b' + k).value); S.bursts = v[0] + v.join(''); save(); if (!busy) drawChart(); });
$('arcs').onchange = drawMap;
const look = (k) => { view = k >= S.history.length - 1 ? null : Math.max(0, k); draw(); };
$('first').onclick = () => look(0);
$('back').onclick = () => look((view === null ? S.history.length - 1 : view) - 1);
$('fwd').onclick = () => look(view + 1);
$('live').onclick = () => look(1e9);
$('again').onclick = () => play(S.history[view === null ? S.history.length - 1 : view], view);
$('helpBtn').onclick = () => $('help').showModal();
$('helpOk').onclick = () => $('help').close();
$('cancel').onclick = () => $('setup').close();
$('newBtn').onclick = () => {
  const o = S.opts, planes = (sel) => ['allied', 'central'].map(s => `<optgroup label="${s === 'allied' ? 'Allied' : 'Central'}">${Object.entries(BM.P).filter(([, d]) => d.side === s).map(([k, d]) => `<option value="${k}"${k === sel ? ' selected' : ''}>${d.name}</option>`).join('')}</optgroup>`).join('');
  const list = (m, sel) => Object.entries(m).map(([k, n]) => `<option value="${k}"${String(k) === String(sel) ? ' selected' : ''}>${n}</option>`).join('');
  $('form').innerHTML = `<div><label>Your plane<select id="fYou">${planes(o.you)}</select></label>
  <label>Fuel, both planes<select id="fFuel">${list({ 1: 'Normal tank', 2: 'Double', 3: 'Triple' }, o.fuel)}</select></label></div>
  <div><label>Enemy plane<select id="fFoe">${planes(o.foe)}</select></label>
  <label>Enemy pilot<select id="fLevel">${list({ rookie: 'Rookie', veteran: 'Veteran', ace: 'Ace' }, o.level)}</select></label></div>
  <label style="grid-column:1/-1">Rules<select id="fRules">${list(RULES, o.rules)}</select></label>`;
  $('setup').showModal();
};
// ---------- Problem reports ----------
const oops = []; addEventListener('error', (e) => { if (oops.length < 5) oops.push(`${e.message} (${String(e.filename).split('/').pop()}:${e.lineno})`); });
let packed = '';
function writeReport() {
  const o = S.opts, plain = (html) => { const d = document.createElement('div'); d.innerHTML = html; return d.textContent; }, d = S.draft || {};
  $('bugOut').value = `Blue Max duel: problem report\nFrom: ${d.name || '(no name)'}\nWhat went wrong: ${d.text || '(nothing written)'}\n
Duel: ${BM.P[o.you].name} against ${BM.P[o.foe].name}, ${o.level} pilot, rules: ${RULES[o.rules].split(':')[0]}, fuel x${o.fuel}
Turns flown: ${S.history.length}${view === null ? '' : `, looking back at turn ${S.history[view].turn}`}${S.game.over ? ', duel over' : ''}
Under the map: ${plain($('report').innerHTML.replace(/<\/(p|h2|button)>/g, ' ')).replace(/\s+/g, ' ').trim()}
Browser: ${navigator.userAgent}, window ${innerWidth}x${innerHeight}${oops.length ? '\nErrors: ' + oops.join('; ') : ''}\n
Duel data, please keep this part:\n${packed}\n`;
}
$('bugBtn').onclick = async () => {
  const d = S.draft || {}; let name = d.name || ''; try { name = name || localStorage.getItem('blue-max-tester') || ''; } catch (e) {}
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
$('start').onclick = () => { $('setup').close(); begin({ you: $('fYou').value, foe: $('fFoe').value, level: $('fLevel').value, fuel: +$('fFuel').value, rules: $('fRules').value }); };
addEventListener('keydown', (e) => { if (e.key === 'Enter' && e.target === document.body) commit(); });

function start(data) {
  let old = data && data.game ? data : null;
  if (!old) try { old = JSON.parse(localStorage.getItem(KEY)); } catch (e) {}
  if (old && old.v === 1 && old.game && BM.P[old.opts.you]) {
    S = old; layMap(); drawBursts(); if (S.sel) pick(S.sel, false); draw(); centre();
  } else begin({ you: 'CAM', foe: 'DR1', level: 'veteran', fuel: 1, rules: 'advanced' });
}
const hot = window.claude && window.claude.hot;
if (hot && hot.snapshot) hot.snapshot(() => S);
if (hot && hot.ready) hot.ready(start); else start(hot && hot.data);
}
