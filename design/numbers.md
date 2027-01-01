# Hollow Loom: numbers and rules

For the builder. "FB" = first build, "LS" = later stage; unmarked = first build. Every tuning number here goes to `config.js`.

## 1. Conventions
- Fixed step 1/60 s; rules run only on the step. Drawing interpolates. All chance comes from one seeded generator (seed from the clock, or `?seed=N`).
- **Lane** `i` = 0..N-1. Rising index = clockwise on screen (at the bottom of the rim: to the left). Closed tube: wraps. Open tube: stops at 0 and N-1.
- **Depth** `d`: 0 at the near rim, 1 at the far end. Speeds are in depth per second (d/s). `f` = the level's speed factor (section 8).
- Everything lives in exactly one lane. There are no pixel collisions: only lanes and depths count.
- **Sidestep:** an enemy changing lane belongs to the new lane from the first step; it is only drawn sliding. Depth and timers stand still while it sidesteps. It can be hit meanwhile.
- Order inside a step: 1 input, craft, thread (pin, stretch, drop) · 2 gun · 3 player shots · 4 enemies · 5 spits · 6 spawns · 7 rim collapse, level end. A step that loses a life stops there (section 7). A drop in the last moment always wins.
- **Landed** = an enemy sitting on the rim, gnawing. **Hole** = a lane whose rim has been eaten. **Intact** = not a hole.

## 2. Tube
Projection, screen y down, W×H the window in CSS px:
- Mouse layout: `U = min(0.385 W, 0.385 H)` px per shape unit. Centre `C = (W/2, 0.54 H)`; if W < H, `C = (W/2, 0.44 H)`.
- Touch layout (section 3): `U` is the largest at which the tube's own box (rim and far end), with 0.17 U round it for the craft, fits the free area, and is worked out again for each tube. Free area inside the notch insets: portrait, 2 px from the sides, 8 text sizes on top (HUD, prompt) and 0.22 H at the bottom (the thumb), spare height 40% above, 60% below; landscape, the whole height and 0.15 W off each side.
- `s(d) = 1 / (1 + 4 d)` (rim 1, middle 0.33, far end 0.2). Screen point of rim point `p` at depth `d` = `C + U * (V + (p - V) * s(d))`. `V` is the vanishing point.
- Lane `i` lies between points `i` and `i+1` (closed: the last joins the first). Closed shapes list N points, open ones N+1. Lane middle = the mean of its two points.
- The list is the shape: do not smooth or resample. Start = the craft's first lane.

| # | Name | N | V | Start | Points x,y |
|---|---|---|---|---|---|
| 1 | Hive, closed | 12 | 0,-0.05 | 2 | 1,0 0.75,0.43 0.5,0.87 0,0.87 -0.5,0.87 -0.75,0.43 -1,0 -0.75,-0.43 -0.5,-0.87 0,-0.87 0.5,-0.87 0.75,-0.43 |
| 2 | Drop, closed | 14 | 0,0.2 | 0 | 0,1 -0.34,0.9 -0.57,0.63 -0.62,0.28 -0.54,-0.07 -0.39,-0.4 -0.2,-0.7 0,-1 0.2,-0.7 0.39,-0.4 0.54,-0.07 0.62,0.28 0.57,0.63 0.34,0.9 |
| 3 | River, open | 12 | 0,-1 | 2 | 1.15,0.45 0.97,0.55 0.78,0.62 0.58,0.65 0.37,0.62 0.18,0.55 0,0.45 -0.18,0.35 -0.37,0.28 -0.57,0.25 -0.76,0.22 -0.95,0.17 -1.13,0.10 |
| 4 | Almond, closed | 16 | 0,0 | 3 | 1.12,0 0.89,0.26 0.64,0.49 0.34,0.66 0,0.72 -0.34,0.66 -0.64,0.49 -0.89,0.26 -1.12,0 -0.89,-0.26 -0.64,-0.49 -0.34,-0.66 0,-0.72 0.34,-0.66 0.64,-0.49 0.89,-0.26 |
| 5 | Bean, closed | 16 | 0,0.12 | 4 | 1.02,0.1 0.97,0.44 0.76,0.7 0.44,0.84 0.1,0.88 -0.24,0.87 -0.58,0.8 -0.86,0.61 -1.02,0.3 -0.98,-0.03 -0.77,-0.3 -0.44,-0.41 -0.1,-0.37 0.24,-0.4 0.58,-0.38 0.87,-0.21 |
| 6 | Sickle, open | 14 | 0,0 | 5 | 0.99,-0.12 0.97,0.2 0.84,0.49 0.62,0.73 0.35,0.89 0.03,0.95 -0.28,0.91 -0.56,0.76 -0.77,0.51 -0.88,0.21 -0.89,-0.1 -0.8,-0.41 -0.62,-0.67 -0.36,-0.86 -0.05,-0.95 |
| 7 | Shield, closed | 16 | 0,-0.1 | 0 | 0,1 -0.31,0.79 -0.57,0.53 -0.76,0.2 -0.84,-0.16 -0.88,-0.53 -0.74,-0.78 -0.37,-0.84 0,-0.9 0.37,-0.84 0.74,-0.78 0.88,-0.53 0.84,-0.16 0.76,0.2 0.57,0.53 0.31,0.79 |
| 8 | Bell, closed | 18 | 0,0.25 | 0 | 0,0.8 -0.34,0.8 -0.69,0.8 -0.98,0.78 -0.79,0.5 -0.67,0.18 -0.6,-0.16 -0.48,-0.48 -0.29,-0.74 0,-0.92 0.29,-0.74 0.48,-0.48 0.6,-0.16 0.67,0.18 0.79,0.5 0.98,0.78 0.69,0.8 0.34,0.8 |
| 9 | Hook, open | 14 | 0.05,-0.1 | 5 | 0.95,-0.05 0.91,0.24 0.84,0.51 0.64,0.72 0.38,0.84 0.1,0.9 -0.19,0.89 -0.46,0.81 -0.71,0.67 -0.88,0.44 -0.89,0.15 -0.87,-0.14 -0.84,-0.42 -0.82,-0.71 -0.8,-1 |
| 10 | Ammonite, closed | 18 | 0,0 | 16 | 0,0.62 -0.29,0.59 -0.54,0.43 -0.7,0.18 -0.75,-0.11 -0.67,-0.4 -0.5,-0.64 -0.26,-0.8 0.03,-0.87 0.33,-0.83 0.59,-0.7 0.8,-0.49 0.94,-0.23 0.99,0.06 0.95,0.35 0.83,0.62 0.56,0.74 0.27,0.74 |

