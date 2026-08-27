import { detectConflicts } from "./conflicts";
import { companyById, disruptionTitle, interviewLabel, studentById } from "./format";
import { cloneWorld, indexWorld, isLocked } from "./lookups";
import { Occupancy } from "./occupancy";
import { clearSlot, rebuildUnlocked, seedOccupancy } from "./scheduler";
import { formatSlot, intervalOf, overlaps } from "./time";
import type {
  Disruption,
  Interview,
  Move,
  Notification,
  ReplanDiff,
  ReplanMode,
  SlotRef,
  World,
} from "./types";

function slotRef(iv: Interview): SlotRef {
  return {
    day: iv.day ?? -1,
    startMin: iv.startMin ?? -1,
    endMin: iv.endMin ?? -1,
    roomId: iv.roomId,
    panelId: iv.panelId,
  };
}

function sameSlot(a: SlotRef, b: SlotRef): boolean {
  return (
    a.day === b.day &&
    a.startMin === b.startMin &&
    a.endMin === b.endMin &&
    a.roomId === b.roomId &&
    a.panelId === b.panelId
  );
}

function snapshotSlots(world: World): Map<string, { iv: Interview; slot: SlotRef; status: Interview["status"] }> {
  const map = new Map<string, { iv: Interview; slot: SlotRef; status: Interview["status"] }>();
  for (const iv of world.interviews) {
    map.set(iv.id, { iv: { ...iv }, slot: slotRef(iv), status: iv.status });
  }
  return map;
}

function isBroken(world: World, iv: Interview): boolean {
  if (iv.status !== "scheduled") return false;
  if (iv.day === undefined || iv.startMin === undefined || iv.endMin === undefined) return true;
  if (!iv.roomId || !iv.panelId) return true;
  const { student, panel, company } = indexWorld(world);
  if (student.get(iv.studentId)?.withdrawn) return true;
  if (!panel.get(iv.panelId)?.active) return true;
  const slot = intervalOf(iv.day, iv.startMin, iv.endMin);
  if (world.blackouts.some((b) => b.roomId === iv.roomId && overlaps(b, slot))) return true;
  const c = company.get(iv.companyId);
  const firstDay = c?.allowedDays[0] ?? 0;
  const delay = world.companyArrivalDelayMin[iv.companyId] ?? 0;
  if (c && iv.day === firstDay && iv.startMin < world.dayStartMin + delay) return true;
  return false;
}

function tryPlaceExactOrNearby(
  world: World,
  interview: Interview,
  occ: Occupancy,
  prefer: SlotRef | null,
): boolean {
  const { company, student } = indexWorld(world);
  const c = company.get(interview.companyId);
  const s = student.get(interview.studentId);
  if (!c || !s || s.withdrawn) return false;
  const duration = c.interviewDurationMin;
  const wins = world.windows.filter((w) => w.companyId === c.id);
  const firstDay = c.allowedDays[0] ?? 0;

  const candidates: { day: number; startMin: number; score: number }[] = [];
  for (const win of wins) {
    const arrival = win.day === firstDay ? world.dayStartMin + (world.companyArrivalDelayMin[c.id] ?? 0) : world.dayStartMin;
    const start = Math.max(win.startMin, arrival);
    for (let t = start; t + duration <= win.endMin; t += world.slotMin) {
      let score = 40;
      if (prefer && prefer.day === win.day) {
        score -= Math.abs(t - prefer.startMin) / 15;
        if (t === prefer.startMin) score -= 20;
      }
      candidates.push({ day: win.day, startMin: t, score });
    }
  }
  candidates.sort((a, b) => a.score - b.score);

  for (const cand of candidates) {
    const slot = intervalOf(cand.day, cand.startMin, cand.startMin + duration);
    if (!occ.isFree(s.id, slot)) continue;
    const win = wins.find(
      (w) => w.day === cand.day && w.startMin <= cand.startMin && w.endMin >= cand.startMin + duration,
    );
    if (!win) continue;
    const order = win.panelIds.map((panelId, idx) => ({ panelId, roomId: win.roomIds[idx]! }));
    if (prefer?.roomId) {
      order.sort((a, b) => Number(b.roomId === prefer.roomId) - Number(a.roomId === prefer.roomId));
    }
    for (const { panelId, roomId } of order) {
      const p = world.panels.find((x) => x.id === panelId);
      if (!p?.active) continue;
      if (world.blackouts.some((b) => b.roomId === roomId && overlaps(b, slot))) continue;
      if (!occ.isFree(panelId, slot) || !occ.isFree(roomId, slot)) continue;
      interview.status = "scheduled";
      interview.day = slot.day;
      interview.startMin = slot.startMin;
      interview.endMin = slot.endMin;
      interview.roomId = roomId;
      interview.panelId = panelId;
      interview.unscheduledReason = undefined;
      occ.book(s.id, slot);
      occ.book(panelId, slot);
      occ.book(roomId, slot);
      return true;
    }
  }
  return false;
}

