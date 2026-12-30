# Blue Max duel

A browser dogfight game on a flat hex map: a duel against an AI pilot, or a team fight with AI wingmen, with 19 First World War planes.
The rules follow the version played on the YouPlayIt website. The artwork and code are our own.

## Play
Open `index.html` in a browser. There is nothing to install or build.

## Files
- `index.html`: page and styles
- `ui.js`: map, plane cards, maneuver chart, log and problem reports
- `engine.js`: the rules. It also runs in Node, without a page
- `ai.js`: how the computer pilots choose their moves
- `planes.js`: plane data and maneuver schedules
- `report.js`: packs a duel into a problem report and unpacks it
- `store.js`: saves the fight in progress and upgrades older saves
- `NOTES.md`: decisions, ideas and the project plan

## Check
`node test.js` tests the rules and flies 250 automated fights, from duels to nine a side.

## Read a problem report
Save the report as a text file, then run `node tools/read-report.js report.txt`.
