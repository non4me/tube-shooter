# Balance, measured by simulated players

`node tools/balance.mjs` (200 seeds for each player). The players are guesses about people, set once from human limits before any
number of the game was changed; what they can and cannot tell is at the end of the file.

## Targets against results (medians)

| Target | BEFORE | AFTER |
|---|---|---|
| Beginner's run 1.5 to 3 min (gun / net / mixed) | 3.1 / 4.1 / 4.1 | 2.3 / 2.7 / 2.4, met |
| Average 4 to 8 | 5.8 / 10.2 / 12.0 | 4.9 / 7.6 / 7.9, met |
| Strong 12 to 25 | 7.8 / 14.6 / 16.7 | 7.5 / 11.6 / 14.0: met by who mixes, not by one tool alone |
| Mixed over gun only 1.5 to 2.5 times (beginner / average / strong) | 2.00 / 5.58 / 6.35 | 1.15 / 2.16 / 2.90: met for the average player only |
| Mixed over net always 1.2 times or more | 1.10 / 1.61 / 1.48 | 1.02 / 1.16 / 1.53: met for the strong, just missed for the average |
| Mindless do not pass level 4 (saw / blind net / spin / still) | median level 7 / 5 / 3 / 2 | median level 4 / 3 / 3 / 1; 43% of the saws that reach level 4 still pass it |
| Strong player not immortal | longest tenth 21 min | longest tenth 17 min, no run stopped at 45 min |
## What was changed and why (all in `data/`, but for two new numbers the rules read)

1. **The net reaches only to depth 0.55** (`netDepth`, was the whole tube). This is the change that made the net a choice: it was
   the answer to everything because it took what had only just appeared. Now a big catch is bought with waiting. The cap on the
   multiplier (8 or 5), the size of the spool (8 or 6) and the Triple Reed's length changed next to nothing when tried.
2. **A gun kill pays double** (`gunScore` 2): a net of one pays half a shot, of two the same, from three on more. So netting
   everything in sight is the weaker habit.
3. **The gun:** shots fly at 2.5 (was 1.67), at most 3 in flight (was 4). Aimed fire is quicker, fire down empty lanes is not.
   Weevil 5 hits (was 8): the gun alone died of weevils.
4. **The rim gives way at 0.3 of the lanes** (was 0.5) and landed enemies gnaw about 1.7 times faster. Nobody who looked ever lost a
   life to the rim; players who do not look lived on it.
5. **Speeds:** levels 2 to 10 run from 1.2 to 2.0 (was 1.1 to 1.75), with shorter gaps on 5 to 9; after 10 speed grows slower and
   gaps close sooner. Levels 11 on take the lists of levels 8 to 10 (were 6 to 10): level 11 was a rest after level 10. Level 4 is the
   weevils' level (9, were 3): sweeping the gun to and fro does not kill them.
6. **Kinds:** miller 0.17 (0.15), silverfish 0.17 (0.19) and ready after 1.0 s (0.8): it took half of a strong player's lives; spits 0.55 (0.45).
   The earwig was never anyone's problem: it is called after 0.1 s (0.4), loses patience after 6 s (10) and climbs then at 0.4 (0.15), and
   comes four times a level (2). The cocoon hangs at 0.5 (0.6), inside the net's reach.
7. **Extra lives** at 50,000 and every 100,000 (20,000, 50,000, every 50,000), as scores are higher.

## Where a target is wrong, or not met

- **Mixed against gun for a beginner (1.15).** At 1.8 decisions a second the net costs a beginner as much attention as it saves. I
  take this target to be wrong for a first run: the net is what a player learns next, and it must not be needed to enjoy level 3.
- **Mixed against gun for a strong player (2.90).** One gun serves one lane, so a faster hand soon gains nothing more; the net scales with
  skill. Every change that closed the gap further (depth 0.5: 2.25) also took the gain from judging away at average skill (1.17 over net
  always then). 2.9 was 6.35.
