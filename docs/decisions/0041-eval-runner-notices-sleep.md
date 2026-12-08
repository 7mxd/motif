# 0041 — The eval runner notices the computer sleeping

- Date: 2026-12-08
- Status: Accepted. Changes the eval runner (`tests/evals`), not the skill. Closes issue 43.
- Context: in the v2.0.0 full run `20261202-203301`, both Stride cases had to be rerun. One stopped because the Mac slept; the other ran past its time limit and was graded as Motif's failure.

## What was measured

From the run's saved state before the reruns (`run.before-stride-rerun.json`):

| Case | Ended | Detail | Graded |
|---|---|---|---|
| a-stride | `failed` | Claude Code's own error: "Your computer went to sleep mid-response". 13 turns, 76.75 minutes. | No. Already handled: `--resume` ran it again. |
| d-stride | `time-limit` | 194.63 wall-clock minutes against its 180-minute limit, 0 turns, no result event. | Yes, as a fail. |

The reruns finished in 3.73 minutes (a-stride) and 19.11 minutes (d-stride).

The cause of the d-stride stall is inferred, not measured: the rerun overwrote its transcript, and the Mac's power log for those days showed nothing that settles it. It ran 14.63 minutes past its limit, which fits the computer sleeping during it, as it did for a-stride in the same run. Its rerun finished in 19.11 minutes.

## The three causes in the issue

1. A usage-limit pause: already handled. The runner pauses the run and `--resume` continues it.
2. A sleep Claude Code reports itself: already handled. The session ends `failed`, isn't graded, and `--resume` runs it again (a-stride).
3. A sleep Claude Code doesn't report, so the session runs into its time limit: new (d-stride).

## Decision

1. Each session keeps a wall-clock watch: a 5 s tick, and any gap more than 20 s beyond the tick counts as time asleep. Gaps add up.
2. A session ends `slept` instead of `time-limit` when it reaches its time limit after any measured sleep. It is also stopped as `slept` once 10 minutes asleep add up without a result, so the run doesn't wait out the rest of the limit.
3. `slept` is handled like `failed`: not graded, the note says how long the computer slept and "Not graded; --resume runs it again." The report shows the minutes asleep.
4. A session that finished is still graded, even if the computer slept during it. A time limit with no measured sleep is still the session's own and still graded.
5. On macOS the runner holds `caffeinate -i` for as long as it runs, so idle sleep doesn't start. A closed lid still sleeps the Mac; the watch is what notices that.
6. A rerun keeps the previous attempt's transcript as `session.attempt-<n>.jsonl`, so the evidence isn't overwritten again.

## Consequences

- Files: `tests/evals/session.ts`, `tests/evals/run.ts`, `tests/evals/state.ts`, `tests/evals/report.ts`, `tests/evals/README.md`.
- Tests: `cli/test/evals-session.test.ts` uses a stand-in clock that jumps ahead, so no test sleeps the Mac. `cli/test/evals-run.test.ts` checks a `slept` session isn't graded, `--resume` runs it again, and the first transcript is kept.
- A session that slept before Claude Code described it also ends `slept`, so one sleep doesn't stop the whole run as "didn't start".
- Not tested: a real sleep, a closed lid, and `caffeinate` itself (it runs only when `run.ts` is the main program). No live eval run was made for this change.