function applyStructural(world: World, disruption: Disruption): string[] {
  const notes: string[] = [];
  switch (disruption.type) {
    case "company_late": {
      const prev = world.companyArrivalDelayMin[disruption.companyId] ?? 0;
      world.companyArrivalDelayMin[disruption.companyId] = prev + disruption.hours * 60;
      const company = companyById(world, disruption.companyId);
      notes.push(
        `${company?.name ?? disruption.companyId} first-day start moved by ${disruption.hours}h. Other companies stay put.`,
      );
      break;
    }
    case "panel_drop": {
      const panel = world.panels.find((p) => p.id === disruption.panelId);
      if (panel) panel.active = false;
      notes.push(`${panel?.name ?? "Panel"} taken offline. Remaining panels keep their rooms.`);
      break;
    }
    case "student_withdraw": {
      const student = studentById(world, disruption.studentId);
      if (student) {
        student.withdrawn = true;
        student.withdrawReason = disruption.reason ?? "Offer / personal withdrawal";
      }
      notes.push(
        `${student?.name ?? disruption.studentId} withdrawn. Their future slots are released; we try to fill holes, not reshuffle.`,
      );
      break;
    }
    case "room_unavailable": {
      world.blackouts.push({
        roomId: disruption.roomId,
        day: disruption.day,
        startMin: disruption.startMin,
        endMin: disruption.endMin,
        reason: disruption.reason ?? "Room unavailable",
      });
      const room = world.rooms.find((r) => r.id === disruption.roomId);
      notes.push(
        `${room?.name ?? disruption.roomId} blacked out. Same-time room swap is tried first so students keep their clocks.`,
      );
      break;
    }
    case "defense_scenario":
      break;
  }
  return notes;
}

function expandDefense(world: World): Disruption[] {
  const day1 = world.companies.filter((c) => c.allowedDays.includes(0));
  const biggest = day1
    .slice()
    .sort(
      (a, b) =>
        world.interviews.filter((i) => i.companyId === b.id).length -
        world.interviews.filter((i) => i.companyId === a.id).length,
    )[0];
  const panel = world.panels.find((p) => p.companyId === biggest?.id && p.active);
  const withdraw = world.interviews
    .filter((iv) => iv.status === "scheduled" && iv.day === world.nowDay && !isLocked(world, iv))
    .map((iv) => iv.studentId)
    .filter((id, idx, arr) => arr.indexOf(id) === idx)
    .slice(0, 15);

  const events: Disruption[] = [];
  if (biggest) {
    events.push({ type: "company_late", companyId: biggest.id, hours: 3 });
    if (panel) events.push({ type: "panel_drop", companyId: biggest.id, panelId: panel.id });
  }
  for (const studentId of withdraw) {
    events.push({ type: "student_withdraw", studentId, reason: "Offer received mid-day" });
  }
  return events;
}

