# Blue Max: solo game vs. AI pilots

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
- First one-on-one duel is playable: (private link)
- All 19 planes, three AI skill levels, four rule sets.
- Combat tables and interface notes are in the project's files
  (combat-tables.md, interface-notes.md), and so is the source code (duel).

## Stretch goal
- A miniatures version for board game nights, once the computer game's
  details are worked out. 3D print the planes, and maybe the chits and
  other table pieces. Use the miniatures rules or not, whichever makes
  sense. Nothing to do on this yet.

## Idea from JT: real aces (2026-12-30, not started)
- Fill encounters with real WWI aces instead of the invented names in duel/ui.js (NAMES).
- Random by default; chosen on purpose for fixed scenarios and campaign play.
- Each ace could have a fixed skill and tendencies. The AI already has skill (rookie, veteran, ace)
  and style (aggressive, balanced, cautious), so an ace can start as a name, side, planes flown, skill and style.
- Look up each ace's planes and flying habits from sources before adding them.
- JT also wants paint schemes matched to the well-known pilots and their aircraft. Check each scheme
  against sources; mark any colors that historians dispute. Could carry over to the printed miniatures.

## Hosting (2026-12-30)
- JT is leaning towards GitHub for the code and later the public page (GitHub Pages). Not set up yet;
  JT said later. Code lives in /mnt/project-files/duel until then.
- Keep the reference PDFs, screenshots and BGG files out of any public repository: they are other people's work.
- Rights to the Blue Max name and game data are unchecked. Look into them before a wide release.

## Idea from JT: user accounts (2026-12-30, not started)
- Purpose: tie bug reports to testers, and later support games between several people.
- GitHub Pages only serves files, so accounts need a separate sign-in and database service.
- For games between people, the server must hold orders and hidden damage and resolve turns.
  engine.js already runs outside the browser (test.js uses it), so it can be reused there.
- Suggested order: bug report button without accounts, then accounts together with multiplayer.

## Project plan (JT asked for this on 2026-12-30; the order is Claude's suggestion)
Done
- [x] One-on-one duel against an AI pilot, with playtest fixes: map zoom, firing reports, jam warnings,
      aligned maneuver chart, hidden enemy damage, story-style endings.

Next
- [x] "Report a problem" button: tester's name, what went wrong, and the full duel. Read one with
      node tools/read-report.js report.txt
- [ ] Save the code in a private GitHub repository named blue-max (game, tests, notes; no reference files).
      JT approved it on 2026-12-30. Waiting for JT to create the empty repository on GitHub.
- [ ] Offered, JT hasn't answered: story-style wording for each turn's hits, with the numbers in small print.

Then
- [ ] Open the game to testers with GitHub Pages. Look into rights to the name and game data first.
- [ ] Real WWI aces with fixed skills and tendencies, plus their paint schemes.
- [ ] AI wingmen and team fights.

Later
- [ ] User accounts, built together with games between several people.
- [ ] Fixed scenarios and campaign play.
- [ ] Tilted 3D map, optional altitude, optional 36-chit damage deck.
- [ ] Stretch goal: 3D printed miniatures version for board game nights.
