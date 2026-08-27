import { detectConflicts } from "./conflicts";
import { generateWorld } from "./generator";
import { computeMetrics } from "./metrics";
import { applyDisruptionOnly, describeDefense, replanWorld } from "./replan";
import { buildInitialSchedule } from "./scheduler";
import type { Disruption, ReplanMode, Session } from "./types";

export function createSession(seed = 42): Session {
  const generated = generateWorld(seed);
  const world = buildInitialSchedule(generated);
  return {
    world,
    metrics: computeMetrics(world),
    conflicts: detectConflicts(world),
    lastDiff: null,
    history: [],
  };
}

function wrap(world: Session["world"], lastDiff: Session["lastDiff"], history: Session["history"]): Session {
  return {
    world,
    metrics: computeMetrics(world),
    conflicts: detectConflicts(world),
    lastDiff,
    history,
  };
}

export function applyDisruption(session: Session, disruption: Disruption): Session {
  const world = applyDisruptionOnly(session.world, disruption);
  return wrap(world, session.lastDiff, session.history);
}

export function replan(session: Session, disruption: Disruption | null, mode: ReplanMode): Session {
  const { world, diff } = replanWorld(session.world, disruption, mode);
  return wrap(world, diff, [diff, ...session.history].slice(0, 12));
}

export function applyAndReplan(session: Session, disruption: Disruption, mode: ReplanMode): Session {
  return replan(session, disruption, mode);
}

export function setClock(session: Session, nowDay: number, nowMin: number): Session {
  const world = { ...session.world, nowDay, nowMin };
  return wrap(world, session.lastDiff, session.history);
}

export function defenseHint(session: Session): string {
  return describeDefense(session.world);
}

export { generateWorld };
