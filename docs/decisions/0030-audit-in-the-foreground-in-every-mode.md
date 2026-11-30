# 0030 — `motif shot --audit` runs in the foreground in every mode that takes it

- Date: 2026-11-30
- Status: Accepted. Extends review mode's existing foreground rule to init and feature. Nothing else changes.
- Context: full run 20261129-230135 (commit 1b6d673). One B case (a Svelte feature) failed "The feature's page loads without errors": the session ended its turn while `motif shot` was still running, so no audit was kept. Its first audit ran in the foreground with a 10-minute shell limit and, with several state scripts and `--rtl`, did not finish in time. The session then started it again in the background and ended its turn waiting for it; a headless session that ends its turn ends there.

## Why

`modes/review.md` already says the audit is "a foreground step", "never" in the background, and that a run that might outlast the shell is split across runs with `--routes`. `modes/init.md` and `modes/feature.md` run the same audit and said none of it, so a long audit in those modes had no guidance and the session improvised a background run. This is a gap in the skill's wording, not in the case: any feature with several states or right-to-left shots can outlast a 10-minute shell.

## Decision

The audit step in `modes/init.md` and `modes/feature.md` adds: "Run it in the foreground and wait for it to finish, however long it takes; never in the background, because a session that ends while it's still running loses everything it found. When a run might take longer than your shell allows, split the screens across runs with `--routes`."

## Consequences

- Files: `skill/modes/init.md`, `skill/modes/feature.md`. Their test is the last block of `cli/test/skill-modes.test.ts`, which also checks that review keeps its own rule.
- The case reruns with the five Next.js B cases after the full run (Next.js pinned to 16.4.6 in 0b4c9db). Pass: that case passes and none of the rerun cases ends with `motif shot` still running.
