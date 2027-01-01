# What went wrong, why, and what changes next time

Written by the coordinating session after the game was live, from the logs of all stages and the cost ledger.

## Mistakes

| # | What happened | Why | Next time |
|---|---|---|---|
| 1 | On high-density screens (every phone, most Macs) the game filled a quarter of the screen. The builder missed it, and so did the coordinator, who reported the build as checked. | Both looked in the same kind of window: pixel ratio 1. The second look repeated the first one's conditions, so it could only confirm it. | The list of environments (pixel ratio 1, 2, 3; phone, tablet, touch laptop; another browser engine) goes into the brief of the FIRST build. A second check must differ from the first in its conditions. |
| 2 | The owner said "a mouse, when there is one, has priority". The built game gave the layout of a touch laptop away at the first touch, and its own tests pinned that as right. Found by reading the code. | The brief restated his words and added an exception of its own ("the first touch on a device that has shown no mouse"). The builder built the brief faithfully. | The owner's words stand in the brief as the rule. An exception of the coordinator's is marked as such and tried against each kind of device first. |
| 3 | Controls and layout were built for a computer, then redone for phones one stage later; that stage passed its work cap ($5.23 of 5). | The question "computer or phone?" was asked after the plan and work went on with a default, in the one place where a wrong default is dear. | Decide by the cost of being wrong: a question that shapes input and layout is answered before the first build, or the first build covers both answers. |
| 4 | The sandbox around the stages took five rounds of repairs. | It began as a prohibition in the prompt. Each review then named one more hole, and each hole was closed alone. | Begin with the operating system's sandbox and a written list of what it must stop and what it need not. This runner is now there to reuse. |
| 5 | Coordination cost $13.39 of $49.31, 27% of the whole; in stage 4 it cost more than the review itself. | The coordinator was a day-long session carrying unrelated work, and paid for that context at every step. | Coordinate from a fresh session that holds the plan and the ledger only. |
| 6 | Firefox hung inside the sandbox and held the coordinator for five minutes; the gap was reported for four stages and closed only at the end (60 frames a second, no errors, on the live page). | No time limit for each browser, and a reported gap felt like a closed one. | A limit for each browser, and one real run in each engine before the first publishing. |
| 7 | A stage was refused at the start because the login had 40 minutes left. | The runner's limit was written without knowing how long a login lives. | The runner renews the login by itself (done). |
| 8 | Small edits failed or would have passed for nothing: a relative path in the publishing script, two edits of a plan line that had already changed, a sandbox test whose home variable was empty, so that "forbidden" would have been true of anything. | Text written from memory of a file instead of from the file; a check not seen to fail. | Read the line before changing it; see each check fail once. |
| 9 | A newcomer who did exactly what the first prompt said lost a life. Seven stages, two reviews and 1,200 checks did not see it; the last reviewer did. | Every check knew the game. The simulated players knew the rules, the scripted ones the solution. | An "obedient newcomer", a player who knows only what the screen says, belongs to the checks from the first build. It is one now. |

## Decisions that could have been better

- **Nobody played before the numbers were tuned.** Balance was set on simulated players. It removed gross faults (the net was worth 5.6
  times the gun, now 2.2), but a program cannot say whether waiting for the net is fun. Ten minutes of a person's play after stage 4 would have been
  worth more than part of stage 7.
- **The studio was used as a library, not as a studio.** The template brings 49 agents and 78 skills; the stage logs show none of them started.
  Used were its one-shot prototype procedure, the procedure for growing it into a project, its scripts and rules. For a game of
  this size that was cheaper. A larger game, with several systems made side by side, is where the agents have to prove themselves.
- **Music was measured and never heard.** Loudness and clipping are numbers; whether it is pleasant is not.

## What worked and stays

- A new session for each stage, with its state in files: no stage inherits another's confusion, and each has its price.
- A reviewer who did not build it, on another model. Each time it found what the builder and the coordinator had missed.
- A contract of numbers (`design/numbers.md`) before code, so that reviews argued about facts.
- Old and new rules compared step by step (1.8 million steps) when the prototype became a project.
- Publishing early, at 55%, with every file read back from the public address.
