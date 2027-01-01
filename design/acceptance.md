# Hollow Loom: acceptance

**Verdict: REJECT**, for one first-minute defect (finding 1) with a one-line fix. Nothing else I found blocks.

Judged: commit `145c1f6`, cloned into `$TMPDIR`, `npm ci`, `npm run build`, `npm run build:single`. Headless Chromium on macOS,
Node 25.8.0. Nothing was fixed. `b1a9a76` (deploy and studio files only) was committed while I was testing and is not judged.

## Findings, hardest first

### 1. BLOCKS: obeying the first prompt costs a life
- **Where:** level 1, the `MOVE` prompt; `promptNow()` in `src/screens.ts`, `promptMoves: 3` in `data/config.json`.
- **See it:** computer, press Enter. Move exactly where the arrow points (pointer on the moth's lane, or ArrowLeft twice) and wait for
  the next instruction. Reproduced by mouse on the clock's seed and `?seed=5`, by keys on `?seed=8`.
- **What happens:** the first moth is 2 lanes away and the prompt wants 3 lanes of movement. The arrow goes away, `MOVE` stays,
  `HOLD TO FIRE` never comes, and the moth takes a life (`REACHED AT THE RIM`) about 7 s into the first run. This breaks the brief's
  "the prompt says how to move, then how to fire". A player who wanders 3 lanes or fires unasked does not meet it; by thumb the drag
  itself fires, and I did not lose a life that way.
- **Smallest fix:** `promptMoves` 2 (and the "3 lanes" in `design/numbers.md` section 9).

### 2. IMPROVES: one short net press turns the gun off and nothing says so
- **Where:** play, before the net lesson; prompts and gun.
- **See it:** computer, level 1: click the right button once, then hold the left.
- **What happens:** the thread stays pinned on one lane. Holding fire for 1.5 s gave 0 shots and no `dry` event. The prompt still reads
  `MOVE` or `HOLD TO FIRE`; only a teal cord, a knot and `×1` show why. The same prompt stands on the phone with a thread out (there the
  next lift drops it). Numbers 5 intends the pin; the silence is the trouble.
- **Smallest fix:** while a thread is out, show the net prompt ("press again to drop") instead of the fire or move prompt.

### 3. IMPROVES: "reduce motion" is ignored once anything has been saved
- **Where:** `src/session.ts`, `save()`.
- **See it:** with motion allowed, press M twice (or finish a run with a score). Turn on the system's reduce-motion setting, reload.
- **What happens:** the media query matches, `settings.reduced` is `false`: flashing, shake and sway stay on. The default taken on the
  first visit was written to storage as if the player had chosen it.
- **Smallest fix:** store `reduced` only after the player has used the switch.

### 4. IMPROVES: "REACHED AT THE RIM" is not correct English
- **Where:** the label at the craft when a life is lost to an enemy.
- **See it:** let any moth reach the craft.
- **What happens:** it says the player "reached at the rim". The game-over screen has it right ("A miller reached you at the rim").
- **Smallest fix:** draw `CAUGHT AT THE RIM` (keep the internal cause string).

### 5. IMPROVES: the game-over tip cannot be understood
- **Where:** game over after a run with no net; `drawOver()` in `src/screens.ts`.
- **See it:** die without netting.
- **What happens:** "Three in one pay nine times one." A newcomer cannot tell what is three, one or nine.
- **Smallest fix:** "Catch three in one net: nine times the points of one."

### 6. IMPROVES: "WHOLE CLOTH +1000" explains nothing
- **Where:** level change after a level with no hole.
- **See it:** clear a level with the rim intact (film strip `computer-3`, level end).
- **What happens:** nothing on screen or on the title ties the words to an unbroken rim. "Whole cloth" in English also suggests
  something made up.
- **Smallest fix:** `RIM INTACT +1000`.

### 7. IMPROVES: README browser commands fail in a plain shell, and the note covers only one
- **Where:** README, "Run, test, build, publish"; `studio/chrome.sh`.
- **See it:** unset `PLAYWRIGHT_BROWSERS_PATH` and `PAGE_SHOT_BROWSER`, run `npm run check:same`, `check:sound` or `page-files`.
- **What happens:** all three exit 1 with `ls: /chromium_headless_shell-*/...: No such file`. The paragraph below the table names the two
  variables for `npm run check` only, and gives no command that installs a browser.
- **Smallest fix:** let `chrome.sh` look in Playwright's default cache too, and say which rows need a browser and how to install one.

### 8. IMPROVES: the pause screen's key list leaves out F
- **Where:** pause, computer. **See it:** press P.
- **What happens:** it lists P, R, M and N; F (flashing) works but is not listed.
- **Smallest fix:** add `F: flashing`.

## The brief, line by line

"Seen" = in the built game. "Tests" = relied on the 164 unit tests, not watched.

| Promise | Kept? | What I saw |
|---|---|---|
| Mouse, keys, one thumb; drag, hold, tap, sweep, lift | yes | Each moved, fired, pinned and dropped with real input events |
| The net: pin, stretch, drop, ×n, pattern left on the wall | yes | Seen: following the third group's arrow caught 3 on seeds 1–5 |
| Gun dead with a thread out | yes | Seen (but see 2) |
| Only gun kills give thread; a cut by whatever reaches it; holes mended | yes | Tests |
| Look: indigo silk, warm light, paper insects, woven title | yes | Screenshots at all three sizes; no emoji, no bare wireframe |
| Whole rim always on screen | yes | At 844x390 the safe-time ring at the top lane is clipped by a few px; rim and shuttle are whole |
| First minute: title, controls in three short lines, one press starts | nearly | One press starts; computer shows two lines, phone four |
| First minute: says how to move, then how to fire | **no** | Finding 1 |
| First minute: third group, net prompt, ×3 | yes | Seen |
| Level 1 only moths; 2 shots; 3 silverfish; 4 weevils | yes | Seen in stepped runs of each level |
| Three lives, level goes on; extra life; last life ends the run | yes | Seen; extra life at 50,000 |
| Fail when a third of the rim is eaten | yes | Tests |
| Run lengths 2–3 / 5–9 / 12–18 minutes | yes, simulated | `npm run balance` medians: 2.3–2.7 / 4.9–7.9 / 7.5–14.0 (the last is 14.0 for mixed play) |
| 4 kinds, ten tube shapes, endless after ten, earwig, cocoon | yes | Seen in stepped levels 1–12; 20 and 40 ran |
| Best score kept between visits | yes | 4321 still there after reload, on all three sizes |
| Title, play, cloth wipe, pause, game over, restart on one key | yes | Seen; R from pause and game over |
| Synthesised sound, music, mute | yes, measured | `check:sound` passes; I listened to nothing |
| Reduced-flash setting | yes | The switch works; see 3 for the system preference |
| Triple Reed; swaying from level 11 | yes | Film strip; far end moves at 11 and 12, hardly at 10 |
| 60 frames a second at the busiest level | not shown | See "could not check" |
| Avoid: Tempest's names, moves; downloads; server | yes | None seen; `npm run check` allows only the page's own files |
| Kill condition (only shooting or only netting wins) | not met, simulated | Mixed play has the best median score for average and strong; for beginners it is level with net play (1.02×) |
| "Still a real choice after ten minutes?" | open | Needs a person |

## Tried and found right

- Computer 1280x720, phone 390x844 ×3 and 844x390 ×3: start, every button on title, pause and game over, sound, music, flashing,
  resume, restart, play again, best after reload. No page errors.
- Resize and rotate with a thread out, and with the thumb down: play went on, the thread held, the lift dropped the net.
- Blur and hidden page with a thread out: paused, thread kept, nothing dropped.
- Mouse net, then arrow keys, then a touch drag (synthetic touch events): no error, no stuck input.
- 18 keys down at once and let go: nothing stuck. Twenty restarts in a row: a clean run each time.
- Two game-minutes of seeded random keys, mouse, touch and blur on each of levels 1, 10, 20, 40: no errors; craft and enemy lanes,
  depths, thread count, score and lives stayed in range.
- Ten game-minutes of accelerated bot play to level 20: no errors; JS heap 2.2 → 5.5 MB, canvases created 666 → 712.
- Storage throwing, `AudioContext` throwing or absent, `matchMedia` absent or without `addEventListener`, Wake Lock absent or refused,
  reduced motion on a first visit: each started, played and reached game over without an error.
- README commands, in this stage's environment (which sets the browser variables): `npm ci`, `test` (164 unit, 2 browser), `smoke`,
  `check` (1201 passed), `check:same`, `balance`, `strip`, `check:sound` with and without `--wav`, `check:frame`, `page-files` (no file
  changed), `build`, `build:single`, `dev` (panel by `?tune` and backquote), `studio/run.py report`: all exit 0.
- Licence: `LICENSE` keeps the template's MIT notice (2026 Donchitos). `package.json` has development tools only; the built bundle reads
  as the project's own code, and I saw no third-party file, font or sound in `dist/`.

## Could not check

- Real devices: thumb comfort, notches, iOS Safari, Firefox, sound by ear, a real tab switch.
- 60 frames a second on real hardware. `check:frame` (processor slowed 4×, headless) gave frame means of 12 ms (1280x720), 15 ms
  (phone) and 30 ms (1920x1080 ×2), 95th percentiles 17, 34 and 49 ms.
- A browser other than the headless shell: full Chrome crashes inside this stage's sandbox.
- `deploy/publish.sh` (publishing is the owner's step; not run). By reading only: since `b1a9a76` it stops without `DEPLOY_HOST` and
  `DEPLOY_DIR`, which the README's publish row does not mention.
- Whether the name "Hollow Loom" is free.