function notifyFor(
  world: World,
  diff: Pick<ReplanDiff, "moved" | "cancelled" | "newlyUnscheduled" | "newlyScheduled">,
): Notification[] {
  const { company, student, room } = indexWorld(world);
  const out: Notification[] = [];
  const seen = new Set<string>();
  const add = (n: Notification) => {
    const key = `${n.audience}:${n.whoId}:${n.message}`;
    if (seen.has(key)) return;
    seen.add(key);
    out.push(n);
  };

  for (const m of diff.moved) {
    const s = student.get(m.studentId);
    const c = company.get(m.companyId);
    add({
      audience: "student",
      whoId: m.studentId,
      whoLabel: s?.name ?? m.studentId,
      message: `${c?.name ?? "Company"} moved to ${formatSlot(m.to.day, m.to.startMin, m.to.endMin)} ${m.to.roomId ? room.get(m.to.roomId)?.name ?? "" : ""}`.trim(),
    });
    add({
      audience: "company",
      whoId: m.companyId,
      whoLabel: c?.name ?? m.companyId,
      message: `${s?.name ?? "Student"} moved to ${formatSlot(m.to.day, m.to.startMin, m.to.endMin)}`,
    });
    if (m.from.roomId !== m.to.roomId && m.to.roomId) {
      add({
        audience: "room_staff",
        whoId: m.to.roomId,
        whoLabel: room.get(m.to.roomId)?.name ?? m.to.roomId,
        message: `Host ${c?.shortName ?? "company"} / ${s?.name ?? "student"} at ${formatSlot(m.to.day, m.to.startMin, m.to.endMin)}`,
      });
    }
  }
  for (const x of diff.cancelled) {
    const iv = world.interviews.find((i) => i.id === x.interviewId);
    if (!iv) continue;
    add({
      audience: "student",
      whoId: iv.studentId,
      whoLabel: student.get(iv.studentId)?.name ?? iv.studentId,
      message: `Interview with ${company.get(iv.companyId)?.name ?? "company"} cancelled — ${x.reason}`,
    });
    add({
      audience: "company",
      whoId: iv.companyId,
      whoLabel: company.get(iv.companyId)?.name ?? iv.companyId,
      message: `${student.get(iv.studentId)?.name ?? "Student"} cancelled — ${x.reason}`,
    });
  }
  for (const x of diff.newlyUnscheduled) {
    const iv = world.interviews.find((i) => i.id === x.interviewId);
    if (!iv) continue;
    add({
      audience: "student",
      whoId: iv.studentId,
      whoLabel: student.get(iv.studentId)?.name ?? iv.studentId,
      message: `Could not keep ${company.get(iv.companyId)?.name ?? "company"} — ${x.reason}`,
    });
    add({
      audience: "company",
      whoId: iv.companyId,
      whoLabel: company.get(iv.companyId)?.name ?? iv.companyId,
      message: `Could not place ${student.get(iv.studentId)?.name ?? "student"} — ${x.reason}`,
    });
  }
  for (const x of diff.newlyScheduled) {
    const iv = world.interviews.find((i) => i.id === x.interviewId);
    if (!iv) continue;
    add({
      audience: "student",
      whoId: iv.studentId,
      whoLabel: student.get(iv.studentId)?.name ?? iv.studentId,
      message: `New slot: ${company.get(iv.companyId)?.name ?? "company"} ${formatSlot(x.day, x.startMin, iv.endMin ?? x.startMin)}`,
    });
  }
  return out;
}

