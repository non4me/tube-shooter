# The values' notes

What `prototypes/hollow-loom/config.js` said beside its values, kept here because `data/config.json`
holds no comments. The values themselves are in `data/config.json`.

- `seed`: 0: from the clock; ?seed=N in the address wins
- `volume`: master
- `voices`: sounds at once, the oldest stops first

Music (10)
- `musicVolume`: times `volume`; `musicDuck`: times that while a thread is out
- `musicAhead`: s of notes handed to the audio clock in advance
- `musicTempo`, `musicTempoStep`, `musicTempoMax`: beats a minute, more a level, at most
- `musicBassAt`, `musicPluckAt`, `musicDroneAt`: the level each layer joins

Swaying tubes (8)
- `swayFrom`: the first level; `swayU`: radius in U; `swayTime`: s a circle; `swayEvery`, `swayEveryMax`: pictures one redraw of the cloth is spread over, fewest and most; `swayStep`: px V may move meanwhile

Tube (2)
- `unit`: U, part of the smaller window side
- `centreYTall`: when W < H
- `perspective`: s(d) = 1 / (1 + this * d)
- `bodyMinTouch`: the same in the touch layout
Touch layout (3): the tube fills what these leave free
- `touchRim`: U round the rim, for the craft
- `touchHud`: text sizes kept on top in portrait: HUD and prompt
- `touchThumb`: of H kept at the bottom in portrait
- `touchSide`: of W kept on each side in landscape

Craft and input (3); steps are 1/60 s
- `pointerSteps`: mouse and touch: steps a lane
- `pointerNearer`: another lane must be this much nearer
- `pointerDeadU`: inside a closed rim, farther than this: no change
- `pointerWakePx`: movement that takes steering back from the keys
- `keyMemory`: s a released key keeps its way round
- `touchLane`: part of min(W, H) a lane
- `touchLaneMin`: px: always more than a tap may move
- `touchLaneMax`: px: a thumb does not grow with a tablet
- `touchKeep`: lanes a thumb can be ahead
- `tapMove`: px

Gun (4)
- `shotSpeed`: d/s

Net (5)
- `spoolStart`: also the least at each level and after a lost life
- `netMin`: lanes for letting go to drop it
- `netFall`: s from the rim to `netDepth`
- `netDepth`: the deepest a net reaches; an enemy deeper is not caught
- `gunScore`: a gun kill pays the kind's points times this

Triple Reed (5)
- `reedCatch`: enemies in one net; `reedTime`: s; `reedFrom`: the first level; `reedWarn`: s the bar is dashed at the end

Enemies, shared (6)
- `spitSpeed`: d/s, times (1 + f) / 2
- `noRoomStep`: s a lane

Lives, rim, score (7)
- `collapsePart`: of the lanes, rounded up

Levels (8)
- `crowd`: alive or arriving: the next group waits
- `lateSpitsEvery`: levels for one spit more

Screens (9)
- `wipeTime`: s the cloth takes to cross
- `textPart`: of min(W, H)

Look and effects (10)
- `catchUp`: s the craft's picture trails its lane
- `rimWarn`: holes left before the collapse
- `litSize`: a lacewing lighting up, times its size
- `holeLong`: a hole's tears where V is far off the cloth (River)

## The tables (`data/tables.json`)

- `tubes` (design/numbers.md section 2): the list is the shape. `v`: the vanishing point. `start`: the craft's first lane.
- `kinds` (section 6): `climb` depths a second (times f), `gnaw` seconds (over f), `note`: the pluck of its kill.
  `brain`: the routine in `src/game/rules.ts`; the rest of a line is that routine's own numbers (a lacewing's
  `light` and `rest` are over f).
  Earwig: waits at `hoverAt` for a thread out `calm` s within `reach` lanes, opens for `open` s, `sidestep` s a lane, `sprint` d/s;
  not called in `patience` s it climbs at `late` times f. Cocoon: `hang` s over f, marked for the last `warn` s over f, falls at `fall` d/s,
  eats its lane and `eats` on each side.
- `changes` (section 8): from level `from` on, `groups` (from 1) get a new `first` letter or a whole new `token`.
- `levels` (section 8): `place`: groups (from 0) with a fixed first lane, counted from the craft's lane at that moment.
- `lateFrom`, `lateCycle`, `lateGroups`: level L > 10 takes the groups of level `lateFrom + ((k - 1) mod lateCycle)`.

- `promptLead`: depth beyond `netDepth` at which the net's prompt already asks for the sweep
- `promptStart`: no nearer than this may the nearest enemy be for the net lesson to begin
- `promptDrop`: an enemy in the craft's lane this near: the prompt asks for the drop, not the sweep
- `promptStray`: seconds a pinned thread may be left before someone who knows nets is told how to drop it
- `promptHelp`, `promptLevels`: up to this level, `HOLD TO FIRE` while an enemy is this near, learnt or not
- `promptLate`: no arrow leads to another lane's enemy this near

Drawing density and pace (10)
- `densityMax`: canvas pixels a CSS pixel, at most; `pixelsMax`: of the whole canvas, as long as a CSS pixel keeps one
- `paceWindow`: s of play looked at together; `paceLate`: s, a frame longer than this is late; `paceShare`: this part of them late: a step down
- `paceStep`: density times this; `paceSteps`: at most so many; `paceGain`: a step helped when the mean frame is under this part of what it was
- `paceSettle`: s not counted after a change or a pause; `paceStall`: s, a longer gap is no frame