Drawn size at depth `d`: `w = min(0.8 × lane width, 0.30 U) × s(d)`, where lane width is the rim distance between the lane's two points; never under 14 px (touch layout: 19 px, so a far enemy is still known by its shape on a phone). Enemies are `w` wide and at most `0.9 w` tall, turned so that their "up" points from V to the lane middle. The craft is `1.1 w` long and 0.11 U deep.

## 3. Craft and input
The craft lies along the rim, just outside it: a weaver's shuttle, pointed at both ends, with a short nozzle in its middle aimed at V. It is always in one lane; its picture catches up within 0.05 s.
- It moves one lane at a time, never jumping over a lane, except that **it skips holes** when no thread is out (it cannot stand on one).
- It cannot enter a lane with a landed enemy: it stops beside it. At the end of an open rim it stops.
- All inputs are live all the time; the last one used steers. In mouse mode the prompts' wording follows the last device used.

### Modes: the layout that suits the device
- **Start:** any fine pointer (`any-pointer: fine`) → MOUSE mode, even with a touch screen: a mouse, when there is one, comes first. Otherwise TOUCH mode. A fine pointer plugged in later → mouse mode.
- **Corrected by use:** in touch mode the first real mouse movement, click or key → mouse mode. In mouse mode a touch steers, fires and nets, and the layout stays (the owner: a mouse, when there is one, has priority). Only when the device's MAIN pointer is a finger (`pointer: fine` does not match) and no real mouse has moved or clicked yet does the first touch → touch mode: some phones report a mouse they have not got.
- A *real* mouse: an event with movement or a button, not within 1 s after a touch (browsers imitate a mouse then). Modifier and volume keys are no keys.
- **Mouse mode:** the title tells of mouse and keys only; buttons at least 44 px.
- **Touch mode:** the title tells of the thumb only, in large type: DRAG to move, HOLD to fire, TAP to pin the net, SWEEP, LIFT to drop it. Buttons 54 px. Everything stays inside `env(safe-area-inset-*)`. Pause is at the bottom right in portrait, the top right in landscape: where a thumb gets to. In landscape LEVEL stands under BEST, so that the tube has the whole height. No scroll, zoom, selection, callout or pull-to-refresh.
- Turning the phone or changing the window's size lays everything out again and pauses nothing.


| | Mouse | Keyboard | Touch (one thumb; a second finger is ignored) |
|---|---|---|---|
| Steer | The craft runs to the lane whose middle is nearest the pointer | Arrows or WASD | Drag anywhere: the craft follows the thumb's movement |
| Speed | 1 lane per 2 steps | First lane on the press, next after 7 steps, then 1 per 4 steps | 1 lane per 2 steps |
| Fire | Hold left | Hold Space, Z or J | While the thumb is down, moving or still, from 0.2 s or 12 px of movement on |
| Net | Hold right | X or K | Tap (under 0.2 s and 12 px) pins; the next lift drops the net |
| Other | Buttons on screen | P or Esc pause, M sound, N music, F flashing, R restart, Enter start | Buttons on screen |