function buildDiff(
  before: World,
  after: World,
  disruption: Disruption,
  mode: ReplanMode,
  notes: string[],
): ReplanDiff {
  const prev = snapshotSlots(before);
  const moved: Move[] = [];
  const cancelled: ReplanDiff["cancelled"] = [];
  const newlyUnscheduled: ReplanDiff["newlyUnscheduled"] = [];
  const newlyScheduled: ReplanDiff["newlyScheduled"] = [];

  let lockedCount = 0;
  let unlockedCount = 0;
  for (const iv of before.interviews) {
    if (isLocked(before, iv)) lockedCount += 1;
    else unlockedCount += 1;
  }

  for (const iv of after.interviews) {
    const old = prev.get(iv.id);
    if (!old) continue;
    if (old.status === "scheduled" && iv.status === "scheduled") {
      const nextSlot = slotRef(iv);
      if (!sameSlot(old.slot, nextSlot)) {
        moved.push({
          interviewId: iv.id,
          studentId: iv.studentId,
          companyId: iv.companyId,
          from: old.slot,
          to: nextSlot,
        });
      }
    } else if (old.status !== "cancelled" && iv.status === "cancelled") {
      cancelled.push({ interviewId: iv.id, reason: iv.unscheduledReason ?? "Cancelled" });
    } else if (old.status === "scheduled" && iv.status === "unscheduled") {
      newlyUnscheduled.push({
        interviewId: iv.id,
        reason: iv.unscheduledReason ?? "Could not re-place after disruption",
      });
    } else if (old.status !== "scheduled" && iv.status === "scheduled") {
      newlyScheduled.push({
        interviewId: iv.id,
        roomId: iv.roomId ?? "",
        day: iv.day ?? 0,
        startMin: iv.startMin ?? 0,
      });
    }
  }

  const interviewsTouched =
    moved.length + cancelled.length + newlyUnscheduled.length + newlyScheduled.length;
  const denom = Math.max(1, before.interviews.filter((i) => i.status === "scheduled").length);
  const notifications = notifyFor(after, { moved, cancelled, newlyUnscheduled, newlyScheduled });
  notifications.unshift({
    audience: "coordinator",
    whoId: "coordinator",
    whoLabel: "Placement Cell",
    message: `${disruptionTitle(after, disruption)} — ${moved.length} moved, ${newlyUnscheduled.length} dropped, ${newlyScheduled.length} filled, ${cancelled.length} cancelled.`,
  });

  return {
    id: `diff-${Date.now()}`,
    at: new Date().toISOString(),
    mode,
    disruption,
    summary: `${disruptionTitle(after, disruption)}. Touched ${interviewsTouched} interviews (${Math.round((interviewsTouched / denom) * 1000) / 10}% of the previous schedule).`,
    notes,
    moved,
    cancelled,
    newlyUnscheduled,
    newlyScheduled,
    notifications,
    churn: {
      lockedCount,
      unlockedCount,
      interviewsTouched,
      movedCount: moved.length,
      cancelledCount: cancelled.length,
      newlyUnscheduledCount: newlyUnscheduled.length,
      newlyScheduledCount: newlyScheduled.length,
      churnPct: Math.round((interviewsTouched / denom) * 1000) / 10,
    },
  };
}

