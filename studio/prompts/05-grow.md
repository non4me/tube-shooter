Stage 5: turn the one-shot `prototypes/hollow-loom/` into the real project at the repository root, without changing how it plays.

Follow the template's `.claude/skills/prototype/references/one-shot-5-grow.md`, sections 2 to 7 (the answer to its question is: grow it).
Differences for this project:
- The game already has its rules apart (`rules.js`), tables in `config.js`, `look.js`, `sound.js`, input and screens in `index.html`.
  Target: `src/game/` (rules and types, strict, no `any` in them), `src/look/`, `src/sound.ts`, `src/input.ts`, `src/screens.ts`,
  `src/main.ts`, data in `data/`. Split a file only along a real seam.
- `.claude/` is read-only here: do not write there. Skip the record's edits of CLAUDE.md only if something blocks them, and say so.
- The proof that nothing changed is a same-seed comparison of the FULL rules state, old rules against new, over at least 20 seeds with
  scripted input on levels 1 to 15, step by step; not only the template's replay.
- Unit tests (Vitest) pin the contract of `design/numbers.md` sections 3 to 8, one test for each rule that a later change could break
  (net edge cases, spool limit, two events in one step, each enemy's life, holes and collapse, lives, level end, mirrored tubes).
  Each test must be able to fail: break the rule in a scratch copy and see it red, for at least ten of them.
- `prototypes/hollow-loom/check.mjs` becomes the browser check of the built game (`npm run check`), with all its cases.
- `npm run build` gives one folder `dist/` that runs from a web server under a policy that allows no connections
  (`connect-src 'none'`), and `npm run build:single` one HTML file that opens with a double click.
- Dependencies exact and few: what the scaffold brings, nothing more.
- `deploy/publish.sh` publishes any folder with an index.html; note in README.md how to run, test, build, publish.
Commit per step. Report: what moved where, the proofs with numbers, what still differs.
