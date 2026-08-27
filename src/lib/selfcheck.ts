import { applyAndReplan, createSession } from "./engine";

export function selfcheck(seed = 42) {
  const session = createSession(seed);
  const { metrics, world } = session;
  const clashes = metrics.studentClashes + metrics.roomClashes + metrics.panelClashes;
  const after = applyAndReplan(session, { type: "defense_scenario" }, "stable");
  const afterClashes =
    after.metrics.studentClashes + after.metrics.roomClashes + after.metrics.panelClashes;

  return {
    seed: world.seed,
    companies: world.companies.length,
    students: world.students.length,
    interviews: world.interviews.length,
    scheduledPct: metrics.scheduledPct,
    clashes,
    unscheduled: metrics.unscheduled,
    defenseChurnPct: after.lastDiff?.churn.churnPct ?? null,
    defenseTouched: after.lastDiff?.churn.interviewsTouched ?? null,
    afterClashes,
    ok: clashes === 0 && afterClashes === 0,
  };
}
