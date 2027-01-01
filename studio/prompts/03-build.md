Stage 3: build the first playable version of the game from `design/game-brief.md` and `design/numbers.md`.

Follow the template's own build step: `.claude/skills/prototype/references/one-shot-2-build.md` from its start (build it in this
session), then `one-shot-2c-self-check.md`. The folder is `prototypes/hollow-loom/`. `numbers.md` is the contract: where it gives a
rule or a number, build that; do not simplify it silently. Scope: every line under "First build"; nothing from "later stage", but
keep enemies, shapes and sounds as data or small tables, so that more of them can be added without rewriting.

This is a game for a demanding player. Spend the effort in this order:
1. The feel of the craft and the gun, and the net: immediate, readable, satisfying. Input handling exactly as section 3.
2. The look: silk, lamp light, cut-paper insects with real silhouettes, woven pattern where a net fell. It must look designed,
   not like debug drawing. Draw once into cached layers what does not move, so the busiest level stays at 60 fps.
3. Everything else in the contract.

Rules logic stays separate from drawing, sound and input (own section, no canvas or DOM inside), driven only by the fixed step and the
seed: it will be moved to TypeScript, tested and played by simulated players later. `window.game` must expose what the template's hook
asks, plus the full rules state.

Look at your own screenshots before you call a part done: title, level 1 with a net stretched, level 3 (River), a busy level 8 or 10,
game over, and a phone size (390x844). Fix what is ugly, overlapping or unclear. When the game is done, go through numbers.md section
by section against the code and fix what differs. Commit at each working milestone. Final report: what differs from the contract and
why, what was checked, what only a person can judge.
