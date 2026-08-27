import { pairClashes } from "./occupancy";
import type { CompanyTier, Interview, ScheduleMetrics, TierStats, World } from "./types";

function scheduledOf(world: World): Interview[] {
  return world.interviews.filter(
    (iv) =>
      iv.status === "scheduled" &&
      iv.day !== undefined &&
      iv.startMin !== undefined &&
      iv.endMin !== undefined,
  );
}

export function computeMetrics(world: World): ScheduleMetrics {
  const scheduled = scheduledOf(world);
  const unscheduled = world.interviews.filter((iv) => iv.status === "unscheduled");
  const cancelled = world.interviews.filter((iv) => iv.status === "cancelled");
  const active = world.interviews.filter((iv) => iv.status !== "cancelled");

  const studentClashes = pairClashes(
    scheduled.map((iv) => ({
      key: iv.studentId,
      day: iv.day!,
      startMin: iv.startMin!,
      endMin: iv.endMin!,
      id: iv.id,
    })),
  );
  const roomClashes = pairClashes(
    scheduled.map((iv) => ({
      key: iv.roomId ?? "none",
      day: iv.day!,
      startMin: iv.startMin!,
      endMin: iv.endMin!,
      id: iv.id,
    })),
  );
  const panelClashes = pairClashes(
    scheduled.map((iv) => ({
      key: iv.panelId ?? "none",
      day: iv.day!,
      startMin: iv.startMin!,
      endMin: iv.endMin!,
      id: iv.id,
    })),
  );

  const roomMinutesAvailable =
    world.rooms.length * world.days * (world.dayEndMin - world.dayStartMin);
  const roomMinutesUsed = scheduled.reduce((sum, iv) => sum + (iv.endMin! - iv.startMin!), 0);

  const activePanels = world.panels.filter((p) => p.active);
  const panelMinutesAvailable =
    activePanels.length * world.days * (world.dayEndMin - world.dayStartMin);
  const panelMinutesUsed = roomMinutesUsed;

  const gaps: number[] = [];
  const firstDelays: number[] = [];
  const byStudent = new Map<string, Interview[]>();
  for (const iv of scheduled) {
    const list = byStudent.get(iv.studentId) ?? [];
    list.push(iv);
    byStudent.set(iv.studentId, list);
  }
  for (const list of byStudent.values()) {
    const byDay = new Map<number, Interview[]>();
    for (const iv of list) {
      const dayList = byDay.get(iv.day!) ?? [];
      dayList.push(iv);
      byDay.set(iv.day!, dayList);
    }
    for (const dayList of byDay.values()) {
      dayList.sort((a, b) => a.startMin! - b.startMin!);
      firstDelays.push(dayList[0]!.startMin! - world.dayStartMin);
      for (let i = 1; i < dayList.length; i++) {
        gaps.push(dayList[i]!.startMin! - dayList[i - 1]!.endMin!);
      }
    }
  }

  const reasonMap = new Map<string, number>();
  for (const iv of unscheduled) {
    const reason = iv.unscheduledReason ?? "Unknown";
    reasonMap.set(reason, (reasonMap.get(reason) ?? 0) + 1);
  }
  const unscheduledByReason = [...reasonMap.entries()]
    .map(([reason, count]) => ({ reason, count }))
    .sort((a, b) => b.count - a.count);

  const tiers: CompanyTier[] = ["super_dream", "dream", "mass", "core", "startup"];
  const byTier = {} as Record<CompanyTier, TierStats>;
  for (const tier of tiers) {
    const ids = new Set(world.companies.filter((c) => c.tier === tier).map((c) => c.id));
    const total = active.filter((iv) => ids.has(iv.companyId)).length;
    const done = scheduled.filter((iv) => ids.has(iv.companyId)).length;
    byTier[tier] = { scheduled: done, total, pct: total ? Math.round((done / total) * 1000) / 10 : 0 };
  }

  const studentsWithZeroInterviews = world.students.filter((s) => s.shortlistedCompanyIds.length === 0).length;
  const oversubscribedStudents = world.students.filter((s) => s.shortlistedCompanyIds.length >= 8).length;

  return {
    totalInterviews: world.interviews.length,
    scheduled: scheduled.length,
    unscheduled: unscheduled.length,
    cancelled: cancelled.length,
    scheduledPct: active.length ? Math.round((scheduled.length / active.length) * 1000) / 10 : 0,
    activeDemandPct: world.interviews.length
      ? Math.round((scheduled.length / world.interviews.length) * 1000) / 10
      : 0,
    studentClashes,
    roomClashes,
    panelClashes,
    roomUtilizationPct: roomMinutesAvailable
      ? Math.round((roomMinutesUsed / roomMinutesAvailable) * 1000) / 10
      : 0,
    panelUtilizationPct: panelMinutesAvailable
      ? Math.round((panelMinutesUsed / panelMinutesAvailable) * 1000) / 10
      : 0,
    avgStudentGapMin: gaps.length
      ? Math.round(gaps.reduce((a, b) => a + b, 0) / gaps.length)
      : 0,
    avgFirstInterviewDelayMin: firstDelays.length
      ? Math.round(firstDelays.reduce((a, b) => a + b, 0) / firstDelays.length)
      : 0,
    unscheduledByReason,
    byTier,
    studentsWithZeroInterviews,
    oversubscribedStudents,
  };
}

export function companyLoad(world: World, companyId: string) {
  const list = world.interviews.filter((iv) => iv.companyId === companyId);
  return {
    total: list.length,
    scheduled: list.filter((iv) => iv.status === "scheduled").length,
    unscheduled: list.filter((iv) => iv.status === "unscheduled").length,
    cancelled: list.filter((iv) => iv.status === "cancelled").length,
  };
}