- **Saw left and right.** It covers six lanes with held fire, which is about what a beginner does; what stops him for good stops the beginner too. It now ends
  on level 4 in the middle case (was 7), and half of its lives go to the rim.
- **A noticeable share of deaths for each kind.** Miller, lacewing and silverfish take 25 to 35% each for the average mixed player; weevil,
  cocoon and earwig 4 to 5% each (earwig was under 1%). These three come rarely; for each one that comes the cocoon is the
  deadliest. The earwig's own job is the thread: it does 11 to 65% of all cuts suffered by average and strong players. The weevil is the gun player's enemy (20 to 29%).
- **No wall, no rest.** Level 10 is still the hardest step for the gun alone (25% of average ones pass), and level 11, a Hive with few lanes to run, a short
  breath after it. Levels 1 to 5 cost an average player nothing (under 3 minutes): raising them hits the beginner first, who loses a life a level there.
## AFTER
**Runs (200 seeds each; tenth / middle / best tenth)**

| player | minutes | level | score | from nets | nets a min | mean n | empty | full | capped |
|---|---|---|---|---|---|---|---|---|---|
| beginner gun | 1.8 / 2.3 / 3.0 | 4 / 5 / 6 | 12.3k / 18.8k / 28.1k | 0% | 0.0 | 0.0 | 0% | 95% | 0 |
| beginner net | 2.0 / 2.7 / 3.5 | 4 / 5 / 7 | 13.9k / 21.2k / 32.6k | 21% | 16.9 | 0.8 | 7% | 24% | 0 |
| beginner mixed | 1.8 / 2.4 / 3.2 | 4 / 5 / 6 | 12.9k / 21.6k / 32.8k | 12% | 5.7 | 1.2 | 0% | 70% | 0 |
| average gun | 3.7 / 4.9 / 6.2 | 8 / 10 / 12 | 49.4k / 74.1k / 106.9k | 0% | 0.0 | 0.0 | 0% | 98% | 0 |
| average net | 5.0 / 7.6 / 8.7 | 10 / 14 / 16 | 74.7k / 138.2k / 170.1k | 29% | 22.3 | 1.2 | 5% | 41% | 0 |
| average mixed | 5.0 / 7.9 / 9.6 | 10 / 15 / 18 | 81.8k / 159.9k / 221.4k | 25% | 9.8 | 2.0 | 1% | 69% | 0 |
| strong gun | 5.1 / 7.5 / 8.5 | 10 / 14 / 16 | 86.6k / 147.9k / 178.2k | 0% | 0.0 | 0.0 | 0% | 99% | 0 |
| strong net | 10.1 / 11.6 / 13.9 | 19 / 22 / 27 | 224.7k / 279.5k / 365.1k | 30% | 31.6 | 1.2 | 6% | 39% | 0 |
| strong mixed | 10.6 / 14.0 / 17.1 | 20 / 27 / 33 | 279k / 428.3k / 570k | 33% | 16.7 | 2.1 | 2% | 59% | 0 |
| spin | 1.2 / 1.3 / 1.4 | 3 / 3 / 3 | 6.1k / 6.5k / 6.9k | 0% | 0.0 | 0.0 | 0% | 93% | 0 |
| still | 0.5 / 0.5 / 0.8 | 1 / 1 / 2 | 0.3k / 0.5k / 1.2k | 0% | 0.0 | 0.0 | 0% | 42% | 0 |
| saw | 1.8 / 2.2 / 2.7 | 4 / 4 / 5 | 10.7k / 14.7k / 20.7k | 0% | 0.0 | 0.0 | 0% | 95% | 0 |
| blind net | 1.4 / 1.7 / 2.2 | 3 / 3 / 4 | 5.2k / 7.2k / 10.7k | 5% | 24.5 | 0.1 | 46% | 0% | 0 |

**Lives lost to (share), and lives lost for 100 of each kind that came**

