**Applied:** all 10 changes, to `numbers.md` and `game-brief.md`. Changed otherwise: in 8 a steep lane keeps the way only for the key that made the craft's last move, not the last key pressed, because a second press of a refused key would still drive the wrong way.

# Hollow Loom: independent design review 1

Read: `game-brief.md`, `numbers.md`. Neither was changed. Pixel figures are for a 1280×720 window (U = 277 px). Hardest first.

## Findings

### 1. BLOCKS: life lost, rim collapse, level end and game over can share a step (§1, §7, §8)
- The last enemy reaches the craft's lane in step 4. It is gone, so step 7 ends the level while the 0.9 s break-up (or game over, on the last life) is due.
- A collapse mends all holes and the level can end in the same step, so it pays Whole cloth (1,500 at level 10) for a ruined rim.
- One step has an enemy kill you and a gnaw make the N/2th hole. Only one life may go, so the collapse fires after the freeze and "still counts" during the safety: two lives for one moment.
- Nothing says whether a collapse takes a thread that is out.

**Change:** "A step that loses a life runs no further rules. Any lost life takes the thread and, if holes are at N/2 or more, mends them at no extra cost. After the 0.9 s: game over at 0 lives, else level end is checked. A level that had a collapse pays no Whole cloth."

### 2. BLOCKS: the thread can close the ring, and the mouse can stick at full stretch (§3, §5)
- "0..8" reads as a cap on the spool only. Pin with spool 8 and 4 shots in flight, stretch until the spool is empty, then the 4 kills pay 4 more: 12 lanes, which is all of Hive and River. This breaks "can never close the ring".
- Hive, lanes 0–7 threaded, craft on 7, pointer back on lane 0. Forward is 5 lanes, back is 7, so the craft takes the forward way, is taut, and "waits and does not turn round". Pointing at your own pin does nothing.

**Change:** "Spool plus lanes threaded never exceeds 8; a kill beyond that gives nothing. With a thread out, a pointer on a threaded lane takes the craft back along the thread."

### 3. BLOCKS: River (level 3) and Bell (level 8) have lanes seen almost edge-on (§2)
- River lanes 10 and 11 span 4.3° and 2.7° as seen from V. Lane 11 is 23 px across at the rim and 8 px at mid depth. An enemy there is 46 px wide at the rim, so it covers its neighbours and the player cannot tell its lane. This is the first hard level.
- Bell lane 3 spans 7.0° (36 px across, enemy 75 px).

**Change:** River points 10–12 become `-0.76,0.22 -0.95,0.17 -1.13,0.10` (narrowest lane becomes 6.2°, 49 px; V unchanged). Bell V becomes `0,0.25` (narrowest 10.2°). Then look at both on screen.

### 4. BLOCKS: "a trigger pull" for the side shot is undefined while fire is held (§4)
- Builder A side-shoots on every 0.10 s tick. A landed weevil dies in 0.8 s, and sweeping the rim with fire held kills every landed enemy.
- Builder B side-shoots only on a new press. A player holding fire cannot clear a landed enemy.
- It is also unclear whether a side shot can fire with 4 shots already in flight.

**Change:** "Each shot the gun would fire, one per 0.10 s while held, becomes the side shot. It ignores the 4-in-flight limit."

### 5. BLOCKS: is a half-arrived group caught? (§5.4 and the edge cases)
- Step 4 of the net catches "every enemy whose lane is threaded". The edge cases say "a group still arriving is not caught".
- MMMM arrives over 0.6 s. A drop when two are out catches 2 for one builder and 0 for another.

**Change:** "Members of a group not yet spawned are not caught; those already in the tube are."

### 6. BLOCKS: does R restart during play? (§3 table, §9)
§3 lists R among the keys with no screen limit. §9 gives R only to Pause and Game over. If it works in play, one stray key ends a run with no confirmation.

**Change:** "R works on Pause and Game over only."

### 7. IMPROVES: the first net teaches ×2, not ×3 (§8 level 1, §9)
- Group 3 puts its middle moth on the craft's lane. A player who does what the prompt says (hold where they are, sweep one way) catches 2. Sweeping back only gives lanes back until it passes the pin.
- ×3 needs a step aside before pinning, which nothing says. The middle moth arrives 6.7 s after it appears. A player who has just learned HOLD TO FIRE will probably shoot it first.

**Change:** group 3 starts on the craft's lane (that lane and the next two clockwise), and the prompt shows a clockwise arrow.

### 8. IMPROVES: Left/Right on steep lanes can drive the craft the wrong way (§3)
- Below a dot product of 0.25 the key keeps "the way last moved". Hook has such lanes at 0 and 9–13, Shield at 3, 4, 11 and 12, Drop at 2, 3, 10 and 11.
- Hook: go up the left side to lane 12, then press Right to get away. The craft goes on to lane 13, further up.

**Change:** below 0.25, keep the last way only if the key is the same as the last one pressed; a different key does nothing.

### 9. IMPROVES: three things are still close to Tempest (brief Avoid; §6, §9, §10)
- Cocoon (later stage) opens into three enemies, like Tempest's tankers, and the brief bans anything that "splits open".
- Highlighting the edges of the craft's lane in sand-yellow (`#C9B98A`) is Tempest's best-known screen cue.
- The next tube growing out of the vanishing point looks like Tempest's approach to a new level.

**Change:** a Cocoon left for 7 s drops to the rim and eats three lanes, hatching nothing. Mark the craft's lane with a short notch at the far end. Change levels with a sideways cloth wipe.

### 10. IMPROVES: "a dodge in the last moment always wins" is false (§1, §6)
Player shots are step 3 and enemies step 4. A silverfish within about 0.05 d of the rim is hit by a new shot before its ready dodge runs. The sentence and the order disagree.

**Change:** say "a drop in the last moment always wins", and keep the order.

## Checked, no finding
- **Net only:** not possible. Thread starts at 4 and only gun kills add to it.
- **One lane:** loses. Level 1 has 18 moths on 12 lanes, and 6 holes cost a life.
- **Gun only:** viable on supply. Level 10 needs about 157 hits in 36 s (4.3 a second) against up to 10 a second from the gun. Whether the net is still worth using is the brief's own question. The numbers cannot settle it without play; the model run quoted in §8 was not reproduced here.
- **Level tables:** all ten rows' enemy counts match their group strings.
- **Mirrored shapes:** the Start formulas are right for open and closed tubes.

## Verdict
6 BLOCKS, 4 IMPROVES. **Fix first.** Each blocker is a sentence or a few numbers; none needs a redesign.
