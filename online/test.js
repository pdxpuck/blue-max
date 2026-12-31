'use strict';
// Checks the rules in setup.sql through the same doors a player's browser uses, against real copies of Supabase's servers (see NOTES.md).
// Run with: node online/test.js [address, default http://localhost:8000]
const assert = require('assert'), URL0 = process.argv[2] || 'http://localhost:8000';
const call = async (path, { token, method = 'POST', body, head = {} } = {}) => {
  const r = await fetch(URL0 + path, { method, headers: { 'content-type': 'application/json', ...(token ? { authorization: 'Bearer ' + token } : {}), ...head }, body: body === undefined ? undefined : JSON.stringify(body) }), t = await r.text();
  let json = null; try { json = JSON.parse(t); } catch (e) {} return { code: r.status, json };
};
const rpc = (token, f, body = {}) => call('/rest/v1/rpc/' + f, { token, body });
const join = async (n) => { const mail = `${n}${Date.now()}${Math.floor(Math.random() * 1e6)}@test.example`, r = await call('/auth/v1/signup', { body: { email: mail, password: 'correct horse battery' } }); assert.equal(r.code, 200, JSON.stringify(r.json)); return { token: r.json.access_token, id: r.json.user.id, mail }; };
const no = (r, what) => assert(r.code >= 400 || (Array.isArray(r.json) && !r.json.length), `${what}: ${r.code} ${JSON.stringify(r.json)}`);
(async () => {
  const a = await join('a'), b = await join('b'), tag = Math.random().toString(36).slice(2, 7), T = '/rest/v1/';
  // Saving, and the guard against wiping out another device's save.
  assert.deepStrictEqual((await rpc(a.token, 'my_account')).json, { name: null, saves: [] });
  assert.equal((await rpc(a.token, 'put_save', { which: 'campaign', content: 'A1', seen: 0, from_device: 'Phone' })).json, 1);
  assert.equal((await rpc(a.token, 'put_save', { which: 'campaign', content: 'A1b', seen: 0, from_device: 'Laptop' })).json, null);
  assert.equal((await rpc(a.token, 'put_save', { which: 'campaign', content: 'A2', seen: 1, from_device: 'Laptop' })).json, 2);
  assert.equal((await rpc(a.token, 'put_save', { which: 'campaign', content: 'A2b', seen: 1, from_device: 'Phone' })).json, null);
  const mine = (await rpc(a.token, 'get_save', { which: 'campaign' })).json; assert(mine.data === 'A2' && mine.rev === 2 && mine.device === 'Laptop');
  const race = await Promise.all(Array.from({ length: 8 }, (_, i) => rpc(a.token, 'put_save', { which: 'campaign', content: 'R' + i, seen: 2, from_device: 'x' }))); assert.equal(race.filter(r => r.json === 3).length, 1); assert.equal(race.filter(r => r.json === null).length, 7);
  // Somebody else, and a guest, get nowhere: not through the game's functions, and not through the tables themselves.
  assert.deepStrictEqual((await rpc(b.token, 'my_account')).json, { name: null, saves: [] }); assert.equal((await rpc(b.token, 'get_save', { which: 'campaign' })).json, null);
  assert.equal((await rpc(b.token, 'put_save', { which: 'campaign', content: 'B', seen: 3, from_device: '' })).json, null);
  assert.equal((await rpc(a.token, 'choose_name', { wanted: `Ann ${tag}` })).json, 'ok');
  for (const [who, token] of [['another player', b.token], ['a guest', undefined]]) {
    for (const t of ['saves', 'players']) {
      no(await call(`${T}${t}?select=*`, { token, method: 'GET' }), `${who} reads ${t}`); no(await call(`${T}${t}?${t === 'saves' ? 'owner' : 'id'}=eq.${a.id}`, { token, method: 'GET' }), `${who} reads ${t} by id`);
      const set = t === 'saves' ? { data: 'stolen' } : { name: 'Stolen' }, key = t === 'saves' ? 'owner' : 'id', head = { prefer: 'return=representation' };
      no(await call(`${T}${t}?${key}=eq.${a.id}`, { token, method: 'PATCH', body: set, head }), `${who} changes ${t}`); no(await call(`${T}${t}?${key}=eq.${a.id}`, { token, method: 'DELETE', head }), `${who} deletes ${t}`);
      no(await call(T + t, { token, body: t === 'saves' ? { owner: a.id, slot: 'fight', data: 'x' } : { id: a.id, name: 'Planted' }, head }), `${who} plants ${t}`);
      no(await call(`${T}${t}`, { token, body: t === 'saves' ? { owner: a.id, slot: 'campaign', data: 'x' } : { id: a.id, name: 'Planted' }, head: { prefer: 'resolution=merge-duplicates,return=representation' } }), `${who} overwrites ${t}`);
    }
  }
  for (const f of [['my_account'], ['get_save', { which: 'campaign' }], ['put_save', { which: 'fight', content: 'x', seen: 0, from_device: '' }], ['choose_name', { wanted: 'Guest Name' }], ['delete_my_account']]) no(await rpc(undefined, ...f), 'a guest calls ' + f[0]);
  // A player can't hand a row to somebody else, and a made-up or altered pass is refused.
  no(await call(`${T}saves?owner=eq.${a.id}`, { token: a.token, method: 'PATCH', body: { owner: b.id } }), 'giving a save away');
  const [h, p, s] = b.token.split('.'), claims = JSON.parse(Buffer.from(p, 'base64url')), forged = [h, Buffer.from(JSON.stringify({ ...claims, sub: a.id })).toString('base64url'), s].join('.'); no(await rpc(forged, 'my_account'), 'altered pass');
  no(await rpc([Buffer.from('{"alg":"none","typ":"JWT"}').toString('base64url'), Buffer.from(JSON.stringify({ ...claims, sub: a.id, role: 'service_role' })).toString('base64url'), ''].join('.'), 'my_account'), 'unsigned pass');
  for (const path of ['users', 'identities', 'sessions', 'refresh_tokens']) { no(await call(`${T}${path}?select=*`, { token: b.token, method: 'GET' }), 'sign-in tables'); no(await call(`${T}${path}?select=*`, { token: b.token, method: 'GET', head: { 'accept-profile': 'auth' } }), 'sign-in tables'); }
  assert.equal((await rpc(a.token, 'get_save', { which: 'campaign' })).json.rev, 3); assert.equal((await rpc(a.token, 'my_account')).json.name, `Ann ${tag}`);
  // Limits: only the game's own kinds of save, and none too big.
  no(await rpc(a.token, 'put_save', { which: 'other', content: 'x', seen: 0, from_device: '' }), 'odd kind'); no(await rpc(a.token, 'put_save', { which: 'fight', content: 'x'.repeat(700001), seen: 0, from_device: '' }), 'too big');
  assert.equal((await rpc(a.token, 'put_save', { which: 'fight', content: 'x'.repeat(700000), seen: 0, from_device: 'y'.repeat(99) })).json, 1);
  // Names: unique whatever the capitals and spacing, never an email address, changeable.
  const name = async (who, wanted) => (await rpc(who.token, 'choose_name', { wanted })).json;
  for (const x of [`Ann ${tag}`, `ANN${tag}`, `ann-${tag}`, `  Ann   ${tag} `]) assert.equal(await name(b, x), 'taken', x);
  for (const x of ['', 'ab', 'a@b.com', b.mail, 'john.smith.com', 'x'.repeat(21), '<b>Max</b>', 'Max\u200bWell', '-----', 'a--', '...', 'Max & Co', '__Max', 'a . . b']) assert.equal(await name(b, x), 'bad', x);
  for (const x of [`Lt. O'Neil ${tag}`, `Müller ${tag}`, `Bob_${tag}`]) assert.equal(await name(b, x), 'ok', x); assert.equal(await name(a, `Bob ${tag}`), 'taken'); assert.equal(await name(a, `ANN ${tag}`), 'ok'); assert.equal(await name(a, `Zed ${tag}`), 'ok'); assert.equal(await name(b, `Ann ${tag}`), 'ok');
  // Deleting an account takes its own rows only.
  await rpc(b.token, 'put_save', { which: 'fight', content: 'B', seen: 0, from_device: '' }); assert((await rpc(a.token, 'delete_my_account')).code < 300);
  assert.deepStrictEqual((await rpc(a.token, 'my_account')).json, { name: null, saves: [] }); no(await rpc(a.token, 'put_save', { which: 'fight', content: 'x', seen: 0, from_device: '' }), 'saving after deleting');
  assert.equal((await rpc(b.token, 'get_save', { which: 'fight' })).json.data, 'B'); assert.equal(await name(b, `Zed ${tag}`), 'ok');
  console.log('Account rules check passed.');
})().catch((e) => { console.error(e); process.exit(1); });
