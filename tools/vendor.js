'use strict';
// Makes auth-lib.js, the sign-in part of Supabase's own library, as one file the page can hold. Only needed to move to a newer release.
// Run with: npm i --no-save @supabase/auth-js@2.121.0 esbuild && node tools/vendor.js
const fs = require('fs'), path = require('path'), root = path.join(__dirname, '..'), v = JSON.parse(fs.readFileSync(path.join(root, 'node_modules/@supabase/auth-js/package.json'))).version;
const r = require(path.join(root, 'node_modules/esbuild')).buildSync({ stdin: { contents: "export { GoTrueClient } from '@supabase/auth-js'", resolveDir: root }, bundle: true, minify: true, format: 'iife', globalName: 'SupaAuth', target: 'es2020', write: false });
fs.writeFileSync(path.join(root, 'auth-lib.js'), `// The sign-in part of Supabase's library: @supabase/auth-js ${v}, MIT License, Copyright (c) 2020 Supabase. Made by tools/vendor.js, not by hand.\n${r.outputFiles[0].text}`);
