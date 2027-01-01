Stage 2: write the design of the game. Build nothing in this stage.

The owner's words (keep them verbatim in the brief's "In your words", in Russian as typed):
«сделай аркадную игру которую можно запускать в браузере по типу Tempest … Смысл задачи проверить как ты самостоятельно
справишься с задачей с нуля … получить высокое качество при низких затратах»

Use the template's own way for this: read `.claude/skills/prototype/references/one-shot-1-card.md` and follow it up to the
written brief, with the sheets `.claude/genres/chipsets/arcade-classic.md` (leading) and `shoot-em-up.md`, the look guidance
`.claude/genres/art-direction.md`, and the shape of `.claude/docs/templates/game-brief.md`. You answer its questions yourself.

Fixed points:
- Genre: tube shooter. The player's craft sits on the near rim of a geometric tube seen in perspective and fires down the
  lanes at enemies that climb from the far end. Lanes are discrete; movement must feel immediate.
- ORIGINAL: own title, craft, enemies, tube shapes, sounds, and one hook that Tempest does not have and that changes what the
  player decides every few seconds (a mechanic, not a theme). No name, figure, level shape or sound of Tempest or its sequels.
- Main device: a computer, with mouse OR keyboard, both first-class. A phone works too, with one thumb. One screen, one player.
- On-screen text: English, short. No downloads at run time, no third-party assets: all drawn in code, all sound synthesised
  with Web Audio. Opens from a file with a double click.
- Runs: a first-time player survives 2 to 4 minutes, a practised one 10 to 15. Restart with one key.
- Readable first: at the busiest moment the player can tell craft, enemy kinds, enemy shots and danger on the rim apart, also
  with colour-blindness (shape, not only colour) and with reduced flashing.

Write:
1. `design/game-brief.md`: the template's one page. Every guessed field marked as the template asks. Features as checkable lines,
   split into "first build" (the first playable version, complete as a small game: start, ramp, loss, score) and "later stage".
2. `design/numbers.md`: what a builder would otherwise have to invent: the tube's geometry and projection; lane counts; speeds,
   fire rate, shot limits; each enemy's behaviour as states with timings and its counter-play; score table; lives; the hook's exact
   rules with its edge cases; a table of levels 1-10 (shape, enemies, counts, spawn rhythm) and the rule for levels after 10;
   input mapping for mouse, keyboard, touch; the sound list with what each sounds like; the screens and their transitions.
   Give a reason beside a number only where it is not obvious. Keep it under 250 lines.
3. The sharpest risks to fun, at most five, with the first thing to change if each comes true, at the end of numbers.md.

Before finishing, read both files as the builder who knows nothing else, and close every place where two readers would build two
different things. Commit both files.
