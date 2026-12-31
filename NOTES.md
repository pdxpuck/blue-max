# Iron & Laurel (formerly Blue Max): solo game vs. AI pilots

## Name (JT, 2026-12-31)
- Iron & Laurel, "Dogfights of the Great War". Credit line: "Inspired by the classic board game Blue Max" and the unofficial fan project note.
- Unchanged on purpose: site address, repository name, storage keys (blue-max-*), the BM1 report format and share links, so nothing is lost. The Pour le Merite keeps its Blue Max nickname.
- Name search 2026-12-31 (web, Justia and Trademarkia results; not legal advice): no game, company or trademark called Iron & Laurel or Iron and Laurel found.
  A search of the USPTO and EUIPO databases themselves wasn't possible from here.
- Hosting at shellbackstudio.xyz: JT wants it, but not now (2026-12-31). Suggested address: ironandlaurel.shellbackstudio.xyz.
  Once GitHub Pages has a custom domain it redirects the old address, and browser saves belong to the old address.
  So a way to carry saves over has to be live before the switch.

## Goal
One human against AI pilots, and potentially alongside AI wingmen.

## Decided
- Rules target: the YouPlayIt website's version, flat (no altitude). The
  boxed game isn't available, so we work from what is online (30 Dec 2026).
- Interface: modeled on the new YouPlayIt layout, with our own artwork.

## Proposed, not yet confirmed
- Runs in a browser, no server.
- Build order: two-plane duel, then more aircraft, then teams.
- Later: optional altitude, campaign mode with pilot experience.
- AI: score each legal maneuver against the opponent's likely moves,
  then choose randomly among the best few. It commits before seeing
  the human's move. Difficulty and personality come from tuning that.
- Wingmen: same AI plus teamwork (avoid collisions and lines of fire,
  focus targets, help a friend who is being tailed).

## Reference material (reference/)
- planes: maneuver schedules, aircraft record sheets
- rules:  rulebook, errata, house rules
- tables: combat results, modifiers, damage chits
- map:    hex map

Plane data must come from these sheets, not from memory.
Online rules page: https://youplayit.net/play/bm_GameRulesFull.asp
(leaves out the Lewis gun and campaign rules, some rules modified)

## Status
- Duels and team fights are playable: https://pdxpuck.github.io/blue-max/
- All 19 planes, three AI skill levels, four rule sets.
- Combat tables and interface notes are in the project's files
  (combat-tables.md, interface-notes.md). The source code is on GitHub.

## Scenarios (2026-12-30)
- scenarios.js holds 12 scenarios in our own words. JT chose this over copying the YouPlayIt library into a public repository.
- Each has a date, a story, planes, and optional starting hexes, pilot levels and map size. Real events are in "past" and were checked against sources.
- won is the Allied win rate in test fights. After changing the AI or a scenario, run node tools/balance.js and update it.
- A setup carries scenario: its id, or null for a fight the player built. Records and campaigns can use that id, so don't change ids.
- Goals: three scenarios have one (hold out, get home, take photographs and get home). A goal belongs to one plane and only decides
  who wins, in judge() in engine.js. The flat rules stay as written. The other nine are won by the last side in the air, as JT expected.
- Each scenario sets its own fuel (double or triple tanks) and map size, because JT found fuel ran out too fast and wanted bigger maps.
  Both are YouPlayIt game options, and the player can change them. "huge" (37 by 25) is our own size.
- Fights saved before goals existed keep their old settings and have no goal.

