'use strict';
// Builds the site into a folder: one page with every script inside it, and version.json with its number.
// One file means the number on the screen always belongs to the code that is running, never to a mix of old and new files.
// Run with: node tools/build.js dist [address of the site]. With an address it stops when the page changed but the version didn't go up.
const fs = require('fs'), path = require('path'), V = require('../version.js'), root = path.join(__dirname, '..');
function page(name = 'index.html', least = 10) {
  let n = 0; const html = fs.readFileSync(path.join(root, name), 'utf8').replace(/<script src="([\w-]+\.js)"><\/script>/g, (_, f) => {
    const js = fs.readFileSync(path.join(root, f), 'utf8'); if (/<\/script|<!--/i.test(js)) throw new Error(`${f} can't go inside the page as it is.`); n++; return `<script>\n${js}</script>`;
  });
  if (n < least || /<script src=/.test(html)) throw new Error('Some scripts were not found in ' + name);
  return html;
}
// Why this page may not replace the live one, or '' when it may.
const refuse = (html, v, live) => !live || live.html === html || V.newer(v, live.v) ? '' : `The game changed, but its version is still ${v} and the site has ${live.v}. Raise it in version.js and say what is new.`;
async function look(site) {
  const get = (f) => fetch(`${site.replace(/\/$/, '')}/${f}?${Date.now()}`, { cache: 'no-store' }), r = await get('version.json');
  if (r.status === 404) return null; // the site has no version yet
  if (!r.ok) throw new Error(`The site answered ${r.status}, so its version is unknown.`);
  const h = await get('index.html'); if (!h.ok) throw new Error(`The site answered ${h.status}.`); return { v: (await r.json()).version, html: await h.text() };
}
if (require.main === module) (async () => {
  // node tools/build.js --old folder: the page that stays at the old address and sends players on.
  if (process.argv[2] === '--old') { const d = process.argv[3]; fs.mkdirSync(d, { recursive: true }); const h = page('old-address.html', 4); for (const f of ['index.html', '404.html']) fs.writeFileSync(path.join(d, f), h); fs.writeFileSync(path.join(d, 'version.json'), JSON.stringify({ version: V.NOW }) + '\n'); return console.log('Built the page for the old address.'); }
  const [out, site] = process.argv.slice(2), html = page(), no = site ? refuse(html, V.NOW, await look(site)) : ''; if (no) throw new Error(no);
  fs.mkdirSync(out, { recursive: true }); fs.writeFileSync(path.join(out, 'index.html'), html); fs.writeFileSync(path.join(out, 'version.json'), JSON.stringify({ version: V.NOW }) + '\n');
  console.log(`Built version ${V.NOW}, ${Math.round(html.length / 1024)} KB.`);
})().catch((e) => { console.error(e.message); process.exit(1); });
module.exports = { page, refuse };