| player | reached | shot | rim | M | L | S | W | E | C |
|---|---|---|---|---|---|---|---|---|---|
| beginner gun | 36% | 57% | 7% | 24% (0.8) | 58% (12.2) | 10% (2.8) | 8% (2.6) | 0% (0.7) | 0% (12.2) |
| beginner net | 44% | 49% | 7% | 31% (0.8) | 50% (8.2) | 12% (2.4) | 6% (1.5) | 0% (0.8) | 1% (10.8) |
| beginner mixed | 40% | 58% | 3% | 23% (0.7) | 58% (10.5) | 13% (3.0) | 4% (1.3) | 0% (1.0) | 1% (29.9) |
| average gun | 83% | 14% | 2% | 26% (0.4) | 15% (1.1) | 26% (2.0) | 20% (2.4) | 1% (0.2) | 12% (7.0) |
| average net | 56% | 38% | 6% | 28% (0.3) | 38% (2.0) | 20% (1.0) | 3% (0.3) | 7% (1.0) | 3% (1.1) |
| average mixed | 63% | 35% | 3% | 25% (0.3) | 35% (1.8) | 26% (1.2) | 5% (0.3) | 4% (0.5) | 5% (1.6) |
| strong gun | 95% | 2% | 2% | 26% (0.3) | 2% (0.1) | 27% (1.3) | 29% (2.2) | 2% (0.3) | 13% (4.0) |
| strong net | 76% | 19% | 5% | 41% (0.3) | 19% (0.6) | 31% (0.8) | 3% (0.1) | 5% (0.4) | 1% (0.2) |
| strong mixed | 78% | 21% | 1% | 28% (0.2) | 21% (0.7) | 37% (0.9) | 6% (0.2) | 5% (0.5) | 3% (0.5) |
| spin | 9% | 5% | 86% | 70% (4.1) | 12% (5.6) | 18% (16.5) | - | - | - |
| still | 0% | 0% | 100% | 100% (14.2) | 0% (1.4) | - | - | - | - |
| saw | 38% | 15% | 47% | 44% (1.5) | 16% (3.6) | 14% (4.2) | 26% (8.5) | 0% (0.0) | 0% (15.0) |
| blind net | 22% | 19% | 59% | 57% (2.7) | 21% (7.3) | 18% (9.7) | 4% (4.5) | - | - |

**Threads cut, of those pinned, and by whom**

| player | cut | M | L | S | W | E | C | spit |
|---|---|---|---|---|---|---|---|---|
| beginner net | 1.8% | 4% | 0% | 2% | 0% | 1% | 1% | 92% |
| beginner mixed | 1.7% | 0% | 0% | 0% | 0% | 2% | 0% | 98% |
| average net | 0.4% | 2% | 0% | 2% | 0% | 22% | 0% | 73% |
| average mixed | 0.8% | 1% | 0% | 1% | 0% | 11% | 1% | 86% |
| strong net | 0.1% | 1% | 0% | 0% | 0% | 65% | 0% | 33% |
| strong mixed | 0.2% | 4% | 0% | 3% | 0% | 30% | 0% | 63% |
| blind net | 0.3% | 21% | 0% | 0% | 4% | 0% | 0% | 75% |

**Lives lost on each level, for each run that reached it**