## Screens and build order (from JT, 2026-12-30)
- The game opens on a start page, not the map: single dogfight, campaign, tutorial, build your own, how to play, and the fight in progress if there is one.
  Screens are switched by address (#fight), so the back button and refresh work. The fight is always saved.
- Order: start page, tutorial (a guided duel), choosing your starting hex, then the first campaign version:
  the headquarters page, one pilot flown through dated missions, rosters and leaderboard, and hospital, capture and death.
  Medals, news and transfer offers follow after that.
- Starting positions follow YouPlayIt: fixed, your side's area (within 4 hexes of the formation), or anywhere on the map. Each scenario has its own default. Anywhere is only ever the player's choice.
- tutorial.js holds the guided duel. Turns 1 to 4 are scripted with a fixed seed, and test.js flies them. It never touches a saved fight.
- Ideas for if there are more players: a leaderboard across all players, and matchmaking.

## Saved battles (JT's idea, built 2026-12-31)
- battles.js: five slots in localStorage (blue-max-battles). ui.js plays them back with S.replay set, which never touches the fight in progress.
- A replay shows the records and never works a turn out again, so rule changes don't alter old battles. If the record format
  changes, bring old ones up to date in Store.upgrade().
- Sharing is a link with the whole fight after #battle=, or a text file. A duel is around 5,000 characters and a ten-plane fight
  15,000 or more. Some chat apps cut links that long, which is why there is a file. Short links need a server, so they can come with accounts.
- A shared battle is untrusted: Battles.read() strips markup and checks every value. Any new field that reaches the page needs a check there.

## Campaign plan (approved by JT, comes after real aces)
- Raised by JT: does a downed pilot die, or can they walk away from a crash?
- The BGG Excel game's campaign is no help here: a pilot shot down, crashed or captured is always replaced by a new one with no experience.
  It does treat a plane that can't get off the enemy side as landed there and the pilot as captured.
- Idea to decide on: roll for each downed pilot after the fight. The cause comes from the plane's fate in summary().
  Fuel tank explosion or pilot killed: dead. Wings, fuselage or tail gone, or burned: usually dead, sometimes wounded.
  Out of fuel or engine dead and glided down: usually walks away. Side of the map decides captured or home: the west half is Allied, the east Central.
  The flat rules inside a fight don't change.
- From JT: being out can be a delay instead of an end. A wounded pilot spends time in hospital, and a captured pilot may
  escape, and either one is unavailable for part of the campaign. To decide: how long each lasts, the chance of escape, and who you fly meanwhile.
  For this each campaign pilot needs a status (fit, hospital, prisoner, dead) and the campaign date they are back.
- From JT: the campaign keeps one roster of pilots for both sides, marking who is available and how likely you are to meet them.
  Now and then a news item reports what happened to a pilot, even in fights you weren't in ("injured in a crash", "was killed").
  So each campaign turn also needs quick made-up results for the fights elsewhere. Those can be simple dice, not full fights.
- From JT: a leaderboard of the pilots with the most kills, across both sides, and a simple roster for each side.
  The roster shows kills and status (flying, hospital, prisoner, killed). Both read from the same pilot list as the news.
- Suggested, not confirmed by JT: medals at victory milestones, such as the Pour le Merite (the Blue Max) for German pilots.
  The number of victories needed rose during the war, so check dates and thresholds against sources first.
- From JT: a campaign page of its own, separate from the map, where the player sees their progress, the leaderboard and any medals.
  The news, the rosters and the next mission fit there too.
- Possible later, JT isn't sure it's needed: other squadrons try to recruit you, as in the old Red Baron game, and an offer from
  one with famous pilots is a big prize. To keep that open, every pilot on the roster has a squadron from the start, and it can change over time.
- JT's current thinking (2026-12-31, open for negotiation):
  - Being shot down: a roll based on how the plane was lost. A fuel explosion kills, gliding down usually means you walk away.
  - Hospital or prison: the calendar jumps ahead to the day you are back, so nobody actually waits. You lose time to fly and score,
    and others on the leaderboard can pass you or build a lead. Perhaps offer to fly as other pilots meanwhile.
  - Real pilots' fates are left to chance, not history. Planes still keep to the dates they served: no Dr.I in 1915.
  - Players choose who they fly for. That sets their planes and perhaps their start date: Americans came late, so they would start later.
  - Aces come before the campaign, because the regular game needs them too.
- Agreed with JT (2026-12-31):
  - Flying as another pilot during hospital or prison is optional, and those kills go to that pilot, so the time out still costs you.
  - You choose a country first. It sets your planes and start date. Campaigns start in January 1917 at the earliest, because
    the 19 planes cover nothing before that. Going back to 1915 needs sheets for earlier planes.
  - Americans start around spring 1918 with the Nieuport 28, or in 1917 with the Lafayette Escadrille (French service) and then
    transfer to a U.S. squadron in 1918.
  - The leaderboard shows kills per month beside the total, so a late start is a fair one.
- A roster entry must fit both kinds of pilot from the start: id, name, side, service, squadron (with dates), planes flown,
  skill, style, status, back-on date, kills, chance of meeting, and optional real-ace fields (dates at the front, history, paint scheme).
- The engine doesn't record where a plane fell in summary() yet, though its hex is in the final game state. Add it when campaigns start.
- Give campaign pilots an id and pilot.fixed so names.js leaves them alone. Retire the names of pilots who die.
- Idea, JT will consider it later (2026-12-31): a campaign pilot could start as a sergeant and earn a commission.
- Other ideas from the Excel game: rookies can't tail until they gain experience, aces choose special skills, new planes go to the best pilots.

## Campaign, first version (built 2026-12-31, v1.0.0)
- campaign.js is the war (no page code, tested in node), hq.js draws the headquarters page, ui.js handles its buttons.
- The whole campaign is one saved object (blue-max-campaign). A mission in the air has its own place (blue-max-mission), next to blue-max-duel.
- Every campaign simulates the war from 1 January 1917 to the start date first, so the others have scores when you arrive. All scores count from that day.
- Missions come every 4 to 9 days, 4 to 12 in winter. Kinds: free hunt, line patrol, big push, escort the camera, stop the camera.
  The first six missions have one enemy fewer. Three enemy squadrons are opposite you at a time and are met most.
- Fates (Campaign.fate): fuel explosion or pilot hit, dead. Otherwise shot down, 3 or more on a die lives, 4 or more if burned: hospital or, over
  enemy ground, prison. Gliding down on enemy ground, 5 or more gets back. Prisoners escape with 1 chance in 3 a month, others 1 in 15.
- Tested with computer pilots in the player's seat: at ace level a pilot lasts about 5 to 8 missions, but they never break off to save themselves.
- Göring is not on the roster at all in a German campaign.
- Squadron plane dates (SQUADS) are our approximations around the plane dates and ace records, not looked up one by one. Barker and the Italian front: he can't be met until October 1918.
- Not in yet: promotions (goes with the sergeant idea above) and special skills.

### Phones and tablets (built 2026-12-31, v1.5.0)
- Up to 1180 wide: one row at the top of a fight, with Objective, How to play, Report and New fight under More.
- Phones, upright (up to 640 wide) or sideways (up to 999 wide and 500 high): `handheld` in ui.js and the same sizes in the styles. Commit and the bursts are fixed to the bottom of the screen,
  the chart always fits the width, the stall label shares its row, the report folds behind Read more, plus and minus make way for pinching, and names on the map are larger. Sideways puts the chart beside the map.
- Upright tablets: map, Commit and nearly the whole chart on one screen. Sideways tablets use the desktop layout.
- Checked by touch in emulated iPhone, small phone and iPad sizes in Chromium. Not yet on a real iPhone, where Safari can differ.

### Accounts (built 2026-12-31, live from v1.5.1 behind the private link, the site's address with #account at the end)
- JT's requirements: players choose their own account name, an email address is never used or shown as the name, staying signed in takes no effort. JT turned down a campaign backup file.
- online/setup.sql is the whole database: `players` (id and chosen name, nothing else) and `saves` (campaign with its mission, fight with the last difficulty, battles). JT pastes it into the SQL Editor; it can be run again.
  Row rules let a signed-in player reach only their own rows, guests reach nothing. The game only calls my_account, get_save, put_save, choose_name and delete_my_account.
- Names: 3 to 20 letters and digits with spaces, dots, hyphens, underscores and apostrophes; unique whatever the capitals and spacing; no @ and nothing ending like a web address.
- The game always plays from the device's own saves, so it works offline. account.js sends changes 2.5 seconds after the last one, and looks for newer saves at start, on returning to the page and when the connection returns.
  Every save has a number, so a device never overwrites a save it hasn't seen. If both sides changed: battles are joined, for a single fight the latest wins, and for a campaign the player chooses.
- Signing out takes the saves off the device, after a warning if something isn't online yet. If a session is lost and somebody else signs in, the first player's saves are put aside until they return.
- online.js holds the address and the public key. Empty: no accounts at all. `open: false`: only a page opened with #account shows the button, for trying it on the live site first.
- A whole war packs to about 13 KB, so the free plan (500 MB) holds thousands of players. Free projects pause after a week without use; the game then keeps saving on the device.
- auth-lib.js is Supabase's own sign-in code, made by tools/vendor.js. It adds about 33 KB to the download.
- Tests: `node online/test.js` attacks the rules through real PostgreSQL, PostgREST and Supabase's sign-in server, with online/fake.js in place of Google. online/stack.sh shows how these were started (paths are from the test machine).
  Turning the row rules off makes it fail, so it does test them. A browser run with two devices covered signing in, carrying on a mission, offline play, clashes, two people on one device, signing out and deleting.
- Trial, 2026-12-31: JT signed in with a real Google account at the private link and it looked good. Email sign-up is off in Supabase, checked: it is refused, and Google still answers.
  Still to be confirmed by JT before the button is shown to everybody: the same campaign on a second device, and a turn on one showing up on the other.
- To open it to everybody: `open: true` in online.js, a version 1.6.0 entry that says so, and Google's app moved out of Testing.
- Setting up: Google stays in Testing at first, where only listed test users can sign in (up to 100). Opening it to everybody needs a home page and a privacy policy page on Google's form. Google shows the game's name only after checking the brand, which needs JT's own domain.
- Later: an emailed code as a second way to sign in, Discord possible. Skip passwords, Apple and Facebook. Google sign-in doesn't work inside some apps' built-in browsers.

### The move to ironandlaurel.shellbackstudio.xyz (prepared 2026-12-31 on the branch `move`, nothing switched)
- Browsers keep saves apart for each address. If this repository got the custom domain, GitHub would send pdxpuck.github.io/blue-max straight there and guests' saves would be stranded.
  So the game gets a new repository, iron-and-laurel, with the custom domain, and this one keeps serving one small page at the old address.
- That page (old-address.html, built with `node tools/build.js --old dist`) packs the saves into the link to the new address. The game (moving.js) puts them in place there, asks if both hold a campaign, and refuses links that don't come from the old address or that carry markup.
  The old page keeps its copy and can send it again with #again. Links to shared battles are passed on. Tested with both real addresses played by a test browser in Chromium, not in Safari.
- Order: 1. new public repository with the game, Pages from GitHub Actions. 2. custom domain in its Pages settings, then a CNAME record ironandlaurel -> pdxpuck.github.io, then Enforce HTTPS. Checking the domain with GitHub first (a TXT record) stops others from claiming it.
  3. Supabase, URL Configuration: add https://ironandlaurel.shellbackstudio.xyz/ to Redirect URLs, later make it the Site URL. 4. Google, the web client: add the JavaScript origin https://ironandlaurel.shellbackstudio.xyz. The redirect URI stays.
  5. try sign-in there. 6. only then the old address switches to its small page. Signed-in players sign in once more at the new address.
- The first deployment at the new address must build without the site address, because tools/build.js looks at the live version there.

### Difficulty levels (agreed with JT, built 2026-12-31, v1.4.0)
- Cadet, Veteran and Ace, in levels.js. A level changes the opposition, not how planes fly or the dice. The one exception is instant kills, off on Cadet.
- Veteran is exactly the game before 1.4.0 (compared over 26 missions). Old campaigns, and anyone with an old save, are Veteran. Somebody new starts on Cadet.
- Cadet: enemy skill one step down, more rookies, always one enemy fewer when you have a wingman, a crash kills on 1 (1 or 2 if burned).
  Ace: enemy skill one step up, one enemy more after the first six missions, a crash kills on 1 to 3 (1 to 4 if burned). Veteran: 1 or 2, 1 to 3.
- Only the player's own pilot gets the level's crash roll. Real aces keep their names, but fly one step lower on Cadet.
- Changing it between missions plans the same mission again from the same dice, so nobody can shop for an easier one. A mission in the air keeps its level.
- c.easiest is the easiest level actually flown, shown on the pilot card, for a fair leaderboard later.
- Single missions: replaces the old Other pilots choice. Numbers stay as the story has them. The rating (won) is for Veteran. Build your own already sets every pilot.
- node tools/levels.js measures it. With an ordinary computer pilot flying for the player, 40 pilots each: killed on 2%, 18% and 40% of missions;
  half last 34, 5 and 2 missions or more; missions won 91%, 70% and 30%. They never break off to save themselves, so a careful player should last longer.

### Medals, offers and news (built 2026-12-31, v1.1.0)
- Later, not now (JT, 2026-12-31): the log and medals will outgrow the headquarters page and need a popup or page of their own.
  Suggested: a service record page for your pilot with medals, mission log and victories, and only the latest medal and mission on headquarters.
- Medals (MEDALS and STEPS in campaign.js) come at a victory count. Real awards weren't automatic, so the counts are ours, set close to known cases:
  - Pour le Merite: 8 at first, about 16 to 20 in early 1917, about 30 by the end (Wikipedia, Pour le Merite). Ours: 16, 20 from April 1917, 25 from April 1918, 30 from August 1918.
    Wolff got it with 29 and Loewenhardt with 24. Hohenzollern: Boelcke at 6, Wolff and Loewenhardt at about 20. Ours: 12. The Iron Cross counts (1 and 4) are our guess.
  - Britain: McCudden's Military Cross at 5 and bar at 18, Mannock's at 4 and 15, DSO at 23, bar at 41, McCudden's Victoria Cross at 57. Ours: 5, 12, 20, 30, 50.
    The Distinguished Flying Cross dates from 3 June 1918 and we use it from then. Naval squadrons get the Distinguished Service Cross until April 1918.
  - France: Croix de guerre with a palm for each army citation. Fonck became a Knight of the Legion of Honor at about 10. Ours: 1, 5, 10, and Officer at 30. The Medaille militaire is left out, as we give no ranks to check it against.
  - United States: Distinguished Service Cross, set up January 1918, with oak leaf clusters. Rickenbacker had eight. Ours: 2, 5, 9, and the Medal of Honor at 20.
- Offers (invite, answer): after 5 missions and 3 victories, at most one every 45 days, more likely with more victories. Squadrons with real aces fit to fly ask from 8 victories. No offers in the Lafayette Escadrille, so everyone there still moves to the 94th.
- The Storks (JT asked if it was a bug): Escadrilles 3, 26, 73 and 103 together were Groupe de Combat 12, Les Cigognes, each with its own stork (Wikipedia, Groupe de Combat 12;
  Western Front Association). 67 replaced 73 in January 1918. Shown as group and note in SQUADS, not in the name.
- News: WAR has real events on real dates. Also a monthly count for the player's squadron and who leads. Campaigns saved by 1.0 get the medals already earned.

## Rule questions from playtesting
- Gliding has no time limit in the flat rules. JT chose to keep the rules as they are, without a forced-landing
  house rule, and to consider tweaks as playtesting goes on (2026-12-30).

## Stretch goal
- A miniatures version for board game nights, once the computer game's
  details are worked out. 3D print the planes, and maybe the chits and
  other table pieces. Use the miniatures rules or not, whichever makes
  sense. Nothing to do on this yet.

## Real aces (JT's idea, built 2026-12-31)
- aces.js holds 33 real pilots: service, squadrons with dates, planes with the months they flew them, victories, style, and paint.
  The campaign roster can start from this list: id, units, died and the plane dates are there for it.
- Any computer pilot at ace level is a real ace who flew that plane. Rookies and veterans keep invented names (names.js).
  In scenarios the date has to fit; your own fights ignore dates. No ace sits in two planes. The Siemens-Schuckert D.I has none.
- Scenarios name theirs with aces: { seat: id }: Richthofen in First Patrol, Voss in One Against Three, Campbell in Over the Home Field,
  Barker in The Long Way Home. In the other scenarios an ace takes a veteran's seat in 1 fight out of 8, and the text under the map says so.
- The player can fly as an ace. That changes the paint and the name on the card, nothing in the rules.
- pilot.pick is an ace chosen on purpose, pilot.ace the one in the seat now, pilot.guest one who dropped in by chance.
- All aces use the same ace skill for now. If a difference is wanted, it goes on the ace entry.
- The usual Fokker Dr.I is now olive green, because red belongs to Richthofen.
- Hermann Göring is an opponent only (JT, 2026-12-31): never flown by the player, never a wingman. His entry has foeOnly, Aces.flew() leaves
  him out unless asked for enemies, and Aces.cast() checks it again. The campaign must do the same. His bio says plainly what he became.
- Paint sources agree on is given plainly. Anything disputed or not confirmed has an "unsure" line the player can read:
  Lothar's yellow, Voss's and Udet's noses, Richthofen's D.Vs and earlier triplanes, Guynemer's SPAD XIII, Baeumer's colors, Stark's Pfalz D.XII.
- Months we estimated, because no source gave them: Fonck's change from SPAD VII to XIII, Lufbery's last months on the Nieuport 17,
  Nungesser's last months on the Nieuport 17, and Baeumer's Pfalz.

## When planes served (planes.js, by)
- From the English Wikipedia page of each plane, read 2026-12-31. January 1917 also stands for anything earlier.
- The SPAD VII left French front-line units bit by bit; no end date found, so it runs to the end of the war.
- American Camels: the 17th Aero Squadron, in combat from 15 July to 28 October 1918 under the British.
- The Siemens-Schuckert D.I only reached the front "well into 1917" and only in ones and twos, so Mirror Image moved from January to May 1917.
- The S.E.5 (April 1917) and Albatros D.V (May 1917) count as the S.E.5a and D.Va, whose own dates are June and October 1917.

## Sources for the aces
- English Wikipedia pages of each pilot, and of the planes and squadrons they flew. Lenz: theaerodrome.com.
- McCudden's red spinner: historynet.com and theaerodrome.com forum (quoting his memoir and High in the Empty Blue).
- Nungesser's stripes: acepilots.com. Barker's Camel: largescaleplanes.com. Barker's Snipe: RAF Museum.
- Göring: historynet.com and theaerodrome.com forum. The month he changed from Albatros D.III to D.V is our estimate.
- Lothar von Richthofen: Eduard, aviationfilm.com and ipmsstockholm.se. Udet's D.III: Eduard kit 8256.

## Versions (JT, 2026-12-31)
- version.js holds the number and the What's new list. Every screen shows it (number only, no date), and so does a problem report.
- Started at 0.9.0. The first campaign version is 1.0.0. The third number is for small updates.
- Raise it with every change to the game. The deploy compares the new page with the live one and stops if it changed without a higher number.
- The site is one page with all scripts inside (tools/build.js), so the number always matches the code that is running.
- The page asks the site for version.json now and then, and offers an update button when a newer version is out.

## Hosting (2026-12-30)
- Code: https://github.com/pdxpuck/blue-max. JT approved making it public on 2026-12-30.
- A push to main tests the game and puts it on https://pdxpuck.github.io/blue-max/
  (.github/workflows/deploy.yml). Only the game files go on the site.
- This file is public too, so leave out anything personal.
- Keep the reference PDFs, screenshots and BGG files out of any public repository: they are other people's work.
- Rights to the Blue Max name and game data are unchecked. Look into them before a wide release.

## Idea from JT: user accounts (2026-12-30, not started)
- Purpose: tie bug reports to testers, and later support games between several people.
- GitHub Pages only serves files, so accounts need a separate sign-in and database service.
- For games between people, the server must hold orders and hidden damage and resolve turns.
  engine.js already runs outside the browser (test.js uses it), so it can be reused there.
- Suggested order: bug report button without accounts, then accounts together with multiplayer.
- JT (2026-12-31): use Supabase, which JT already uses for other work. Google sign-in first, as most people have an account.
  Suggested, not confirmed: a separate Supabase project so players and data don't mix; accounts stay optional and guests can play; an emailed sign-in link later;
  a web address JT owns before many people play, because Google wants one for the sign-in page and saves live in the browser under the current address.
  Free Supabase projects pause after a week without use.

## Team fights (added 2026-12-30)
Rules come from JT's rules PDF of the YouPlayIt site. What the game does:
- 1 to 9 planes a side. Planes can share a hex and never collide.
- Each gun fires by itself at the target it can hit hardest. A plane exactly in the way, friend or enemy, blocks the shot.
- The repeat-fire bonus needs the same target as last turn. A two-seater's two guns may pick different targets.
- One tail per plane. Chains are fine, circles aren't. If the player can tail several planes, they choose one
  before seeing any direction.
- Everyone who hit a plane on its last turn gets the full 25 points and a kill. If it burns up, that includes
  whoever set it alight. Damage stops once a plane is down.
- The fight ends when one side has nobody left. The top pilot is ranked by points, then kills, then least damage taken.
- Other planes' damage is hidden, wingmen included, except under Simplified rules or after the fight.
- When the player is out, they can watch the rest or skip to the end.
Our own choices, because the rules don't say:
- Map sizes (17 by 11, 23 by 15, 29 by 19) and the starting formation.
- Smoke that turns to fire on a turn with no hits is credited to whoever caused the smoke.
- If both sides are wiped out at once, the side with more points wins. Duels keep their earlier rule.
AI teamwork, first version: pilots shared out targets, helped a friend who was being tailed, and knew each other's plans so they
kept out of the line of fire (changed in v1.3.0, see below). Against pilots who ignore each other, it won 183 of 330 four-a-side test fights.
Not in yet: choosing your own starting hex (planned with scenarios).

### Pilots far from the fight (JT's First Patrol report, fixed in v1.0.1)
- JT asked why Sgt. Satterthwaite, a veteran, hung back. Not the start, damage, fuel or style: they began as far off as JT, undamaged, balanced.
  Far from every enemy the scores of all moves were close together, and the usual chance in the choice (meant to keep pilots hard to
  predict in close) then sent them round in a circle on turns 3 to 6. They came within 4 hexes on turn 7, JT on turn 5.
- Now, beyond 7 hexes from the nearest enemy (in full from 10), choose() in ai.js pulls harder toward the target and leaves far less to chance.
  In First Patrol test fights, time spent pointing away while far off fell from 21% to 4%. All won values were measured again (400 fights each).
  The Long Way Home fell from 20 to 15 (now rated Very hard) and The Last Patrol from 40 to 31 (now Hard); no scenario was changed.

### Wingmen flying together (JT's idea, built 2026-12-31, v1.3.0)
- JT: flying together is safer than spreading out, and tailing applies to any plane you are behind, as a way to coordinate without talking.
- Sources: JT's rules PDF says you may tail "someone" you sit behind, doesn't mention sides or formation flying, and forbids closing a circle.
  The older online rules say a pilot may tail all eligible friendly planes but one enemy, allow circles with a die roll, and have optional formation
  flying (same hex and facing, the wingman may copy the leader's maneuver). Circles follow the PDF; friends and formations follow the online rules.
- Reading friends is automatic, for all friends you are behind, next to your one enemy tail. No shooting bonus. Not under Simplified rules.
- links() in ai.js works out who sees whom, in this order: enemy tails, formations, friends. Any link that would close a circle is left out.
- Formation: the player always leads, then the better pilot. The player gets no button to follow a computer leader. It comes up in about 3 of 100
  plane turns, and the wingman copied the leader about 70% of the time in test fights.
- Computer pilots no longer read each other's exact orders, only what the rules show. Without a hint they assume a friend flies straight on.
  They still share out targets, which only uses what is on the map.
- STICK in ai.js is the pull toward the nearest friend. Pilots more than 4 hexes from a friend fell from 9% to 6% of turns. Against the old AI
  the new one won 49% of 320 fights, so this is about how it feels, not strength.

## Ready for accounts, records and campaigns (JT, 2026-12-30: "Don't design us into a hole")
- A fight is plain data: setup, dice seed and orders. The same three always give the same fight, so a server can
  check a result by flying it again.
- `newGame(setup)` takes a list of planes with side, pilot and optional starting hex. A scenario is the same list.
- Every plane carries a pilot record with an id, so results can be tied to an account or a campaign pilot.
- `summary(game)` gives what a record or campaign needs: points, kills, damage and fate per pilot.
- `viewFor(game, seat)` leaves out what a player may not know, ready for games between people. The dice seed is
  left out too. In solo play the browser holds everything.
- All saving goes through `store.js`. Swap that file's load and save for a server later. Old saves are upgraded there.
- The engine and AI don't use the page, so they can run on a server.

## Project plan (JT asked for this on 2026-12-30; the order was updated by JT the same day)
Done
- [x] One-on-one duel against an AI pilot, with playtest fixes: map zoom, firing reports, jam warnings,
      aligned maneuver chart, hidden enemy damage, story-style endings.

- [x] Team fights with AI wingmen, and the remaining flat rules that go with them.

Next, in JT's order (2026-12-30): rules, scenarios, campaigns, aces
- [ ] Finish the flat rules: JT plays team fights and reports what's missing or wrong.
- [ ] Scenarios, including choosing your starting hex.
- [ ] Campaigns.
- [ ] Real WWI aces with fixed skills and tendencies, plus their paint schemes.

Also
- [x] "Report a problem" button: tester's name, what went wrong, and the full duel. Read one with
      node tools/read-report.js report.txt
- [x] Save the code in a GitHub repository named blue-max (game, tests, notes; no reference files).
      Done 2026-12-30: https://github.com/pdxpuck/blue-max
- [ ] Offered, JT hasn't answered: story-style wording for each turn's hits, with the numbers in small print.

Any time
- [ ] Open the game to testers with GitHub Pages. Look into rights to the name and game data before a wide release.

Later
- [ ] User accounts, built together with games between several people.
- [ ] Tilted 3D map, optional altitude, optional 36-chit damage deck.
- [ ] Stretch goal: 3D printed miniatures version for board game nights.
