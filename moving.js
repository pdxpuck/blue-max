'use strict';
// Brings a player's saves along from the game's old address. A browser keeps saves apart for each address, so the page left at the
// old one (old-address.html) packs them into the link that leads here. The old page keeps its own copy.
const Moving = (() => {
  const OLD = 'https://pdxpuck.github.io', AGAIN = OLD + '/blue-max/#again', KINDS = ['campaign', 'fight', 'battles'], node = typeof Report === 'undefined', Pack = node ? require('./report.js') : Report, St = node ? require('./store.js') : Store;
  // Letters that are safe in an address.
  const toLink = (t) => t.replace(/^BM/, '').replace(':', '.').replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  const fromLink = (t) => { const m = /^([01])\.([\w-]+)$/.exec(t); if (!m) throw new Error('Not saves'); const d = m[2].replace(/-/g, '+').replace(/_/g, '/'); return `BM${m[1]}:${d}${'='.repeat((4 - d.length % 4) % 4)}`; };
  const all = () => KINDS.map(k => St.bundle(k)), any = (l) => l.some((t, i) => !St.blank(KINDS[i], t));
  // An unsent problem report stays behind: it is the only thing in a save that holds words as the player typed them.
  const trim = (s) => { try { const { draft, ...x } = JSON.parse(s); return draft === undefined ? s : JSON.stringify(x); } catch (e) { return s; } };
  const pack = async (l) => toLink(await Pack.zip(JSON.stringify(l.map((t, i) => KINDS[i] === 'battles' ? t : JSON.stringify(JSON.parse(t).map(s => s && s.startsWith('{') ? trim(s) : s))))));
  // Anybody can write a link, so nothing in it may carry markup. The game's own saves never do.
  const plain = (x) => typeof x === 'string' ? !/[<>"`]/.test(x) : !x || typeof x !== 'object' || Object.entries(x).every(([k, v]) => plain(k) && plain(v));
  async function read(link) {
    const l = JSON.parse(await Pack.unzip(fromLink(link))); if (!Array.isArray(l) || l.length !== KINDS.length) throw new Error('Not saves');
    for (const t of l) { const b = JSON.parse(t); if (!Array.isArray(b) || b.length > 2) throw new Error('Not saves'); b.forEach((s, i) => { if (s === null) return; if (typeof s !== 'string') throw new Error('Not saves'); let v = s; try { v = JSON.parse(s); } catch (e) { if (!/^[a-z]{1,12}$/.test(s)) throw e; } if (!plain(v)) throw new Error('Not saves'); }); }
    return l;
  }
  // Puts them on this device. What is already here is never lost without asking: battles are joined, a fight here stays, and between two campaigns the player chooses.
  async function take(link, choose) {
    const l = await read(link), got = [];
    for (const [i, k] of KINDS.entries()) {
      const here = St.bundle(k), text = l[i]; if (here === text || St.blank(k, text)) continue;
      let put = St.blank(k, here) ? text : k === 'battles' ? St.join(here, text) : k === 'campaign' && await choose(here, text) === 'account' ? text : null;
      if (put && put !== here) { if (!St.unbundle(k, put)) throw Object.assign(new Error('no room'), { full: true }); got.push(k); St.told(k); }
    }
    return got;
  }
  return { OLD, AGAIN, all, any, pack, read, take };
})();
if (typeof module !== 'undefined') module.exports = Moving;
