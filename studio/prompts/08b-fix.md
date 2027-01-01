Fix all eight findings of `design/acceptance.md` in Hollow Loom. Reproduce each first, fix its cause, see it gone.
- Finding 1 is a defect of the whole first minute, not of one number: a newcomer who does exactly what the prompts and arrows say, and nothing else,
  must never lose a life on level 1, by mouse, by keys and by thumb, on any seed. Make that a check in `tools/check.mjs` or a unit test: an obedient
  player who knows only the prompts, at a slow reaction (600 ms), over 50 seeds on the rules and a few in the browser. It must fail on the present code.
- Finding 2: the same obedient player after one stray net press.
- Finding 7: you cannot write in `studio/`; make the README right instead (which rows need a browser, `npx playwright install chromium-headless-shell`,
  the two variables), and tell me the line to change in `studio/chrome.sh`. Another hand writes the top of README.md: touch only its run section.
- Look for siblings of 4, 5 and 6: read every text the game can show as a stranger with plain English, and mend what is wrong or obscure.
- `deploy/` is read-only for you. Leave `docs/retrospective.md` alone.
Keep the contract (`design/numbers.md`) and tests in step. Run unit, check, balance only if a rule changed. Commit per finding or group. Put `package.json` at
version 1.0.0. Report briefly.
