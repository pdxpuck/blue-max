'use strict';
// Keeps a signed-in player's saves the same on every device. The game always plays from the saves on this device (store.js), so it
// works without a connection. This part copies them to the account, and brings in what another device saved.
// Each kind of save has a number that goes up with every save online. A device only overwrites the number it saw last.
const Account = (() => {
  const META = 'blue-max-online', SLOTS = ['campaign', 'fight', 'battles'], on = typeof Online !== 'undefined' && !!Online.url;
  let auth = null, user = null, name = null, state = 'guest', running = null, again = false, timer = 0, wait = 0, hooks = { change() {}, pulled() {}, choose: async () => null };
  const hash = (t) => { let a = 0xdeadbeef, b = 0x41c6ce57; for (let i = 0; i < t.length; i++) { const c = t.charCodeAt(i); a = Math.imul(a ^ c, 2654435761); b = Math.imul(b ^ c, 1597334677); } return (a >>> 0).toString(36) + (b >>> 0).toString(36) + t.length; };
  const readMeta = () => { try { return JSON.parse(localStorage.getItem(META)) || null; } catch (e) { return null; } };
  const meta = () => readMeta() || { user: user && user.id, slots: {}, at: {} };
  const keep = (f) => { const m = meta(); f(m); try { localStorage.setItem(META, JSON.stringify(m)); } catch (e) {} };
  const say = (s) => { if (state !== s) { state = s; hooks.change(); } };
  const device = () => { const u = navigator.userAgent; return /iPhone/.test(u) ? 'iPhone' : /iPad/.test(u) || /Mac/.test(u) && navigator.maxTouchPoints > 1 ? 'iPad' : /Android/.test(u) ? 'Android' : /CrOS/.test(u) ? 'Chromebook' : /Mac/.test(u) ? 'Mac' : /Windows/.test(u) ? 'Windows PC' : 'computer'; };
  async function rpc(f, body = {}) {
    const { data } = await auth.getSession(); if (!data.session) throw Object.assign(new Error('signed out'), { out: true });
    const r = await fetch(`${Online.url}/rest/v1/rpc/${f}`, { method: 'POST', headers: { 'content-type': 'application/json', apikey: Online.key, authorization: 'Bearer ' + data.session.access_token }, body: JSON.stringify(body) });
    if (!r.ok) throw Object.assign(new Error(`${f}: ${r.status}`), { out: r.status === 401, code: r.status }); const t = await r.text(); return t ? JSON.parse(t) : null;
  }
  // A save as it travels: this device's text for one kind, the game version that wrote it, packed small.
  const wrap = (slot, text) => Report.zip(JSON.stringify({ g: Version.NOW, text }));
  async function fetched(slot) {
    const r = await rpc('get_save', { which: slot }); if (!r) return null; const x = JSON.parse(await Report.unzip(r.data));
    if (Version.newer(x.g, Version.NOW)) throw Object.assign(new Error('old game'), { old: true }); return { ...r, text: x.text };
  }
  const settle = (slot, rev, text) => keep(m => { m.slots[slot] = { rev, hash: hash(text) }; });
  async function push(slot, text, seen) { const rev = await rpc('put_save', { which: slot, content: await wrap(slot, text), seen, from_device: device() }); if (rev) settle(slot, rev, text); return !!rev; }
  // Puts a save from the account on this device, unless the player changed something while it was on its way.
  function put(slot, r, was) { if (Store.bundle(slot) !== was || !user) return false; if (!Store.unbundle(slot, r.text)) throw Object.assign(new Error('no room'), { full: true }); settle(slot, r.rev, Store.bundle(slot)); hooks.pulled(slot); return true; }
  // One kind of save. Returns false when something moved meanwhile and it has to be looked at again.
  async function one(slot, r) {
    const text = Store.bundle(slot), m = meta().slots[slot] || { rev: 0, hash: null }, seen = r ? r.rev : 0, changed = hash(text) !== m.hash, blank = Store.blank(slot, text);
    if (!r) return blank || push(slot, text, 0); if (seen === m.rev) return !changed || push(slot, text, seen);
    const o = await fetched(slot); if (!o) return false;
    if (!changed || blank) return put(slot, o, text); if (o.text === text) { settle(slot, o.rev, text); return true; }
    // Both this device and another one saved something new.
    if (Store.blank(slot, o.text)) return push(slot, text, o.rev);
    if (slot === 'battles') { const all = Store.join(text, o.text); if (Store.bundle(slot) !== text) return false; if (!Store.unbundle(slot, all)) throw Object.assign(new Error('no room'), { full: true }); hooks.pulled(slot); return push(slot, Store.bundle(slot), o.rev); }
    const here = meta().at[slot] || 0, mine = slot === 'fight' ? (here > Date.parse(o.at) ? 'here' : 'account') : await hooks.choose(text, o);
    if (!mine) throw Object.assign(new Error('undecided'), { undecided: true }); if (Store.bundle(slot) !== text) return false;
    return mine === 'here' ? push(slot, text, o.rev) : put(slot, o, text);
  }
  async function pass() {
    for (let i = 0; i < 6; i++) {
      const a = await rpc('my_account'); if (a.name !== name) { name = a.name; keep(m => { m.name = name; }); hooks.change(); }
      let done = true; for (const s of SLOTS) if (!await one(s, a.saves.find(x => x.slot === s))) done = false; if (done) return;
    }
    throw new Error('busy');
  }
  // Brings the device and the account together. Safe to call at any time.
  function sync() {
    if (!user) return Promise.resolve(false); if (running) { again = true; return running; } clearTimeout(timer);
    const locked = navigator.locks ? (f) => navigator.locks.request('blue-max-sync', f) : (f) => f();
    return running = (async () => {
      let ok = false; try { if (state !== 'undecided') say('saving'); do { again = false; await locked(pass); } while (again); ok = true; wait = 0; say('saved'); }
      catch (e) { if (user) { say(e.out ? 'expired' : e.old ? 'old' : e.full ? 'full' : e.undecided ? 'undecided' : 'offline'); if (state === 'offline') { wait = Math.min(300, (wait || 7) * 2); timer = setTimeout(sync, wait * 1000); } } }
      running = null; return ok;
    })();
  }
  const dirty = () => SLOTS.some(s => { const t = Store.bundle(s), m = meta().slots[s]; return m ? hash(t) !== m.hash : !Store.blank(s, t); });
  // Called after every save on this device. Waits for a quiet moment, so a turn is sent once.
  function touched(slot) { if (!user) return; keep(m => { m.at[slot] = Date.now(); }); if (state === 'undecided' || state === 'expired') return; clearTimeout(timer); timer = setTimeout(sync, 2500); }
  // Somebody signed in. Saves a different account left on this device are put aside for their owner.
  function enter(u) {
    user = u; const m = readMeta();
    if (m && m.user && m.user !== u.id) { try { localStorage.setItem('blue-max-kept-' + m.user, JSON.stringify({ meta: m, saves: SLOTS.map(s => Store.bundle(s)) })); } catch (e) {} clear();
      try { const k = JSON.parse(localStorage.getItem('blue-max-kept-' + u.id)); if (k) { SLOTS.forEach((s, i) => Store.unbundle(s, k.saves[i])); localStorage.setItem(META, JSON.stringify(k.meta)); localStorage.removeItem('blue-max-kept-' + u.id); } } catch (e) {}
      SLOTS.forEach(s => hooks.pulled(s)); }
    keep(x => { x.user = u.id; }); name = meta().name || null; hooks.change(); return sync();
  }
  function clear() { SLOTS.forEach(s => Store.wipe(s)); try { localStorage.removeItem(META); } catch (e) {} }
  async function start(h) {
    hooks = { ...hooks, ...h }; if (!on || !window.isSecureContext && location.hostname !== 'localhost') return;
    Store.watch(touched); const q = new URLSearchParams(location.search), back = q.has('code') || q.has('error'), m = readMeta(); if (m && m.user) { name = m.name || null; state = 'expired'; hooks.change(); }
    auth = new SupaAuth.GoTrueClient({ url: Online.url + '/auth/v1', headers: { apikey: Online.key }, storageKey: 'blue-max-auth', flowType: 'pkce', detectSessionInUrl: true, persistSession: true, autoRefreshToken: true });
    auth.onAuthStateChange((e, s) => setTimeout(() => { if (e === 'SIGNED_OUT' && user) { user = null; say('expired'); } else if (s && s.user && (!user || user.id !== s.user.id)) enter(s.user); }, 0));
    const { data } = await auth.getSession().catch(() => ({ data: {} })), fine = !!(data && data.session);
    if (back && /[?&](code|error)=/.test(location.search)) history.replaceState(null, '', location.pathname + location.hash);
    if (back && !fine) h.failed(q.get('error') === 'access_denied');
    addEventListener('online', sync); document.addEventListener('visibilitychange', () => { if (document.hidden ? dirty() : true) sync(); });
    if (fine && !user) enter(data.session.user); if (back && fine) h.arrived();
  }
  const signIn = async () => { const { error } = await auth.signInWithOAuth({ provider: Online.provider, options: { redirectTo: location.origin + location.pathname, ...(Online.provider === 'google' ? { queryParams: { prompt: 'select_account' } } : {}) } }); if (error) throw error; };
  // Leaves the account and takes its saves off this device. Without force it stops when something isn't online yet.
  async function signOut(force) { if (user) await sync(); if (!force && dirty()) return false; user = null; clearTimeout(timer); clear(); await auth.signOut({ scope: 'local' }).catch(() => {}); return true; }
  async function choose(wanted) { const r = await rpc('choose_name', { wanted }); if (r === 'ok') { name = wanted.trim().replace(/\s+/g, ' '); keep(m => { m.name = name; }); hooks.change(); } return r; }
  async function remove() { await rpc('delete_my_account'); user = null; clearTimeout(timer); clear(); await auth.signOut({ scope: 'local' }).catch(() => {}); }
  return { on, start, sync, signIn, signOut, choose, remove, dirty, get name() { return name; }, get state() { return state; }, get user() { return user; } };
})();
