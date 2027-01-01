Acceptance of Hollow Loom. You have not seen this project before: judge the built game, not the story told about it.

Ground: `design/game-brief.md`, `design/numbers.md`, README.md. Build it yourself (`npm run build`, `npm run build:single`) from a fresh clone of this
repository in $TMPDIR. The browser is `studio/chrome.sh`; `tools/check.mjs` shows how to drive it with real input events.

1. Play it as a stranger, from screenshots, by mouse, by keyboard and by touch (1280x720, 390x844 at ratio 3, 844x390): is it clear within a
   minute what to do, and does everything on the screen mean something? Do all buttons, pause, mute, restart, best score after reload work?
2. Go through the brief line by line: each promise is kept, or not, with what you saw.
3. Attack it: resize and rotate in the middle of everything, leave the page and come back with a thread out, hold all keys at once, switch input
   in the middle of a net, twenty restarts in a row, two minutes of random input on levels 1, 10, 20, 40, memory after ten minutes of accelerated
   play, storage blocked (private mode), audio blocked, a device without matchMedia listeners or Wake Lock, prefers-reduced-motion.
4. The text in the game and README: correct English, no typing errors, every command in README.md works as written.
5. Licence: the template's MIT notice is kept, nothing from others ships without one.

Fix nothing. Write `design/acceptance.md`: verdict ACCEPT or REJECT, findings hardest first (BLOCKS / IMPROVES, where, how to see it, what happens, smallest fix),
at most 12, then what you tried and found right, then what you could not check. Only report what you reproduced. Commit that file.
