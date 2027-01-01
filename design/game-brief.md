# Game Brief: Hollow Loom

*(title provisional: nobody has checked that the name is free)*. Every number is in `design/numbers.md`; where the two differ, numbers.md wins.

## In your words
«сделай аркадную игру которую можно запускать в браузере по типу Tempest … Смысл задачи проверить как ты самостоятельно
справишься с задачей с нуля … получить высокое качество при низких затратах»

**Pitch:** Ride a shuttle round the rim of a glowing silk tube, shoot the moths that climb it, and choose which ones to spare so you can catch them together in one net. *(guessed)*

**Genre:** tube shooter: single-screen arcade score attack, with a shoot-em-up's craft, shots and enemies.

**Controls:** Mouse: point at a lane, hold left to fire, hold right to net. Keyboard: arrows, Space to fire, X to net. Phone, one thumb: drag to steer and fire, tap to pin the net, sweep and lift to drop it. *(buttons guessed)*

**Question:** Is "shoot it now, or let it climb and net it with others?" still a real choice after ten minutes? *(guessed)*

**Hooks:** The net. Pin a thread to the rim, sweep sideways to stretch it over more lanes, let go, and it falls down the tube and takes everything in those lanes down to half the tube's depth. Each catch is worth its points times the number caught. While the thread is out the gun is dead, and anything that reaches the thread cuts it. Only gun kills give more thread. *(guessed)*

**Intent:** none.

## Look and references
- Look: a tube of taut indigo silk in a dark room, lit from the player's side by one warm lamp; insects cut like dark paper with one glowing colour each; never a bare neon wireframe on black. *(guessed)*
- Shapes: the craft is a smooth pointed weaver's shuttle; enemies are winged, legged or plated; enemy shots are hard four-point sparks. No two share an outline. *(guessed)*
- Values: craft, thread and enemy shots are brightest, enemies next, and the tube stays dark and low in contrast. *(guessed)*
- Palette: ivory craft, teal thread, one colour for each enemy, pink-and-white enemy shots, black frayed holes with an amber edge, on indigo night. *(guessed)*
- Signature: every lane a net falls down keeps a woven pattern on its wall, so a well-played tube ends the level as patterned cloth. *(guessed)*
- References: the tube-shooter genre (a craft on the near rim, lanes in perspective); Qix (stretching a line is the risk). Every figure drawn, no emoji, no plain circles. *(guessed)*
- View: 2D canvas drawn in true perspective · Camera: fixed, looking down the tube, the whole rim always on screen.

## First minute
The title shows the craft on a slowly lit hexagon tube with the controls in three short lines; one click or key starts. *(guessed)*
A single moth climbs two lanes away and the prompt says how to move, then how to fire. *(guessed)*
The third group is three moths side by side, the first climbing at the craft, and the prompt says how to net and which way to sweep. *(guessed)*
The player pins, sweeps across three lanes and lets go: the net falls, three moths burst, "×3" pops, and the lanes keep their pattern. *(guessed)*

## Challenge
Level 1 is gentle, and only an ignored moth can hurt; level 2 brings the first slow shots. *(guessed)*
The first real trouble is level 3, one to two minutes in: shots come up the lanes while dodging silverfish pull the aim away. *(guessed)*
Level 4 adds armoured weevils that soak up the gun and make the net the quick answer. *(guessed)*
A hit costs one of three lives and the level goes on from there; the last life ends the run. *(guessed)*
A first run lasts 2 to 3 minutes, an average one 5 to 9 and a strong one 12 to 18 (simulated players, `design/balance.md`), because speed, group size and shots keep growing after level 10.

## Core loop
- Shoot climbing enemies: each gun kill is safe, scores its plain value and winds one length of thread. *(guessed)*
- Read which lanes are filling up, and hold fire on those. *(guessed)*
- Pin, sweep and drop the net before anything reaches it: points multiply, holes in the rim are mended, the thread is spent. *(guessed)*
- Clear the level, get a new tube that is faster and busier; lose the last life, press one key and go again. *(guessed)*

## Goal & fail state
- Goal: beat your best score; levels never run out. *(guessed)*
- Fail: a life is lost when a shot or an enemy reaches the rim in the craft's lane, or when a third of the rim is eaten; the run ends with the last of three lives. *(guessed)*

## Features
First build: a complete small game.
- [x] The craft moves lane by lane and at once, by mouse, keyboard or one thumb, and its gun fires down its lane (numbers 3, 4)
- [x] The net: pin, stretch, drop, the ×n catch, thread earned by gun kills, cut by whatever reaches it, mends holes (numbers 5)
- [x] 4 enemy kinds, each attacking differently: miller, lacewing, silverfish, weevil (numbers 6)
- [x] Ten levels on ten tube shapes, then an endless rule that keeps getting harder (numbers 2, 8)
- [x] Three lives, extra lives at scores, score pops, and a best score kept between visits (numbers 7)
- [x] Title, play, level change by a sideways cloth wipe, pause and game over, with restart on one key (numbers 9)
- [x] Synthesised sound for every event, mute, and a reduced-flash setting (numbers 9, 10)

## Features, later stage
- [x] Earwig: waits deep in the tube and sprints to cut a thread left out too long (numbers 6)
- [x] Cocoon: hangs in the tube and, unless dealt with in time, falls to the rim and eats three lanes (numbers 6)
- [x] Triple Reed: a net of 5 or more makes the gun fire three lanes wide for a while (numbers 5)
- [x] Music: a quiet loom beat that gains layers with the level (numbers 10)
- [x] Swaying tubes from level 11 (numbers 8)
- [x] Balance pass with simulated players, and 60 frames a second at the busiest level

## Keep

## Avoid
- Any name, figure, level shape, sound or signature move of Tempest or its sequels: nothing that flips along the rim, splits open, lays spikes or electrifies lanes; no screen-clearing bomb, no jump off the rim, no flight down the tube between levels
- Downloads at run time, third-party assets, a server, anything that stops it opening from a file with a double click
- A danger told only by colour, or only by a flash

## Out of scope
- An online high-score table: needs a server
- Initials on a high-score table: change it after play
- Two players taking turns or together: change it after play
- A demo that plays itself on the title screen: change it after play
- A daily seeded challenge: change it after play
- Craft with different shots, a boss, a story, a shop, saves in the middle of a run *(guessed)*

## Build order
1. One playable run: tube, craft, gun and net on level 1 with millers; then the other three kinds, levels 1-10 and beyond, lives, score, screens, sound. This is the first build.
2. Later-stage enemies and the Triple Reed.
3. Music and swaying tubes.
4. Balance and polish.

---
**Kill condition:** after two tuning rounds players still win best by only shooting, or by only netting. *(guessed)*

**Who it's for / what they feel:** someone with five spare minutes who likes a fast score chase; greed, then relief. *(guessed)*

**Games you love / don't:** Tempest (the genre only: original content).