- **Mouse target:** it changes only when another lane middle is 10% nearer than the present one. On a closed tube, a pointer inside the rim and more than 0.5 U from every lane middle leaves the target alone. With a thread out and the target on a threaded lane, the craft goes back along the thread to it, however long that way is. Otherwise it takes the way with fewer lanes (tie: the way it last moved, or rising index if it has not moved yet); if that way is blocked it waits there and does not turn round. Pointing at a hole means the nearest intact lane (with a thread out, the hole itself). An arrow key cancels the target until the pointer moves 8 px. The right-click menu is off. A click on a button never fires or pins.
- **Keys are as seen on screen:** on the press, take the rim's direction at the craft (unit vector, rising index). If its dot product with the key's direction is at least 0.25 in size, its sign gives the way round; otherwise, if the craft's last move was made by this same key, keep that way; if not, nothing happens. The way is kept while the key is held, and for a press of the same key within 0.35 s of letting go, so tapping round a corner never turns back. Two keys: the last pressed wins; when it is let go the other is read as a new press.
- **Touch:** each movement of the thumb, projected on the rim's direction at the craft, adds to a sum; each `0.055 × min(W, H)` px, but at least 16 and at most 26 px, is one lane. The sum is kept within ±4 lanes. Where the craft is stopped (the end of an open rim, a landed enemy, a taut thread) the sum is emptied.
  - On lift, whole lanes still in the sum are moved at once, one by one, then the net drops, then the rest is cleared. When the browser cancels the touch it is only cleared, and the net is not dropped.
  - In play a button answers on the lift, if the thumb has not moved 12 px; a drag that begins on a button steers.
- **Why touch is so** (thought through as a player, stage 4):
  - *Does the thumb hide the play?* No, kept: the drag is relative, so the thumb rests anywhere. What was missing was the room for it: see the touch layout in section 2.
  - *Is a tap confusable with a short drag?* No, kept: a tap moves under 12 px and one lane takes at least 16, so what moves the craft never pins. The floor of 16 px makes this true on the smallest phone (0.055 gave 11 px in a 200 px wide window).
  - *Can one fire without moving?* Yes, kept: a still thumb fires after 0.2 s.
  - *Changed, lift:* a quick sweep ended before the craft had run its lanes, and the lift threw the rest away, so the net fell short of what the thumb had drawn.
  - *Changed, stop:* up to 4 lanes were saved up against a stop, so turning back did nothing for the first 80 px on a phone.
  - *Changed, the tap's clock:* its 0.2 s run by the time of the touch events, not by the game's steps; a slow frame turned a quick tap into a hold, and no net was pinned.
  - *Changed, 26 px at most:* a tablet's lane took 45 px, half a round 400 px; a thumb does not grow with the screen.
  - *Changed, pause on the lift:* its place is now within the thumb's reach, so a thumb set down there by chance must not stop the game.
- Losing window focus pauses; every held input counts as let go, without dropping the net. Held fire goes on working after a lost life or a level change; the net needs a new press.
- M, N and F work on every screen; R works on Pause and Game over only.

## 4. Gun
- Held fire: a shot every 0.10 s, at most 3 in flight. Shots fly at 2.5 d/s and vanish at d = 1. So a target nearer than 0.75 is hit 10 times a second and an empty lane slows the gun (7.5): firing blindly is worth less than aiming.
- A shot hits the first enemy in its lane within 0.02 of the depths it crossed this step, for 1 damage, and is gone. **Shots do not touch spits**: step aside, or net them.
- **Side shot:** while the next intact lane on either side (looking across holes) has a landed enemy, each shot the gun would fire, one every 0.10 s while held, becomes a side shot instead of going down the lane: 1 damage at once to that enemy, on both sides together if both have one. It ignores the 3-in-flight limit.
- The gun is dead while a thread is out. Shots already in flight go on.

## 5. The net (the hook)
Thread is a whole number. The spool plus the lanes threaded never exceeds 8: a kill beyond that gives nothing. A run starts with 4. At each level start and after each lost life it is raised to 4 if lower. **+1 for each gun kill** (side shots too, and shots that were in flight), nothing for net catches.

