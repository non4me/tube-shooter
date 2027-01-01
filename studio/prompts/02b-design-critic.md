You did not write this design. Read only `design/game-brief.md` and `design/numbers.md` (not studio/, not git history) as the
programmer who must build the game from them alone, then as a player of arcade games. Change neither file.

Find what would make the build wrong or the game worse:
1. Rules that contradict each other, or that two builders would implement differently, or a state with no defined exit
   (walk the step order with: a net dropped in the same step an enemy lands; a life lost with a thread out; a level ending while
   a life is being lost; weevils pushed back among others; open tubes at their ends; mirrored shapes; holes everywhere).
2. Exploits: a way to play that is safe or best without thinking (one lane, one button, net only, gun only), with the numbers.
3. First-time player: what in level 1 to 3 will confuse or kill unfairly.
4. Originality: anything that is still Tempest's or its sequels' signature.

Compute where a claim is numeric; a short throwaway script is fine in $TMPDIR. At most 12 findings, hardest first, no style
remarks. Each: the place, the concrete situation, what goes wrong, the smallest change to the numbers or the rule.
Mark each BLOCKS (a builder must guess or the game breaks) or IMPROVES. Write them to `design/review-1.md`, commit it,
and end with the count of each mark and your verdict: build it, or fix first.