| player | L1 | L2 | L3 | L4 | L5 | L6 | L7 | L8 | L9 | L10 | L11 | L12 | L13 | L14 | L15 | L16 | L17 | L18 | L19 | L20 |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| beginner gun | 0.0 | 0.3 | 0.7 | 1.2 | 1.1 | 1.1 |  |  |  |  |  |  |  |  |  |  |  |  |  |  |
| beginner net | 0.0 | 0.2 | 0.4 | 1.0 | 0.9 | 1.1 | 1.2 |  |  |  |  |  |  |  |  |  |  |  |  |  |
| beginner mixed | 0.0 | 0.3 | 0.6 | 1.0 | 0.9 | 1.2 | 1.4 |  |  |  |  |  |  |  |  |  |  |  |  |  |
| average gun | 0.0 | 0.0 | 0.0 | 0.0 | 0.0 | 0.4 | 0.5 | 1.0 | 1.2 | 1.5 | 0.4 | 1.3 | 1.4 |  |  |  |  |  |  |  |
| average net | 0.0 | 0.0 | 0.0 | 0.0 | 0.0 | 0.2 | 0.3 | 0.4 | 0.4 | 0.8 | 0.1 | 0.4 | 1.0 | 0.8 | 1.1 | 1.3 | 1.1 |  |  |  |
| average mixed | 0.0 | 0.0 | 0.0 | 0.0 | 0.0 | 0.2 | 0.2 | 0.4 | 0.6 | 0.7 | 0.1 | 0.4 | 0.8 | 0.7 | 1.0 | 1.1 | 1.0 | 1.3 |  |  |
| strong gun | 0.0 | 0.0 | 0.0 | 0.0 | 0.0 | 0.1 | 0.1 | 0.4 | 0.4 | 1.0 | 0.1 | 0.4 | 1.2 | 0.7 | 1.3 | 1.5 |  |  |  |  |
| strong net | 0.0 | 0.0 | 0.0 | 0.0 | 0.0 | 0.0 | 0.0 | 0.0 | 0.1 | 0.1 | 0.0 | 0.0 | 0.1 | 0.1 | 0.2 | 0.5 | 0.4 | 0.9 | 1.1 | 0.8 |
| strong mixed | 0.0 | 0.0 | 0.0 | 0.0 | 0.0 | 0.0 | 0.0 | 0.0 | 0.1 | 0.1 | 0.0 | 0.0 | 0.1 | 0.1 | 0.2 | 0.4 | 0.3 | 0.5 | 0.6 | 0.7 |
| spin | 0.0 | 0.4 | 2.6 |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |
| still | 2.7 | 1.0 |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |
| saw | 0.1 | 0.3 | 0.3 | 1.7 | 1.1 | 0.9 |  |  |  |  |  |  |  |  |  |  |  |  |  |  |
| blind net | 0.2 | 0.6 | 1.6 | 1.2 |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |

**Runs that passed the level, of those that reached it**

| player | L1 | L2 | L3 | L4 | L5 | L6 | L7 | L8 | L9 | L10 | L11 | L12 | L13 | L14 | L15 | L16 | L17 | L18 | L19 | L20 |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| beginner gun | 100% | 100% | 92% | 60% | 36% | 15% |  |  |  |  |  |  |  |  |  |  |  |  |  |  |
| beginner net | 100% | 100% | 97% | 81% | 57% | 34% | 10% |  |  |  |  |  |  |  |  |  |  |  |  |  |
| beginner mixed | 100% | 100% | 97% | 71% | 53% | 24% | 12% |  |  |  |  |  |  |  |  |  |  |  |  |  |
| average gun | 100% | 100% | 100% | 100% | 100% | 100% | 96% | 89% | 65% | 25% | 75% | 62% | 23% |  |  |  |  |  |  |  |
| average net | 100% | 100% | 100% | 100% | 100% | 100% | 99% | 97% | 97% | 88% | 95% | 95% | 83% | 80% | 51% | 26% | 23% |  |  |  |
| average mixed | 100% | 100% | 100% | 100% | 100% | 100% | 99% | 99% | 97% | 88% | 99% | 99% | 87% | 80% | 67% | 45% | 82% | 32% |  |  |
| strong gun | 100% | 100% | 100% | 100% | 100% | 100% | 100% | 100% | 100% | 85% | 99% | 99% | 77% | 76% | 48% | 9% |  |  |  |  |
| strong net | 100% | 100% | 100% | 100% | 100% | 100% | 100% | 100% | 100% | 100% | 100% | 100% | 100% | 100% | 100% | 100% | 99% | 98% | 91% | 81% |
| strong mixed | 100% | 100% | 100% | 100% | 100% | 100% | 100% | 100% | 100% | 100% | 100% | 100% | 100% | 100% | 100% | 99% | 99% | 99% | 97% | 94% |
| spin | 100% | 100% | 0% |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |
| still | 30% | 0% |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |
| saw | 100% | 100% | 96% | 43% | 20% | 24% |  |  |  |  |  |  |  |  |  |  |  |  |  |  |
| blind net | 100% | 99% | 47% | 5% |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |

