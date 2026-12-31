# Iron & Laurel

*Dogfights of the Great War*

A browser dogfight game on a flat hex map: a duel against an AI pilot, or a team fight with AI wingmen, with 19 First World War planes.
The artwork and code are our own.

## Play
Play it at https://pdxpuck.github.io/blue-max/, or open `index.html` in a browser. There is nothing to install or build.

## Files
- `index.html`: page and styles
- `ui.js`: map, plane cards, maneuver chart, log and problem reports
- `engine.js`: the rules. It also runs in Node, without a page
- `ai.js`: how the computer pilots choose their moves
- `levels.js`: the difficulty levels
- `online.js`, `account.js`, `auth-lib.js`: accounts and saves that follow the player; `online/setup.sql` is the database
- `planes.js`: plane data and maneuver schedules
- `campaign.js`: the campaign: calendar, squadrons, pilots, missions and fates
- `hq.js`: the campaign's headquarters page
- `version.js`: the version number and what changed
- `tools/build.js`: puts everything into one page for the site
- `report.js`: packs a duel into a problem report and unpacks it
- `store.js`: saves the fight in progress and upgrades older saves
- `NOTES.md`: decisions, ideas and the project plan

## Check
`node test.js` tests the rules and flies 250 automated fights, from duels to nine a side.

## Read a problem report
Save the report as a text file, then run `node tools/read-report.js report.txt`.

## Credits
This is an unofficial fan project, inspired by the classic board game Blue Max, designed by Phil Hall and published by GDW.
It follows the rules, plane data and combat tables of the online version at [YouPlayIt](https://www.youplayit.net/).
It isn't affiliated with or endorsed by either of them. The board game's name and data belong to their owners.
