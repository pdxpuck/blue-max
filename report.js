'use strict';
// Packs a whole duel into a short block of text for problem reports, and unpacks it again.
// Works in the page and in node (tools/read-report.js).
const Report = (() => {
  // Reads a whole stream, but gives up on anything far bigger than a fight could be.
  async function bytes(stream, max = 3e7) {
    const rd = stream.getReader(), out = []; let n = 0;
    for (;;) { const { done, value } = await rd.read(); if (done) break; n += value.length; if (n > max) { rd.cancel(); throw new Error('Too much data.'); } out.push(value); }
    const all = new Uint8Array(n); n = 0; for (const p of out) { all.set(p, n); n += p.length; } return all;
  }
  const to64 = (u8) => { let s = ''; for (const b of u8) s += String.fromCharCode(b); return btoa(s); };
  const from64 = (t) => Uint8Array.from(atob(t), c => c.charCodeAt(0));
  // Each turn starts where the last one ended, so only the first starting position is kept.
  const slim = ({ draft, ...s }) => ({ ...s, start: s.history.length ? s.history[0].before : null, history: s.history.map(({ before, ...r }) => r) });
  const full = ({ start, ...s }) => { let last = start; return { ...s, history: s.history.map(r => { const t = { ...r, before: last }; last = r.after; return t; }) }; };
  async function zip(text) {
    const raw = new TextEncoder().encode(text);
    if (typeof CompressionStream === 'undefined') return 'BM0:' + to64(raw);
    return 'BM1:' + to64(await bytes(new Blob([raw]).stream().pipeThrough(new CompressionStream('gzip'))));
  }
  const pack = (state) => zip(JSON.stringify(slim(state)));
  // Takes a whole report, or just its data. Line breaks and spaces added by mail programs don't matter.
  const unpack = async (text) => full(JSON.parse(await unzip(text)));
  async function unzip(text) {
    const m = /BM([01]):([A-Za-z0-9+/=\s>]+)/.exec(text); if (!m) throw new Error('No duel data found in this report.');
    let u8 = from64(m[2].replace(/[^A-Za-z0-9+/=]/g, ''));
    if (m[1] === '1') u8 = await bytes(new Blob([u8]).stream().pipeThrough(new DecompressionStream('gzip')));
    return new TextDecoder().decode(u8);
  }
  return { pack, unpack, zip, unzip, slim, full };
})();
if (typeof module !== 'undefined') module.exports = Report;