beginner: mixed is 1.15 times gun only, 1.02 times net always

average: mixed is 2.16 times gun only, 1.16 times net always

strong: mixed is 2.90 times gun only, 1.53 times net always

## BEFORE (commit c0c1605)
**Runs (200 seeds each; tenth / middle / best tenth)**

| player | minutes | level | score | from nets | nets a min | mean n | empty | full | capped |
|---|---|---|---|---|---|---|---|---|---|
| beginner gun | 2.2 / 3.1 / 4.3 | 4 / 6 / 7 | 8.5k / 14.3k / 21.6k | 0% | 0.0 | 0.0 | 0% | 96% | 0 |
| beginner net | 2.9 / 4.1 / 5.5 | 5 / 7 / 9 | 14.4k / 25.9k / 40.7k | 43% | 20.3 | 1.0 | 29% | 1% | 0 |
| beginner mixed | 2.5 / 4.1 / 5.4 | 5 / 7 / 9 | 14k / 28.6k / 43.5k | 46% | 16.0 | 1.4 | 14% | 6% | 0 |
| average gun | 5.1 / 5.8 / 7.5 | 9 / 10 / 13 | 35.7k / 42.6k / 61k | 0% | 0.0 | 0.0 | 0% | 98% | 0 |
| average net | 8.2 / 10.2 / 12.9 | 15 / 18 / 23 | 107k / 147.1k / 217.6k | 60% | 28.9 | 1.6 | 34% | 0% | 0 |
| average mixed | 10.1 / 12.0 / 14.4 | 18 / 21 / 26 | 174.9k / 237.3k / 329.2k | 65% | 22.0 | 2.4 | 11% | 4% | 0 |
| strong gun | 5.7 / 7.8 / 8.6 | 10 / 14 / 15 | 43k / 67.3k / 79.7k | 0% | 0.0 | 0.0 | 0% | 99% | 0 |
| strong net | 12.3 / 14.6 / 18.6 | 23 / 27 / 35 | 215.1k / 288.8k / 420.7k | 59% | 36.5 | 1.7 | 40% | 0% | 0 |
| strong mixed | 13.0 / 16.7 / 21.3 | 24 / 31 / 40 | 293.3k / 427.4k / 606.2k | 65% | 28.5 | 2.4 | 15% | 2% | 0 |
| spin | 1.4 / 1.5 / 1.7 | 3 / 3 / 3 | 3.8k / 4.1k / 4.4k | 0% | 0.0 | 0.0 | 0% | 90% | 0 |
| still | 0.9 / 1.0 / 1.2 | 2 / 2 / 2 | 0.4k / 0.7k / 1.1k | 0% | 0.0 | 0.0 | 0% | 66% | 0 |
| saw | 2.5 / 3.9 / 5.3 | 5 / 7 / 9 | 8.3k / 15.7k / 23.6k | 0% | 0.0 | 0.0 | 0% | 97% | 0 |
| blind net | 1.7 / 3.0 / 4.1 | 3 / 5 / 7 | 3.9k / 7.9k / 12.6k | 19% | 23.6 | 0.2 | 49% | 0% | 0 |

**Lives lost to (share), and lives lost for 100 of each kind that came**

