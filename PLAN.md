# Plan: an original tube shooter, built autonomously

Order of the owner, 2027-01-01 (TG 9836): raise Claude Code Game Studios on the Mac mini and make an arcade game like
Tempest that runs in a browser, on the Claude subscription. Primary goal: see how well Claude does alone from zero.
Secondary goal: high quality at low cost. He receives only progress reports with the percentage done and the cost of each
stage; questions only right after this plan, later only when work cannot go on. Private repository.

## What is built
A player moves along the near rim of a geometric tube and shoots down its lanes at enemies climbing from the far end.
Same genre, original content: own name, enemies, look, sound, levels. Atari's name, art and level shapes are not copied
(the template refuses copies too).

## Stages (weights sum to 100)
| # | Stage | Weight | Model, effort | Cap USD | Done when |
|---|---|---|---|---|---|
| 0 | Study and plan | 5 | coordinator | - | this file, the audit of the template's hooks |
| 1 | Foundation: studio, private repo, cost ledger | 5 | Sonnet low | 1 | a stage runs isolated, its cost is in the ledger, pushed |
| 2 | Design: one-page brief, numbers of the first 10 levels | 10 | Opus high | 4 | brief passes an independent critic: no gap that forces a guess |
| 3 | First playable build (`/prototype`) | 25 | Opus high | 10 | template's small check passes; I played it through a browser and looked at it |
| 4 | Independent review and fixes | 10 | Sonnet review, Opus fix | 5 | every blocking finding fixed and re-checked |
| 5 | Grow into Vite + TypeScript with tests | 10 | Sonnet high | 6 | same-seed run matches before and after; tests and build green |
| 6 | Content: tubes, enemies, power weapon, music, touch, records | 20 | Opus medium | 12 | every feature line of the brief is built, tests green |
| 7 | Balance and polish | 10 | Opus medium | 6 | simulated players of 3 skills give the intended run lengths; 60 fps at the busiest level |
| 8 | Release and acceptance by a fresh reviewer | 5 | Sonnet high | 3 | opens where the owner asked, clean console, final report |

Hard ceiling for all stages with coordination: 60 USD list-price equivalent. Caps are limits, not forecasts; nothing is
billed on the subscription. A stage that hits its cap stops and is re-planned, never silently extended.

## How cost is kept low
- Each stage is a fresh session without the owner's global instructions; state passes through files, not conversation.
- Opus where taste and hard code decide (design, first build, feel), Sonnet for review, porting and release.
- Checks that a script can do are done by scripts (tests, same-seed replay, simulated players), not by a model.

## How quality is checked
- The author never accepts its own work: the review runs in a separate session that sees the brief and the game only.
- The coordinator checks each report at first hand: runs the tests, opens the game, looks at screenshots.
- Not provable by machine: whether it is FUN. Reports say so; the owner's play is the only evidence of that.

## The owner's answers (TG 9847, 2027-01-01)
- Published openly at arcade.troyanenko.com (no password). Published early, after stage 4, and after every stage from then on.
- Played in browsers of computers AND mobile devices: «желательно что бы был детктор и управление переключалось на удобный
  режим в зависимости от того на каком устройстве игра запущена мобильном или компьюетере». So: the device is detected at the
  start, the layout and controls switch to the mode that suits it, and a device with both follows the input in use.
- «если есть мышь использовать ее в приоритете» (TG 9849): a device that has a mouse (any fine pointer) starts in mouse mode even with a
  touch screen; touch and keys still work there, and a single touch does not switch the layout away from the mouse.

## State
- [x] 0 Study and plan
- [x] 1 Foundation
- [x] 2 Design: Hollow Loom, critic's 10 findings applied
- [x] 3 First build: played in Chrome by the coordinator, 59.8 fps, no console errors
- [x] 4 Review and fixes: 5 findings and the device modes; live at arcade.troyanenko.com since 2027-01-01 12:24Z
- [x] 5 Grow: old and new rules equal over 1,779,709 steps; 113 unit tests, 705 browser checks; live
- [x] 6 Content: all eight items; 158 unit tests, 1201 browser checks; live
- [x] 7 Balance and polish: measured on simulated players (`design/balance.md`); 164 unit tests, 1201 browser checks; live
- [x] 8 Release: acceptance rejected once, 8 findings fixed; 185 unit tests, 1258 browser checks; 1.0.0 live 2027-01-01 14:35Z