function stableRepair(world: World): void {
  const occ = seedOccupancy(world);
  const broken = world.interviews.filter((iv) => isBroken(world, iv) && !isLocked(world, iv));

  for (const iv of broken) {
    if (iv.day !== undefined && iv.startMin !== undefined && iv.endMin !== undefined) {
      const slot = intervalOf(iv.day, iv.startMin, iv.endMin);
      occ.release(iv.studentId, slot);
      if (iv.roomId) occ.release(iv.roomId, slot);
      if (iv.panelId) occ.release(iv.panelId, slot);
    }
    const prefer = slotRef(iv);
    clearSlot(iv);
    iv.status = "unscheduled";
    const placed = tryPlaceExactOrNearby(world, iv, occ, prefer.day >= 0 ? prefer : null);
    if (!placed) {
      iv.status = "unscheduled";
      iv.unscheduledReason =
        "Could not re-place without moving unrelated interviews (stable replan).";
    }
  }

  for (const iv of world.interviews) {
    const s = world.students.find((x) => x.id === iv.studentId);
    if (s?.withdrawn && iv.status !== "cancelled" && !isLocked(world, iv)) {
      if (iv.status === "scheduled" && iv.day !== undefined && iv.startMin !== undefined && iv.endMin !== undefined) {
        const slot = intervalOf(iv.day, iv.startMin, iv.endMin);
        occ.release(iv.studentId, slot);
        if (iv.roomId) occ.release(iv.roomId, slot);
        if (iv.panelId) occ.release(iv.panelId, slot);
      }
      iv.status = "cancelled";
      iv.unscheduledReason = "Student withdrew.";
      clearSlot(iv);
    }
  }

  const holes = world.interviews.filter((iv) => iv.status === "unscheduled");
  holes.sort((a, b) => {
    const pa = companyById(world, a.companyId)?.priority ?? 0;
    const pb = companyById(world, b.companyId)?.priority ?? 0;
    return pb - pa;
  });
  for (const iv of holes) {
    const s = world.students.find((x) => x.id === iv.studentId);
    if (s?.withdrawn) continue;
    tryPlaceExactOrNearby(world, iv, occ, null);
  }
}

export function applyDisruptionOnly(world: World, disruption: Disruption): World {
  const next = cloneWorld(world);
  if (disruption.type === "defense_scenario") {
    for (const event of expandDefense(next)) applyStructural(next, event);
  } else {
    applyStructural(next, disruption);
  }
  return next;
}

export function replanWorld(
  world: World,
  disruption: Disruption | null,
  mode: ReplanMode,
): { world: World; diff: ReplanDiff } {
  const before = cloneWorld(world);
  let next = cloneWorld(world);
  const notes: string[] = [];
  const applied: Disruption = disruption ?? {
    type: "company_late",
    companyId: next.companies[0]!.id,
    hours: 0,
  };

  if (disruption) {
    if (disruption.type === "defense_scenario") {
      const events = expandDefense(next);
      const biggest = events.find((e) => e.type === "company_late");
      const withdrawals = events.filter((e) => e.type === "student_withdraw").length;
      notes.push(
        `Defense inject: biggest Day-1 recruiter 3h late, one panel dropped, ${withdrawals} students withdrew.`,
      );
      if (biggest && biggest.type === "company_late") {
        notes.push(`Target company: ${companyById(next, biggest.companyId)?.name}.`);
      }
      for (const event of events) notes.push(...applyStructural(next, event));
    } else {
      notes.push(...applyStructural(next, disruption));
    }
  } else {
    notes.push("Replan of the current dirty board — no new disruption.");
  }

  if (mode === "aggressive") {
    notes.push(
      "Aggressive mode: future unlocked interviews were rebuilt. Past and in-progress interviews stayed locked.",
    );
    next = rebuildUnlocked(next);
  } else {
    notes.push(
      "Stable mode: only broken interviews and empty holes were touched. Unrelated appointments were frozen.",
    );
    stableRepair(next);
  }

  const remaining = detectConflicts(next).filter((c) => c.severity === "critical");
  if (remaining.length > 0) {
    notes.push(
      `${remaining.length} critical issues remain. The system refused to break student/room/panel uniqueness to fix them.`,
    );
  }

  const diff = buildDiff(before, next, applied, mode, notes);
  return { world: next, diff };
}

export function describeDefense(world: World): string {
  const events = expandDefense(cloneWorld(world));
  const late = events.find((e) => e.type === "company_late");
  const name =
    late && late.type === "company_late"
      ? companyById(world, late.companyId)?.name ?? "Day-1 recruiter"
      : "Day-1 recruiter";
  const n = events.filter((e) => e.type === "student_withdraw").length;
  return `${name} 3h late + 1 panel dropped + ${n} withdrawals`;
}

export function affectedLabel(world: World, interviewId: string): string {
  const iv = world.interviews.find((i) => i.id === interviewId);
  return iv ? interviewLabel(world, iv) : interviewId;
}
