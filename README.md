# tube-shooter

**Hollow Loom**: an original browser arcade game in the tube-shooter genre (the genre of Atari's *Tempest*), built by
Claude Code with no human in the loop. The studio around it is the [Claude Code Game Studios](https://github.com/Donchitos/Claude-Code-Game-Studios)
template 1.3.0 (MIT, commit abc0de7); its own README is `docs/CCGS-README.md`.

## Run, test, build, publish

Needs Node.js 22.12+ or 24 (what the web tools declare; 25.8 has passed the same checks). First: `npm ci`.

| What | Command |
|---|---|
| Play while changing it (dev server, tweak panel on the backquote key or `?tune`) | `npm run dev` |
| Rules under test, then the build in a browser (Vitest, Playwright) | `npm test` (quick boot test: `npm run smoke`) |
| The built game in a headless browser: every screen, device kind, and the server's policy | `npm run check` |
| Levels 1 to 5 as at an earlier commit: rules step by step (the base is in the script), then page input | `npm run check:same` |
| Simulated players: length of a run, scores, causes of death, lives a level (`design/balance.md`) | `npm run balance` |
| Film strips of nine moments, computer and phone (`production/qa/evidence/polish/`) | `npm run build:single && node tools/strip.mjs DIR` |
| The music measured: clipping, loudness, warnings 6 dB over it (`-- --wav DIR` writes a minute of levels 1, 5, 10) | `npm run check:sound` |
| A frame of level 15 with everything on, processor slowed 4 times | `npm run check:frame` |
| Draw the page icon, share picture and manifest again (`assets/page/`) | `npm run page-files` |
| Folder for a web server, `dist/` (allows no connections: `connect-src 'none'`) | `npm run build` |
| One HTML file that opens with a double click, `dist-single/index.html` | `npm run build:single` |
| Publish (the owner's step: any folder with an `index.html`) | `deploy/publish.sh dist` |

`npm run check` needs a Chromium headless shell: `studio/chrome.sh` finds Playwright's under
`PLAYWRIGHT_BROWSERS_PATH`; anywhere else set `PAGE_SHOT_BROWSER` to a Chrome or Chromium binary.

## Where things are

- `src/game/`: the rules and their types (no browser in them). `src/look/`: the picture. `src/sound.ts`, `src/music.ts`, `src/input.ts`,
  `src/screens.ts`, `src/main.ts` (loop and page), `src/session.ts` (what screens, input and loop share), `src/config.ts`.
- `data/`: every number (`config.json`) and list (`tables.json`: tubes, enemy kinds, levels); notes in `config-notes.md`.
- `design/game-brief.md`, `design/numbers.md`: the design record and the numbers the unit tests pin.
- `prototypes/hollow-loom/`: the first build, kept untouched to compare against.
- `PLAN.md`: stages and state. `studio/run.py`: runs a stage headless and keeps the cost ledger
  (`python3 studio/run.py report`: cost per stage).
