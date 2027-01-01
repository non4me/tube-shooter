Stage 6: the content that makes Hollow Loom a whole game. The project is at the repository root (README.md); the contract is
`design/numbers.md`, the page `design/game-brief.md`. Build every line under "Features, later stage" except the balance pass:
1. Earwig and Cocoon, as the contract says, with their own silhouettes, movement, sounds; the level changes that bring them in.
2. Triple Reed, and a clear sign on the craft of how long it lasts.
3. Music: the loom beat of section 10, scheduled ahead on the audio clock, layered by level, ducked while a thread is out, silent when
   paused or hidden. MUSIC and SOUND are two separate switches, both remembered (key N for music). It has to stay pleasant for
   fifteen minutes: vary it by phrases, no harsh high end, leave room for the warnings. Render a minute of levels 1, 5 and 10 to samples in
   an offline audio context and measure: no clipping, loudness steady, the warnings (lighting-up, cut, landed) at least 6 dB over the music
   in their band. You cannot hear it; say so in the report.
4. Swaying tubes from level 11.
Then what a finished game has and this one lacks:
5. The first minute as the brief tells it. Play level 1 as somebody who knows nothing, on a computer and on a phone, from screenshots
   second by second: does each prompt come when it is needed and leave when it is learned? Fix what does not work.
6. Game over tells the player something worth a next try: the level, the biggest net, how the run died, how far from the best.
7. A page icon (the shuttle, SVG plus a PNG for phones, drawn by you, made by a script in tools/), a title and description for a shared
   link, a web manifest, so that "add to home screen" on a phone opens it full screen. All from our own server, and it must work
   under the policy in `deploy/default.conf` (change that file if it blocks an own file, never to allow another host).
8. The screen stays awake during play on a phone (Wake Lock where it exists, released on pause).

Rules for the work: extend the tables and the existing seams; new rules get unit tests that can fail; `npm run check` covers each new screen
element in both modes; levels 1-5 must play exactly as before (a same-seed comparison against the present commit). Look at screenshots of
every new thing at 1280x720 and 390x844 before calling it done. Measure a frame of level 15 with everything on (4x CPU throttling):
under 16 ms on average, or find what is slow. Tick the features in game-brief.md. Commit per item. Report what you could not check.