1. **Pin** (press). Needs 1 thread; takes 1. The craft's lane is the first lane of the thread. With 0 thread: a dry click, nothing else.
2. **Stretch.** Each step to a new lane takes 1 and adds that lane. Stepping back along the thread gives 1 back. At 0 thread it is taut: the craft cannot go further that way, only back. Going back past the pin stretches the other way. While a thread is out, **holes count as ordinary lanes**: the craft may stand on them.
3. **Drop.** Letting go of the button or key drops the net if 2 or more lanes are threaded. Letting go with 1 lane leaves the thread pinned, and the next press drops it, on the press, whatever its width by then: so a tap-sweep-tap works as well as a hold. On touch, any lift after the pinning tap drops it.
4. **The catch** is settled at once: every enemy whose lane is threaded and that is **no deeper than 0.55** (`netDepth`) is caught; `n` = how many. Each is worth its points × min(n, 8). They stop, leave play (nothing can hit them and they hit nothing), and burst as the net passes: it falls from d = 0 to 0.55 in 0.35 s. So a net is bought with waiting: what is deeper must be let climb first. A fine line across the cloth shows that depth, bright under a thread. All spits in those lanes vanish at once, for no points. All holes in those lanes are mended at once.
5. The thread used is spent, caught anything or not. Gun and a new pin work again at once.
6. **Cut:** when an enemy or a spit reaches d = 0 on a threaded lane other than the craft's, the whole thread is lost with all its lengths. The enemy lands there; the spit is gone. On the craft's own lane it is a lost life (section 7).

Edge cases:
- Cut, or a life lost, while the craft stands on a hole: it hops to the nearest intact lane with no landed enemy, searching the pin's way first on a tie.
- An enemy or spit that enters a threaded lane after the drop is not caught. Members of a group not yet spawned (section 8) are not caught; those already in the tube and within the net's depth are.
- The level ends with a thread out: it returns to the spool in full.
- 8 is below every tube's N, so a thread can never close the ring or overlap itself.
- A landed enemy blocks the craft, so it blocks the thread. Drop, then side-shoot it.

While a thread is out: threaded rim lanes glow as a thick teal cord with a knot at the pin; each enemy that would be caught wears teal corner brackets; "×n" beside the craft counts them live (hidden at 0). The spool shows as 8 pips behind the craft and again at the bottom left.

**Triple Reed (LS; on screen `TRIPLE SHOT`):** a catch of 5 or more makes each lane shot go down the craft's lane and both neighbours for 8 s (the trio counts as one in flight; missing neighbours are left out). Another such catch sets it back to 8 s; it runs on while a thread is out, stands still while play does, and is kept over a lost life and a new level. From level 6 on (`reedFrom`): levels 1 to 5 stay as they were. On the craft: a lit reed each side of the nozzle, and behind it a bar that burns down from both ends, dashed amber for the last 2 s.

## 6. Enemies
Times marked * are divided by `f`; climb speeds are multiplied by `f`. Sidesteps are not scaled.

| Letter, kind | Climb d/s | Hits | Gnaw* | Points (net; the gun pays double) | Outline and colour |
|---|---|---|---|---|---|
| M Miller (moth) | 0.17 | 1 | 1.5 s | 50 | Two broad round-cornered wings, fat short body; lilac #B79CFF |
| L Lacewing | 0.20 | 1 | 1.5 s | 100 | Long thin body, four narrow wings in an X; green #8FE36B |
| S Silverfish | 0.17 | 1 | 1.0 s | 150 | Tapered segmented body, three tail bristles, no wings; pale blue #A9D4FF |
| W Weevil | 0.10 | 5 | 2.0 s | 200 | Wide domed shell with a long snout, six legs; orange #FF9A3D |
| E Earwig (LS) | 0.10 | 1 | 1.5 s | 150 | Slim body, large open pincers toward the rim; red #FF5A4D |
| C Cocoon (LS) | 0.25 | 3 | none: never lands | 250 | Upright spindle hung on two threads; cream #E9DCC0 |

