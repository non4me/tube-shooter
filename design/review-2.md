# Hollow Loom: independent review of the first build

Reviewed `prototypes/hollow-loom/` against `design/numbers.md` and `design/game-brief.md`. No game file was changed.
The builder's evidence folder was not used. **3 BLOCKS, 2 IMPROVES.** No fault was found in the rules.

## Findings, hardest first

### 1. BLOCKS: on any high-density screen the game is drawn in the top-left quarter
- **Where:** `look.js:400`. `ctx.setTransform(R, 0, 0, R, 0, 0);` sits inside a `//` comment. It arrived in `d0a5707`.
- **Reproduce:** open on a Retina Mac or a phone (or emulate pixel ratio 2 or 3) and press Enter.
- **Contract:** section 2, the tube is centred in the W×H window in CSS px. Brief: runs in a browser, on a phone with one thumb.
- **Happens:** the canvas is 2× the window (`look.js:493`) but is drawn unscaled, so the whole picture fills a quarter of
  the screen and the rest is black. Input still uses full-window coordinates: at 390×844, tapping the drawn pause button
  (181,15) does nothing, and tapping black space at (362,30) pauses. Mouse pointing misses the drawn lanes the same way.
  Ratios 2 and 3 were reproduced; other ratios than 1 follow from the code. At ratio 1 nothing looks wrong.
- **Smallest fix:** put the `setTransform` call on its own line, after the comment. Setting that transform from outside
  the page at ratio 3 gave a correct picture. Add a ratio-2 screenshot to the checks.

### 2. BLOCKS: at 320×568 the title's controls cannot be read
- **Where:** `index.html:280-288` (`drawTitle`, tall layout).
- **Reproduce:** open the title in a 320×568 window.
- **Contract:** section 9, the title shows three control lines for mouse, keys and touch.
- **Happens:** SOUND and FLASHING are drawn over the TOUCH lines, so a player on a small phone cannot read how to play by
  touch. "arrows or WASD" runs into "Space: fire", and the three mouse phrases run together.
- **Smallest fix:** in the tall layout, give each device's three phrases two lines (or place them by measured width), and
  set `top` so that the plate ends above the two buttons.

### 3. BLOCKS: the net prompt covers the enemies it talks about
- **Where:** `index.html:328-337` (`drawPrompt`); `index.html:351` draws it after the whole tube.
- **Reproduce:** at 320×568 play level 1, move and shoot once, and wait for the third group (three Millers).
- **Contract:** section 9 puts prompts in the middle of the tube; section 10 says spits are on top of everything in the tube.
- **Happens:** the dark plate is as wide as the tube. It hides the far part of the tube and the left and right lanes from
  edge to edge, with climbing Millers half under it. It is drawn over spits too, and an unfinished prompt comes back in
  later levels, where spits exist. On 1280×720 it also covers the far ends of the middle lanes, less badly.
- **Smallest fix:** when W < H, draw the prompt above the rim (between the HUD and the tube), and draw spits after the prompt.

### 4. IMPROVES: River holes turn into long amber spikes
- **Where:** `look.js:283-292` (`drawHole`).
- **Reproduce:** level 3, open two or more neighbouring holes.
- **Contract:** section 10, a hole is a black gap with frayed ends and an amber edge.
- **Happens:** with the vanishing point so far off, the torn teeth and frayed strands stretch a long way down the lanes.
  The amber hides the black gap, looks ragged, and is close in look to the filling wedge under a landed enemy.
- **Smallest fix:** on this tube (`v.y < -0.5`), roughly halve the tear depth and the strand length.

### 5. IMPROVES: a Lacewing's lighting-up is easy to miss
- **Where:** `look.js:47-58` (figure `L`), `look.js:424` (drawn at the ordinary size).
- **Reproduce:** level 2 at 1280×720, compare a lighting-up Lacewing with a resting one at d = 0.5.
- **Contract:** section 6, it opens its wings and lights up; this is the moment to kill it.
- **Happens:** both changes are there, but at about 20-25 px they are slight, and smaller still on a phone.
- **Smallest fix:** draw the lit Lacewing about 1.3× larger.

## Tried and found right
- **Tables:** all ten tube shapes and all ten level rows in `config.js` match the contract.
- **Rules, by set-up states:** climb, gnaw and hole times at f 1.00 and 1.75; Lacewing rounds and spit cap; Silverfish
  dodge, also at an open end; Weevil's 8 hits; no-room sidestep; pin, stretch, give back, tap-sweep-tap, dry pin; catch
  score, spits removed, holes mended; cut by an enemy, and by a spit with the craft on a hole; side shots past the 4-shot
  limit; life lost with a thread out; two arrivals and a spit in one step; rim collapse; safe time; extra lives; level end
  with a thread out; Whole cloth; mirrored tubes 11-20; late-level speed, gap, spits and group counts.
- **Fuzz:** 200 random-input runs from levels 1-30 (three in four with lives topped up): 164 levels ended, 36 runs were
  game over; no exception, NaN, bad lane, thread total over 8 or stuck level. Four scripted players on levels 1-30
  with three seeds each also finished every level.
- **Input, real events at ratio 1:** mouse point, hold left, hold right, right-click menu off, pause button; key timing 7
  then 4 steps, Space, X; P, Esc, R; touch drag, tap-pin, sweep-lift, second finger ignored; pause in a level change;
  game-over lock; Space and clicks ignored there; best score after reload.
- **Pictures at ratio 1:** all ten tubes in busy play at 640×480 keep the whole rim on screen, with enemy colours, spits,
  holes, wedges, thread and brackets readable. Pause, game over, death cause and cloth wipe are clean. Busy play
  at 844×390, 390×844 and 1920×1080 also showed nothing cut off.

## Not checked
- Sound by ear, the 12-voice limit, and audio unlock on iOS.
- Real devices, Firefox and Safari. High density was emulated.
- Focus loss by really switching windows (a `blur` event was sent instead).
- Frame rate, and whether the net stays a real choice after ten minutes: that needs people.
