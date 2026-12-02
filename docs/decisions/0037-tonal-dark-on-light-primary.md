# 0037 — A tonal button on a light primary is a dark fill

- Date: 2026-12-02
- Status: Accepted (UX calls are delegated to the maintainer). Amends 0036's decision 3.
- Context: the rerun 20261202-160851 (commit b5e53dc, holding 0033–0036). The AI judges named the fallback (tonal) action "pale", "weak" and "washed-out" on one brief's list in both sizes, as they did in the two runs before. The build followed 0036 ("a stronger pale yellow", #FFE49A on a white card), but its `action-primary` is a light yellow (#FFC22E) with a dark label, so any tint of it is paler still. The other build won with "orange for coming, dark for waitlist, outline for not coming".

## Decision

1. When `action-primary` is a light hue whose own label is dark, the tonal step is a dark fill (`text-primary`'s dark shade or the brand's deepest) with a light label. It stays compact and never takes the filled step's colour.
2. A look-pass question under `Action weight` in init and feature asks it.

## Not changed, and why

- **Welcome-screen losses in the same run.** Two of the three lost welcome pairs had won in the run before on the same rules, so they read as run-to-run spread, not a rule gap. The next step is the full run on the release candidate, where Test A is scored on the briefs' average (0014).

## Consequences

- Files: `skill/knowledge/character.md`, `skill/modes/init.md`, `skill/modes/feature.md`. Tests: the last block of `cli/test/skill-modes.test.ts`. No older assertion changed.
- Pass: in the full run, no list's tonal action is named pale or disabled by a judge.