**All kinds:** start at d = 1 and climb. At d = 0: in the craft's lane, a life is lost and the enemy is gone; elsewhere it lands (a Cocoon does neither: see its own rule). **Landed:** gnaws for its time (a wedge on the rim fills up), then the lane is a hole and the enemy is gone, no points. Landed enemies can be killed by side shots only (a net cannot reach one, as its lane cannot be threaded).
**No room:** at d ≤ 0.25, if its lane is a hole or holds a landed enemy, it stops climbing and sidesteps one lane each 0.25 s toward the nearest intact lane with no landed enemy (tie: away from the craft; the craft's lane counts as free). No such lane: it waits.

- **Miller:** only climbs. Counter: shoot it, or spare it for the net.
- **Lacewing:** climbs to d = 0.5 and hovers. Three times: opens its wings and lights up 0.6 s* → spits up its lane and sidesteps one lane toward the craft (0.3 s; stays if in the craft's lane) → rests 1.0 s*. Then climbs on. If the level's number of spits is already in flight, it skips the spit and does the rest. Counter: kill it in the lighting-up, or leave the lane.
- **Spit:** flies to the rim at `0.55 × (1 + f) / 2` d/s. At d = 0: craft's lane = a life; threaded lane = cut; otherwise it is gone.
- **Silverfish:** when a player shot in its lane is within 0.18 d of it on the rim side and its dodge is ready, it sidesteps one lane (0.18 s) away from the craft (same lane: a random side; no lane there, or at d ≤ 0.25 a hole or landed enemy: the other side; neither: no dodge). Ready again after 1.0 s. Counter: shoot, follow, shoot; or net.
- **Weevil:** each lane shot pushes it back 0.04 d (never past 0.95). Landed, it is not pushed. Counter: one net, or the gun for over half a second.
- **Earwig (LS):** climbs to 0.7 and waits. When a thread has been out 0.1 s and a threaded lane is within 3 lanes: opens its pincers 0.3 s, sidesteps to the nearest threaded lane (0.12 s a lane), then climbs at 0.7 d/s (not scaled) to the rim even if the thread has gone. Never called in 6 s: climbs at 0.4 × f. It waits below the net's depth. Counter: shoot it as it waits, or bait it and drop as it sprints.
- **Cocoon (LS):** climbs to 0.5 and hangs, pulsing faster; left hanging for 7 s* it falls at 1 d/s (not scaled). It never lands or sidesteps. Counter: 3 shots, or keep it as the heart of a big net.
  - **Warning:** the spindle darkens from the top as the 7 s run; for the last 2 s* and the fall, its lane and both neighbours (a missing neighbour: none) carry a dashed mark at the rim.
  - **Shot:** only in its own lane, climbing, hanging or falling; the third hit destroys it: 250, +1 thread, no lane is eaten.
  - **Net:** caught only if its own lane is threaded and it is within the net's depth (it hangs inside it); it counts 1 in n, and no lane is eaten.
  - **At d = 0:** it eats those three lanes at once and is gone, no points. A landed enemy in one of them goes with the lane, no points. A threaded lane among them cuts the thread (section 5).
  - **Craft's lane:** never eaten. A craft in any of the three loses a life (`REACHED AT THE RIM`) and the other lanes are still eaten, in the same step. A craft still safe (section 7) loses nothing; the other lanes are eaten.
  - **Holes:** it falls past one; a lane already eaten stays a hole.

## 7. Lives, rim and score
- Three lives counting the one in play; at most 6. Extra life at 50,000, then every 100,000 (100,000, 200,000...).
- **Rim collapse:** when holes reach three tenths of the lanes (0.3 N, rounded up: 4 of 12, 5 of 14 and 16, 6 of 18) at the step-7 check, a life is lost.
- **A life lost:** a step that loses a life runs no further rules, so one step never takes two. A thread that is out is lost with all its lengths. If holes are at that number or more, all are mended at no extra cost: the rim has collapsed. Everything stops for 0.9 s while the craft breaks up and the cause is shown beside it: `HIT BY A SHOT`, `CAUGHT AT THE RIM` (in the rules `REACHED AT THE RIM`) or `THE RIM GAVE WAY`. All spits vanish; enemies stay. Then the craft is back in its lane and safe for 2.0 s (slow pulse and a dotted ring): spits pass it, an enemy reaching its lane bursts for no points and no thread, a thread is not cut in the craft's lane, and a rim collapse still counts. After the 0.9 s: game over at 0 lives, else the level end is checked.
- Score: points above; gun kills × 2 (`gunScore`); net catches × min(n, 8) each. So a net of one pays half a shot, a net of two the same as shots, and from three on it pays more. Example: three Millers in one net = 3 × 50 × 3 = 450; shot one by one = 300 and 3 thread.
- **Rim unbroken** (the design's "whole cloth"): a level ending with no hole, and in which the rim never collapsed, pays 500 + 100 × level.
- Pops: the value rises where it was earned for 0.7 s; a net of two or more shows one "×n" and its sum in the middle of its lanes.

## 8. Levels
A **group** is a token of letters: they start in neighbouring lanes, in order, rising index, one each 0.2 s. Its first lane is random, among those where the group fits (closed tubes wrap) and at least 3 lanes from the last group's first lane. The first group comes 1.0 s into the level. The next comes `gap` seconds after the last one began, or 0.5 s after the tube is empty (no enemy alive or arriving), whichever is first. While 16 or more enemies are alive or arriving, the next group waits.
The level ends when all groups have come and no enemy is left. New level: new tube, no holes, no spits, craft at Start (then at once steered by the pointer).

| L | f | gap s | Spits in flight | Enemies | Groups in order |
|---|---|---|---|---|---|
| 1 | 1.00 | 2.2 | 0 | 18: 18M | M M MMM M MM M MMM MM M MMM |
| 2 | 1.20 | 2.05 | 2 | 25: 21M+4L | M MM L MMM M L MM MMM L MM M MMM LM MM |
| 3 | 1.36 | 1.95 | 2 | 29: 20M+4L+5S | MM S MM L S MMM LM S MM L MMM SM MM LM S MMM |
| 4 | 1.50 | 1.8 | 3 | 40: 24M+4L+3S+9W | MM W MMMM S L WW WMM MMMM S LM WW MM WMM LL WSW MMM MMMM |
| 5 | 1.66 | 1.6 | 3 | 40: 26M+5L+6S+3W | MMM SS ML W MMM LL MSM MM W MMMM S LM MM WM MMM L SMS MMM |
| 6 | 1.80 | 1.3 | 4 | 47: 29M+7L+8S+3W | MMM LM SS MWM MMM L SMS MM WL MMM SS MLM MMMM W LM SMS MMM LL MMM |
| 7 | 1.90 | 1.2 | 4 | 52: 30M+8L+10S+4W | SMS MMM WL MM LML SS MMMM W MSM LL MMM WM SS MMM LML W MMMM S MLM MMM SS |
| 8 | 1.95 | 1.25 | 5 | 60: 34M+9L+10S+7W | MMMM WW SMS LL MMM MSM WLW MMM SS MMMM LML MM WS MMM LL SMS WM MMMM SS MLM MMM WL |
| 9 | 1.98 | 1.3 | 5 | 69: 40M+10L+12S+7W | MLM SSS MMM WM MMMM LL SMS WW MMM MLM SS MMMM WLM MMM SMS LL MMMM WSW MMM LML SS MMMM WM MLM |
| 10 | 2.00 | 1.4 | 6 | 80: 44M+11L+14S+11W | MMMM LWL SSS MMM WMW MLM MMMM SS LL WW MMMM SMS MLM MMM WSW MMMM LML SSS MMMM WLW MSM LL MMMM WW SMS MMMM |

The shape of level L is row L of section 2. Level 1 only: group 1 starts 2 lanes clockwise of the craft; group 3 (MMM) starts on the craft's lane at that moment and takes the next two clockwise (so one sweep nets all three).

**Level L > 10:** `k = L - 10`. Shape = row `((L-1) mod 10) + 1`; mirrored left-right (x → -x, V too, point order reversed so that the index still rises clockwise, Start = N-1-Start on an open tube, (N-2-Start) mod N on a closed one) when `floor((L-1)/10)` is odd. f = min(2.8, 2 + 0.04 k). gap = max(0.75, 1.4 - 0.08 k). Spits = min(8, 6 + floor(k/4)). Groups = those of level `8 + ((k-1) mod 3)`, then min(k, 10) more, taken in order and repeating from `MMM SMS WL MLM SWS`.
**LS changes** (made last, so they hold for the levels after 10 too; enemies then: 47, 49, 56, 66, 76 on levels 6 to 10): from level 6 on, the first letter of groups 3, 9, 13 and 17 becomes E; from level 7 on, groups 6 and 14 become a single C. From level 11 on, V circles its place at 0.08 units once every 9 s (not with reduced flashing), widening from nothing over the level's first 2 s. Only the picture sways: the rim, the lanes and the rules do not.

**Since stage 7** the speeds, gaps and lists come from simulated players (`tools/balance.mjs`, `design/balance.md`, with every reason). Before that: a rough throwaway model of these rules (no LS parts, 60 runs for each player, reflexes guessed, not people) gave a run of 2.1 / 3.0 / 4.0 minutes (worst tenth / middle / best tenth) for a slow first-timer, 9.4 / 12.3 / 14.1 for a practised player using the net, and 5.8 in the middle for the same player with the gun only.

## 9. Screens
Flow: Title → Play → (level change → Play)... → Game over → Play. Pause from Play and from the level change.

| Screen | Shows | Leaves by |
|---|---|---|
| Title | HOLLOW LOOM, tube 1 with the craft and two drifting millers behind it, BEST, the control lines of the present mode (section 3), SOUND, MUSIC and FLASHING buttons, `PRESS ENTER OR CLICK` (touch: `TAP TO START`) | Enter, Space, click or tap not on a button |
| Play | Top left SCORE and BEST, top middle LEVEL n, top right lives as small shuttles and a pause button (touch mode: section 3), bottom left the spool | P, Esc, the button, lost focus → Pause; last life → Game over |
| Level change, 2.0 s | 0.4 s hold; then a strip of cloth wipes sideways across the screen, hiding the old tube and uncovering the next one already in place; `LEVEL n`, and `RIM UNBROKEN +value` if earned. Steering and gun off | by itself |
| Pause | PAUSED, RESUME, RESTART, SOUND, MUSIC, FLASHING; the game dimmed behind; mouse mode: the keys P, R, M, N, F | P, Esc or RESUME → back, play goes on after 0.5 s; R or RESTART → new run |
| Game over | GAME OVER, SCORE, `n BELOW YOUR BEST` (or `EQUAL TO YOUR BEST`, `NO POINTS YET`, `NEW BEST, +n`), LEVEL, BIGGEST NET ×n, how the run ended and one line on what helps against it (no net yet: `NOTHING NETTED`, how to drop one, and that three in one net score nine times as much as one), `PRESS R TO PLAY AGAIN` (mouse mode) and a button | R, Enter or the button → new run on level 1, no title. All input is ignored for the first 0.6 s; Space and clicks elsewhere do nothing, as the player may still be firing |

- Prompts, one at a time, never over the tube: to its left, one word a line, where the plate fits between the window's side and the tube; otherwise above the rim, under the HUD. The words are for the device last used (mouse: left / right button drawn; keys: SPACE / X; touch: a thumb, `DRAG` for `MOVE` and `TAP, SWEEP, LIFT` for the net).
- **The promise:** who does what the prompts and arrows say, 0.6 s late, and nothing else, loses no life on level 1, by mouse, keys or thumb, on any seed; nor after one net press by mistake (`tests/unit/first-minute.test.ts`, `npm run check`). In order of precedence, the first that holds (`src/guide.ts`):
  1. *A thread is out* (the gun is dead, so nothing else is asked for). In the net lesson, held by the button or pinned by a thumb, and with something to sweep: `HOLD, SWEEP, LET GO`, its due word teal. Otherwise `PRESS AGAIN TO DROP` (touch: `TAP AGAIN TO DROP`), or `LET GO TO DROP` / `LIFT TO DROP` with 2 or more lanes in hand; also in the lesson when an enemy in the craft's lane is at d ≤ 0.2. Once a net has caught something this shows only for a thread pinned and let go: after 1 s, or at once on level 1 with an enemy at d ≤ 0.65.
  2. `MOVE` until the craft has moved 2 lanes (the first moth is 2 lanes away), but never while the nearest enemy is in the craft's own lane: then 3.
  3. `HOLD TO FIRE` until the first gun kill.
  4. *The net lesson*, from the first group of 3 or more, with 3 or more thread and the nearest enemy deeper than 0.35, until a net of 2 or more lanes catches something: `HOLD, SWEEP, LET GO` when a sweep from here would catch at least 2; `LET THEM CLIMB` while such a group is still too deep.
  5. `HOLD TO FIRE` again on level 1, always, while an enemy is at d ≤ 0.65: the first level leaves nobody alone.
- **Arrows:** ivory along the rim from the craft to the lane of the enemy nearest the rim (none when it stands there); enemies at d ≤ 0.25 in other lanes are left out, as who sets out then only meets them there. In the net lesson teal, over the up to 3 lanes whose sweep would catch most within the net's depth and 0.05 more, clockwise on a tie. A prompt not finished comes back in the next level; one finished stays away until the page is reloaded, but for 1 and 5.
- Saved between visits under `hollow-loom.v1`: best score, sound on/off, music on/off, and flashing only once the player has used its switch (until then the system's wish counts at every visit). If saving is refused the game runs without it. Best is written at game over and on restart from Pause.
- Text: system sans-serif, at least 0.026 × min(W, H) and never under 14 px; off-white #F4EFE2.

## 10. Look, effects, sound
Drawn from back to front: room #0B0E1F with a soft warm glow on the player's side · lane walls #171C3A and #1C2245 by turns, with woven pattern where nets fell (up to 3 falls deepen it, never brighter than #343C73) · lane lines #3A4470 · a short notch #C9B98A across the far end of the craft's lane, never under 10 px · holes · enemies from far to near · net and thread #35E0C8 · rim #8E97C4 · player shots, short ivory dashes #FFE7A8 · craft #FFF4D6 · bursts · prompt · **spits on top of everything in the tube**: a four-point spark, white core, pink #FF3FA4, dark outline, never under 12 px · pops, HUD.
- **Danger on the rim has shapes:** a hole is a black gap with frayed ends and an amber edge #FFB347 (on River, where V is far off, its tears and the landed enemy's wedge are 0.4 as deep, or they would run far down the lanes); a landed enemy has a filling wedge under it; an enemy at d < 0.2 in the craft's lane puts two chevrons on that lane; 2 holes or fewer before collapse, the whole rim is drawn dashed and trembles.
- **Density:** the canvas has the screen's own pixels up to 2 a CSS pixel, and on a very large dense screen at most 5 million in all (never under 1 a CSS pixel for that reason). When 3 frames in 10 come later than 24 ms over 2 s of play, it is drawn at 0.8 of that, after 2 s more of it at 0.64, and never goes up again. Only a step that did not help is taken back, once, and then nothing more is tried: so it cannot flap. Nothing is asked of the player.
- **The sway's cost:** the swayed cloth is redrawn a few lanes a picture, over 3 to 6 pictures (V may move 1 px meanwhile).
- A lacewing lighting up is drawn 1.3 times its size.
- Kinds differ in movement too: millers flutter, lacewings hover still, silverfish wriggle, weevils plod in steps.
- **A life lost** names its cause by sight: everything else dims by half (once, no flash), twelve short amber rays open from the spot, and what did it (the insect, or the spit) stays drawn there for the 0.9 s between the craft's two halves.
- **An enemy landing:** two amber jaws close on its lane in 0.2 s and are gone by 0.35 s, with a few amber scraps.
- **Catches:** one alone shows only its sum; from two up `×n`, growing with n, over the sum; TRIPLE SHOT keeps clear of both.
- Bursts: 10 torn-cloth scraps in the enemy's colour, 0.4 s. A catch of 3 or more: 0.05 s freeze, and a shake of 6 px for 0.15 s.
- **Full flashing** still never lights the whole screen and never blinks faster than 3 times a second. **Reduced** (the default, until the switch is used, when the system asks for reduced motion): no shake, no freeze, no trembling, no pulsing; lighting-up is a steady change of shape; scraps halved. Every warning above still shows.

Sound: Web Audio only, started by the first key or click; master 0.5, at most 12 voices (the oldest stops first).

| Event | Sounds like |
|---|---|
| Shot | Soft wooden tock: triangle 420→260 Hz, 0.05 s, quiet |
| Gun kill | Dry cloth snap: band-passed noise 1.8 kHz, 0.09 s, and a pluck of the kind's note (M A4, L C5, S E5, W A3, E G4, C D4) |
| Weevil hit | Dull knock: sine 150 Hz, 0.06 s |
| Silverfish dodge | Quick slither: noise swept 2→4 kHz, 0.1 s, quiet |
| Lacewing lighting up | Rising reed: sine 500→900 Hz over the 0.6 s* |
| Spit | Short hiss with a falling whistle 1200→600 Hz, 0.15 s |
| Pin | Peg pushed in: 200 Hz click and a string plucked at A3 |
| Each lane stretched / given back | The string one step up / down the scale A C D E G, tighter each lane |
| Thread taut, or dry click | Short creak / muted tick |
| Net drop | Low whoosh, noise 800→150 Hz, 0.35 s |
| Catch | The caught kinds' notes as a quick rising arpeggio, 0.05 s apart, with a bell on top from 3 up |
| Thread cut | Two scissor clicks and a string going slack, A3→A2, 0.3 s |
| Landed, gnawing | Paper crackle, repeating every 0.3 s while any enemy gnaws |
| Hole opens / mended | Cloth tear 0.3 s / two soft upward stitches |
| Life lost | Wooden crack, then a falling detuned chord, 0.8 s |
| Extra life | Three bells A5 C6 E6 |
| Level clear / new tube | Warm A minor chord, 0.6 s / rolling loom clatter, 1.0 s |
| Game over | Slow descent E4 D4 C4 A3, 1.6 s |
| Button | The shot sound, once |
| Music (LS) | Loom beat at 96 a minute, +2 a level up to 132: thump, clack, shuttle swish; a bass string joins at level 3, a plucked line at 6, a drone at 9; quieter by 6 dB while a thread is out. In play only; silent at once on pause or a hidden page. A minor pentatonic, phrases of 4 bars in sections of 16 that change; nothing above 1.1 kHz at full strength, a dip at 720 Hz. Every warning at least 6 dB over it in its own band (`npm run check:sound`). Its notes are not among the 12 voices |
| Earwig opens its pincers (LS) | Two scissor scrapes opening upward, 0.3 s |
| Cocoon about to fall / falls / eats (LS) | Wooden ticks closing up over the 2 s* / falling whistle 0.6 s / deep tear |
| Triple Reed begins / ends (LS) | Plucks A4 C5 E5 after the catch / E5 A4, quiet |

## 11. Sharpest risks to fun
1. **The net feels like homework, the gun is enough.** First change: gun score to half for M; then thread at level start from 4 to 6.
2. **The net is always right, the gun is only refuelling.** Done in stage 7: the cap changed nothing (catches are rarely over 4), the depth did, at 0.55; the gun pays double.
3. **With the gun dead, a thread out feels helpless.** First change: a cut gives back half the thread; then the gun works at half rate while a thread is out.
4. **Two buttons and a rim are too much for a first-timer.** First change: level 1 repeats the MMM group from the craft's lane until the first net is dropped; then level 2 loses its lacewings.
5. **Deaths by an enemy climbing into the craft's own lane feel cheap.** First change: the chevrons start at d = 0.3 with a tick sound; then the enemy lands beside the craft and only blocks it, in levels 1 to 3.
