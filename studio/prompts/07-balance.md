Stage 7: balance and polish of Hollow Loom. README.md, `design/numbers.md` (the contract), `design/game-brief.md` (what it must feel like).

GOAL: a run of an average player lasts 4-8 minutes, a beginner's first run 1.5-3, a strong player's 12-25; the net is a real choice,
neither ignored nor the answer to everything; nobody gets far by not thinking.

A. Measure. Write `tools/balance.mjs`: players driving the rules module, with human limits (reaction 180-350 ms, aim errors, a limited
   number of decisions a second, attention on few enemies), at three skills, each in three styles (gun only, net whenever possible,
   mixed by judgement), plus mindless ones (hold fire and spin; stand still; saw left-right; pin and release without looking). At least 200 seeds each.
   Print: length of a run, level reached, score, share of score from nets, causes of death, lives lost per level, how often each enemy
   kills, how often the spool is empty or full. Commit the table of BEFORE to design/balance.md.
B. Judge and tune, in data only where possible. Known signal from stage 3: a crude net player scored 300,000+ against 99,000-129,000
   for the gun alone. Wanted: at equal skill mixed beats gun only by 1.5-2.5 times and net-always by at least 1.2 times; each enemy
   is responsible for a noticeable share of deaths once it has appeared; no level is a wall (survival falls smoothly) and none is a
   rest; extra lives do not make a strong player immortal. Mindless players do not pass level 4. Say where a target is wrong instead of bending the
   game to it. Change the contract with the reason, and the tests that pin numbers.
C. Polish, by looking: film strips (8-12 frames) of each moment that matters (a kill, a catch of 1, 4 and 8, an enemy landing, losing a life, level
   end, game over, Triple Reed) at 1280x720 and 390x844. Does the eye find the craft at once? Is each event readable within a quarter of a second? Fix
   the weakest three. Respect FLASHING: LOW.
D. Speed on phones: the phone frame was 15.7 ms on average with 5% at 33 ms or more under 4x throttling. Find the biggest cost and
   cut it; offer no settings, lower the drawing density by itself when frames are late for two seconds (and never flap back and forth).
   Also cap the canvas on very large dense screens.
E. Run everything: unit, check, check:frame, same-seed determinism. Commit per item. Report the table BEFORE and AFTER, what you changed and
   what only people can judge.
