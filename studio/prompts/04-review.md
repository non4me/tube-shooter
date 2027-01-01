You did not build this game. Review `prototypes/hollow-loom/` against `design/numbers.md` (the contract) and `design/game-brief.md`.
Change no game file; write only `design/review-2.md` and throwaway scripts in $TMPDIR. Do not trust the builder's evidence folder.

Three passes, in this order:
1. RULES. Load `config.js` and `rules.js` in Node (they have no DOM) and test the contract by experiment, rule by rule, sections 2-8:
   set up the exact situation in the state, step, compare. Cover every enemy's whole life, the net's edge cases, a lost life with a
   thread out, two events in one step, rim collapse, open ends, mirrored shapes (levels 11-20), extra lives, level end, and a fuzz of
   200 random-input runs looking for an exception, a stuck level, a craft on a lane it may not stand on, NaN, or a level that never ends.
2. INPUT AND SCREENS, in a real page with the Playwright browsers already installed (PLAYWRIGHT_BROWSERS_PATH; the executable is
   `studio/chrome.sh`; drive it over the DevTools protocol or with playwright-core installed in $TMPDIR): mouse, keys and touch by real
   events; focus loss; pause; restart; best score after reload; sizes 1920x1080, 1280x720, 390x844, 844x390, 320x568.
3. EYES. Take screenshots of each of the ten tubes in busy play, and of the smallest sizes, and LOOK at them: is every lane, enemy
   kind, spit and danger readable, is anything cut off, overlapping, ugly or unfinished?

Each finding: where (file:line), how to reproduce it in one or two steps, what the contract says, what happens, smallest fix. Mark it
BLOCKS (breaks a rule, a run, an input, or readability) or IMPROVES. Only what you reproduced; hardest first; at most 15.
List what you tried and found right in a few lines, and what you could not check. Commit review-2.md. End with the counts and a verdict.
