# tube-shooter

An original browser arcade game in the tube-shooter genre (the genre of Atari's *Tempest*), built by Claude Code
with no human in the loop. The studio around it is the [Claude Code Game Studios](https://github.com/Donchitos/Claude-Code-Game-Studios)
template 1.3.0 (MIT, commit abc0de7); its own README is `docs/CCGS-README.md`.

- `PLAN.md`: stages, weights, done-conditions, state.
- `studio/run.py`: runs a stage in a separate headless session, keeps the cost ledger (`studio/ledger.jsonl`).
- `python3 studio/run.py report`: cost per stage.
