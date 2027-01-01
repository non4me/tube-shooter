# Hollow Loom grown into a web project (2027-01-01)

Grown from `prototypes/hollow-loom/` at commit 566284a (tag `one-shot/hollow-loom`), which was not touched.

| Step | Result | Seen in |
|---|---|---|
| 1 Reference (one-shot, twice, 3600 steps) | exact yes, 0 errors | `reference.png`, `reference.tsv` |
| 2 Copy, still JavaScript | match yes, 0 errors | `copy.png` |
| 3 TypeScript, split | match yes, 0 errors | `typescript.png` (looked at beside `reference.png`: the same picture) |
| 4 Rules under test | 113 unit tests, 2 Playwright tests pass; 33 of 33 broken rules seen red (`mutations.txt`) | `mutations.txt` |
| 5 Record | engine Web 8.3.4; `npm run build` ok; `test-run.sh web` web:pass; `npm run smoke` 1 passed | |

Further proofs (`same.txt`): old rules against new, 24 seeds x levels 1-15, 1,779,709 steps, whole state and events
equal after every step; old page against built game under the same key, mouse and touch streams, 24,000 batches equal
(pixels every 40th); rendered audio's measures equal. `npm run check`: 705 passed (the one-shot's own check: 675).

Fixed on the way: the copy left the one-shot's three `<script src>` tags in `index.html` (three silent 404s, which the
replay did not count as errors; the Playwright boot test did).

NOT ASSESSED: real phones and computers, Firefox and Safari, frame rate, sound by ear, the live server (nothing was
published). Still `Loose`: nothing (no `any` in `src/`, `src/dev/tune.ts` is the template's).
