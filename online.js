'use strict';
// Where accounts live. Both values are meant to be public: the database's own rules (online/setup.sql) decide who may see what.
// With an empty url the game has no accounts at all, and everything stays on the player's device.
// open: whether everybody sees the sign-in button. While false, only somebody who opens the page with #account at the end does.
const Online = { url: 'https://elthewnnrejrznhkmcnw.supabase.co', key: 'sb_publishable_jqX2Zt9JG5tFhQVHmibkAg_xrbjLVwB', provider: 'google', open: false };
