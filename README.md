# Hollow Loom

**Play: https://arcade.troyanenko.com** (computer: mouse or keyboard; phone: one thumb)

An original browser arcade game in the tube-shooter genre (the genre of Atari's *Tempest*). You are a weaver's shuttle on the
rim of a silk tube: shoot the moths that climb it, or stretch a thread along the rim and drop it as a net. The gun is dead while the thread is out.

![Hollow Loom: shoot the moths, or spare them for one big net](assets/page/share.png)

## How it was made

The game is a test of how far Claude Code gets alone. The owner gave one task in a chat message: take
[Claude Code Game Studios](https://github.com/Donchitos/Claude-Code-Game-Studios), make an arcade game like Tempest, plan it, report progress and cost.
After that he said only where to publish it, that computers and phones both matter, and that a mouse comes first. All design, code, drawing, music, tests, reviews
and publishing were done by Claude Code (Opus 5.6 to design and build, Sonnet 5.6 to review and restructure).

| | |
|---|---|
| First playable version on the public address | **1 h 11 min** after the task |
| Version 1.0 | **3 h 23 min** after the task (2027-01-01) |
| Cost at API list prices | **$49.31** of a $60 limit: $35.91 for the stages, $13.39 for coordinating them |
| Really paid | nothing beyond a Claude subscription |

How it worked: one coordinating session planned the stages, and `studio/run.py` ran each as a separate headless Claude Code session
in a sandbox, with its own budget. The stages pass their state on through files in this repository.

| Stage | Cost | What it gave |
|---|---|---|
| Plan and foundation | $4.49 | the stages, the sandbox, the cost ledger |
| Design | $4.51 | the idea, a contract of numbers, a critic's 10 findings applied |
| First build | $6.28 | a playable game in 18 minutes |
| Review and fixes | $8.42 | 5 defects found by a second model; layouts for mouse and for touch |
| Project with tests | $3.70 | TypeScript; old and new rules equal over 1.8 million steps |
| Content | $8.51 | music, two more enemies, Triple Shot, swaying tubes |
| Balance | $6.11 | difficulty tuned on simulated players |
| Acceptance and 1.0 | $7.30 | rejected once by a fresh reviewer, 8 findings fixed |

What the template gave: its procedures for a one-shot prototype and for growing it into a project, and its scripts and rules. Its 49 agents
were not needed for a game of this size. What went wrong on the way, and why: [docs/retrospective.md](docs/retrospective.md).

The template is release 1.3.0 (commit abc0de7); its own README is [docs/CCGS-README.md](docs/CCGS-README.md). Licence: MIT, see [LICENSE](LICENSE).

## Run, test, build, publish

Needs Node.js 22.12+ or 24 (what the web tools declare; 25.8 has passed the same checks). First: `npm ci`. The rows marked
● need a headless browser as well: see below the table.

| What | Command |
|---|---|
| Play while changing it (dev server, tweak panel on the backquote key or `?tune`) | `npm run dev` |
| ● Rules under test, then the build in a browser (Vitest, Playwright) | `npm test` (without a browser: `npm run test:unit`; quick boot test: `npm run smoke`) |
| ● The built game in a headless browser: every screen, device kind, a newcomer's first minute, and the server's policy | `npm run check` |
| ● Levels 1 to 5 as at an earlier commit: rules step by step (the base is in the script), then page input | `npm run check:same` |
| Simulated players: length of a run, scores, causes of death, lives a level (`design/balance.md`) | `npm run balance` |
| ● Film strips of nine moments, computer and phone (`production/qa/evidence/polish/`) | `npm run build:single && node tools/strip.mjs DIR` |
| ● The music measured: clipping, loudness, warnings 6 dB over it (`-- --wav DIR` writes a minute of levels 1, 5, 10) | `npm run check:sound` |
| ● A frame of level 15 with everything on, processor slowed 4 times | `npm run check:frame` |
| ● Draw the page icon, share picture and manifest again (`assets/page/`) | `npm run page-files` |
| Folder for a web server, `dist/` (allows no connections: `connect-src 'none'`) | `npm run build` |
| One HTML file that opens with a double click, `dist-single/index.html` | `npm run build:single` |
| Publish (the owner's step: any folder with an `index.html`) | `deploy/publish.sh dist` |

The browser for the ● rows, once: `npx playwright install chromium-headless-shell`. Then tell the checks where it is, with one
of two variables (without either they stop with `No such file`):

- `PLAYWRIGHT_BROWSERS_PATH`: the folder Playwright installs to, in which `studio/chrome.sh` finds the newest headless shell.
  macOS: `export PLAYWRIGHT_BROWSERS_PATH="$HOME/Library/Caches/ms-playwright"`; Linux: `export PLAYWRIGHT_BROWSERS_PATH="$HOME/.cache/ms-playwright"`.
- `PAGE_SHOT_BROWSER`: the path of any Chrome or Chromium binary, used instead. `npm test` and `npm run smoke` need
  neither: they also look for an installed Chrome, Edge or Chromium and in Playwright's usual folder.

## Where things are

- `src/game/`: the rules and their types (no browser in them). `src/look/`: the picture. `src/sound.ts`, `src/music.ts`, `src/input.ts`,
  `src/screens.ts`, `src/main.ts` (loop and page), `src/session.ts` (what screens, input and loop share), `src/config.ts`.
- `data/`: every number (`config.json`) and list (`tables.json`: tubes, enemy kinds, levels); notes in `config-notes.md`.
- `design/game-brief.md`, `design/numbers.md`: the design record and the numbers the unit tests pin.
- `prototypes/hollow-loom/`: the first build, kept untouched to compare against.
- `PLAN.md`: stages and state. `studio/run.py`: runs a stage headless and keeps the cost ledger
  (`python3 studio/run.py report`: cost per stage).