| player | reached | shot | rim | M | L | S | W | E | C |
|---|---|---|---|---|---|---|---|---|---|
| beginner gun | 48% | 52% | 0% | 19% (0.5) | 53% (8.5) | 21% (3.6) | 5% (2.3) | 0% (0.0) | 3% (18.1) |
| beginner net | 48% | 51% | 1% | 20% (0.4) | 52% (6.2) | 18% (2.2) | 5% (1.3) | 1% (0.6) | 5% (7.8) |
| beginner mixed | 53% | 46% | 1% | 21% (0.5) | 47% (6.0) | 22% (2.9) | 5% (1.5) | 0% (0.4) | 5% (8.6) |
| average gun | 82% | 18% | 0% | 22% (0.4) | 18% (1.3) | 25% (1.7) | 22% (2.8) | 0% (0.1) | 13% (6.6) |
| average net | 80% | 18% | 2% | 38% (0.4) | 19% (0.9) | 34% (1.4) | 6% (0.4) | 0% (0.0) | 4% (1.1) |
| average mixed | 81% | 19% | 0% | 31% (0.4) | 19% (0.9) | 36% (1.4) | 7% (0.5) | 0% (0.0) | 7% (1.8) |
| strong gun | 93% | 7% | 0% | 12% (0.2) | 7% (0.4) | 34% (1.9) | 32% (3.2) | 0% (0.0) | 14% (5.1) |
| strong net | 89% | 10% | 1% | 35% (0.3) | 10% (0.4) | 44% (1.3) | 8% (0.4) | 0% (0.0) | 3% (0.6) |
| strong mixed | 94% | 6% | 0% | 36% (0.4) | 6% (0.2) | 41% (1.2) | 12% (0.6) | 0% (0.0) | 5% (1.1) |
| spin | 4% | 3% | 93% | 70% (3.6) | 12% (4.6) | 18% (11.5) | 0% (0.0) | - | - |
| still | 0% | 0% | 100% | 97% (8.1) | 3% (2.6) | 1% (9.3) | - | - | - |
| saw | 63% | 31% | 6% | 27% (0.6) | 33% (3.9) | 18% (2.2) | 17% (5.0) | 0% (0.4) | 4% (7.3) |
| blind net | 39% | 38% | 23% | 41% (1.2) | 40% (7.6) | 15% (3.3) | 3% (1.9) | 0% (0.8) | 1% (15.6) |

**Lives lost on each level, for each run that reached it**

| player | L1 | L2 | L3 | L4 | L5 | L6 | L7 | L8 | L9 | L10 | L11 | L12 | L13 | L14 | L15 | L16 | L17 | L18 | L19 | L20 |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| beginner gun | 0.0 | 0.2 | 0.5 | 0.7 | 1.0 | 0.9 | 1.3 | 1.6 |  |  |  |  |  |  |  |  |  |  |  |  |
| beginner net | 0.0 | 0.1 | 0.2 | 0.3 | 0.8 | 0.8 | 1.1 | 1.1 | 1.3 | 1.1 |  |  |  |  |  |  |  |  |  |  |
| beginner mixed | 0.0 | 0.1 | 0.3 | 0.5 | 0.7 | 0.8 | 1.2 | 1.1 | 1.0 | 1.7 |  |  |  |  |  |  |  |  |  |  |
| average gun | 0.0 | 0.0 | 0.0 | 0.0 | 0.0 | 0.1 | 0.2 | 0.9 | 1.2 | 1.7 | 0.4 | 1.1 | 1.1 |  |  |  |  |  |  |  |
| average net | 0.0 | 0.0 | 0.0 | 0.0 | 0.0 | 0.0 | 0.1 | 0.2 | 0.3 | 0.4 | 0.1 | 0.1 | 0.3 | 0.8 | 1.1 | 0.5 | 0.8 | 1.1 | 1.1 | 1.5 |
| average mixed | 0.0 | 0.0 | 0.0 | 0.0 | 0.0 | 0.0 | 0.1 | 0.1 | 0.2 | 0.5 | 0.1 | 0.2 | 0.2 | 0.6 | 0.7 | 0.4 | 0.6 | 1.0 | 0.9 | 1.4 |
| strong gun | 0.0 | 0.0 | 0.0 | 0.0 | 0.0 | 0.0 | 0.0 | 0.2 | 0.7 | 1.8 | 0.2 | 0.3 | 1.0 | 1.4 | 1.4 |  |  |  |  |  |
| strong net | 0.0 | 0.0 | 0.0 | 0.0 | 0.0 | 0.0 | 0.0 | 0.0 | 0.1 | 0.1 | 0.0 | 0.0 | 0.1 | 0.2 | 0.3 | 0.2 | 0.3 | 0.7 | 0.5 | 1.2 |
| strong mixed | 0.0 | 0.0 | 0.0 | 0.0 | 0.0 | 0.0 | 0.0 | 0.0 | 0.1 | 0.1 | 0.0 | 0.0 | 0.1 | 0.2 | 0.3 | 0.1 | 0.2 | 0.4 | 0.5 | 0.9 |
| spin | 0.1 | 0.1 | 2.8 |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |
| still | 1.5 | 1.4 | 1.0 |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |
| saw | 0.0 | 0.3 | 0.2 | 0.5 | 0.6 | 0.6 | 0.9 | 1.2 | 1.5 |  |  |  |  |  |  |  |  |  |  |  |
| blind net | 0.1 | 0.4 | 0.8 | 0.6 | 0.9 | 1.1 | 1.2 |  |  |  |  |  |  |  |  |  |  |  |  |  |

