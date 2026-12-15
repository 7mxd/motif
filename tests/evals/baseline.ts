// --baseline <run>: Test A's apps built without Motif, taken from an earlier run instead of being built again, so two runs
// of a changed Motif are compared with the same other side. The run is a comparison only: report.ts never lets it pass.
import { isBaseline, type EvalCase } from "./cases";
import { savedSide } from "./pairs";
import { loadRun, runDir, type CaseState } from "./state";

/**
 * The chosen a-* cases as the earlier run graded them, each naming the run that built its app, or why that run can't give
 * them, every brief's reason included. Nothing is mixed: one brief it can't give refuses them all.
 */
export function reusedCases(results: string, run: string, picked: EvalCase[], model: string | undefined): { cases: Record<string, CaseState> } | { error: string } {
  const wanted = picked.filter(isBaseline);
  if (wanted.length === 0) return { error: "--baseline is for Test A: choose its cases too (--tests A, or a-* in --cases)." };
  const source = loadRun(results, run);
  if ("error" in source) return source;
  const cases: Record<string, CaseState> = {};
  const why: string[] = [];
  for (const c of wanted) {
    const cs = source.cases[c.id];
    if (cs?.status !== "graded" || !cs.grade || !cs.session) {
      why.push(`${c.id}: run ${run} didn't grade it.`);
      continue;
    }
    if (cs.session.model !== model) {
      why.push(`${c.id}: its app was built by ${cs.session.model}, and one model has to build both of a brief's apps. Add --model ${cs.session.model}.`);
      continue;
    }
    try {
      savedSide(c.brief!, c, { from: runDir(results, run) });
    } catch (e) {
      why.push(`${(e as Error).message}.`);
      continue;
    }
    // Its folder is gone with the earlier run, and nothing here may look for one.
    const { workspace: _, ...rest } = cs;
    cases[c.id] = { ...rest, reusedFrom: cs.reusedFrom ?? { run, commit: source.commit, dirty: source.dirty, claudeVersion: source.claudeVersion } };
  }
  return why.length > 0 ? { error: `Run ${run} can't be this run's baseline:\n${why.map((w) => `  ${w}`).join("\n")}` } : { cases };
}
