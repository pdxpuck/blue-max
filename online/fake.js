'use strict';
// For tests only. Stands in for the parts of Supabase and Google that a test machine doesn't have: one address (8000) in front of the
// real sign-in server (9999) and the real data server (3000), and a sign-in company (9100) that asks nothing and says who you are.
// The next sign-in is whoever /as?mail=... named last. GET 8000/down?on=1 plays a lost connection.
const http = require('http'); let who = 'one@test.example', down = false;
const send = (res, code, body, h = {}) => { res.writeHead(code, { 'content-type': 'application/json', ...h }); res.end(typeof body === 'string' ? body : JSON.stringify(body)); };
http.createServer((req, res) => {
  const cors = { 'access-control-allow-origin': req.headers.origin || '*', 'access-control-allow-headers': req.headers['access-control-request-headers'] || '*', 'access-control-allow-methods': 'GET,POST,PUT,PATCH,DELETE' };
  if (req.url.startsWith('/down')) { down = /on=1/.test(req.url); return send(res, 200, { down }, cors); }
  if (down) return req.socket.destroy();
  if (req.method === 'OPTIONS') return send(res, 200, '', cors);
  const m = /^\/(auth|rest)\/v1(\/.*)$/.exec(req.url); if (!m) return send(res, 404, {}, cors);
  const h = { ...req.headers, host: 'localhost' }; delete h.connection; if (m[1] === 'rest' && !h.authorization) delete h.authorization;
  const up = http.request({ port: m[1] === 'auth' ? 9999 : 3000, path: m[2], method: req.method, headers: h }, (r) => { const o = { ...r.headers }; for (const k of Object.keys(o)) if (k.startsWith('access-control')) delete o[k]; res.writeHead(r.statusCode, { ...o, ...cors }); r.pipe(res); });
  up.on('error', () => send(res, 502, {}, cors)); req.pipe(up);
}).listen(8000);
http.createServer((req, res) => {
  const u = new URL(req.url, 'http://x'), id = [...who].reduce((a, c) => (a * 31 + c.charCodeAt(0)) >>> 0, 7);
  if (u.pathname === '/as') { who = u.searchParams.get('mail'); return send(res, 200, { who }); }
  if (u.pathname.endsWith('/authorize')) return who === 'refuse' ? send(res, 302, '', { location: `${u.searchParams.get('redirect_uri')}?error=access_denied&error_description=No&state=${u.searchParams.get('state')}` }) : send(res, 302, '', { location: `${u.searchParams.get('redirect_uri')}?code=${encodeURIComponent(who)}&state=${u.searchParams.get('state')}` });
  if (u.pathname.endsWith('/access_token')) return send(res, 200, { access_token: 'x', token_type: 'bearer', scope: 'user:email' });
  if (/\/emails$/.test(u.pathname)) return send(res, 200, [{ email: who, primary: true, verified: true }]);
  if (/\/user$/.test(u.pathname)) return send(res, 200, { id, login: who.split('@')[0], name: 'Real Name', email: who, avatar_url: '' });
  send(res, 404, {});
}).listen(9100);