**Runs that passed the level, of those that reached it**

| player | L1 | L2 | L3 | L4 | L5 | L6 | L7 | L8 | L9 | L10 | L11 | L12 | L13 | L14 | L15 | L16 | L17 | L18 | L19 | L20 |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| beginner gun | 100% | 100% | 96% | 87% | 63% | 52% | 33% | 17% |  |  |  |  |  |  |  |  |  |  |  |  |
| beginner net | 100% | 100% | 100% | 99% | 87% | 70% | 74% | 54% | 21% | 0% |  |  |  |  |  |  |  |  |  |  |
| beginner mixed | 100% | 100% | 100% | 97% | 81% | 85% | 57% | 45% | 32% | 36% |  |  |  |  |  |  |  |  |  |  |
| average gun | 100% | 100% | 100% | 100% | 100% | 100% | 100% | 99% | 78% | 29% | 73% | 82% | 33% |  |  |  |  |  |  |  |
| average net | 100% | 100% | 100% | 100% | 100% | 100% | 100% | 100% | 99% | 100% | 99% | 100% | 97% | 94% | 88% | 92% | 86% | 71% | 74% | 48% |
| average mixed | 100% | 100% | 100% | 100% | 100% | 100% | 100% | 100% | 100% | 100% | 100% | 100% | 100% | 98% | 97% | 98% | 98% | 88% | 89% | 77% |
| strong gun | 100% | 100% | 100% | 100% | 100% | 100% | 100% | 100% | 100% | 70% | 99% | 99% | 75% | 37% | 8% |  |  |  |  |  |
| strong net | 100% | 100% | 100% | 100% | 100% | 100% | 100% | 100% | 100% | 100% | 100% | 100% | 100% | 100% | 100% | 100% | 100% | 98% | 100% | 97% |
| strong mixed | 100% | 100% | 100% | 100% | 100% | 100% | 100% | 100% | 100% | 100% | 100% | 100% | 100% | 100% | 100% | 100% | 100% | 100% | 98% | 100% |
| spin | 100% | 100% | 1% |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |
| still | 100% | 6% | 0% |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |
| saw | 100% | 100% | 99% | 93% | 80% | 80% | 56% | 38% | 16% |  |  |  |  |  |  |  |  |  |  |  |
| blind net | 100% | 99% | 87% | 79% | 54% | 27% | 5% |  |  |  |  |  |  |  |  |  |  |  |  |  |

beginner: mixed is 2.01 times gun only, 1.11 times net always

average: mixed is 5.58 times gun only, 1.61 times net always

strong: mixed is 6.35 times gun only, 1.48 times net always

## What this cannot tell

- The players are invented: reaction 180 to 350 ms, 1.8 to 6 decisions a second, a lane's aiming error in 3 to 28 of 100, 2 to 8
  enemies in mind. Compare the rows with each other; do not read them as minutes real people will play.
- They steer as with a mouse. Keys and thumb are not simulated. They know every rule from the first second; a real first run has someone learning.
- Nobody but people can say whether waiting for the net is exciting or tiring, and whether the rim's 0.3 feels fair.
