import { overlaps } from "./time";
import { indexWorld } from "./lookups";
import type { Conflict, Interview, World } from "./types";

function scheduled(world: World): Interview[] {
  return world.interviews.filter(
    (iv) =>
      iv.status === "scheduled" &&
      iv.day !== undefined &&
      iv.startMin !== undefined &&
      iv.endMin !== undefined &&
      iv.roomId &&
      iv.panelId,
  );
}

export function detectConflicts(world: World): Conflict[] {
  const { company, student, room, panel } = indexWorld(world);
  const list = scheduled(world);
  const conflicts: Conflict[] = [];
  let n = 0;
  const push = (c: Omit<Conflict, "id">) => {
    n += 1;
    conflicts.push({ id: `cf-${n}`, ...c });
  };

  const clash = (
    kind: string,
    title: string,
    getKey: (iv: Interview) => string,
  ) => {
    const groups = new Map<string, Interview[]>();
    for (const iv of list) {
      const key = getKey(iv);
      const arr = groups.get(key) ?? [];
      arr.push(iv);
      groups.set(key, arr);
    }
    for (const [key, items] of groups) {
      items.sort((a, b) => a.day! - b.day! || a.startMin! - b.startMin!);
      for (let i = 0; i < items.length; i++) {
        for (let j = i + 1; j < items.length; j++) {
          const a = items[i]!;
          const b = items[j]!;
          if (b.day !== a.day || b.startMin! >= a.endMin!) break;
          if (!overlaps(a as Required<Interview>, b as Required<Interview>)) continue;
          push({
            severity: "critical",
            kind,
            title,
            detail: `${key} double-booked.`,
            interviewIds: [a.id, b.id],
          });
        }
      }
    }
  };

  clash("student_clash", "Student in two places", (iv) => student.get(iv.studentId)?.name ?? iv.studentId);
  clash("room_clash", "Room double-booked", (iv) => room.get(iv.roomId!)?.name ?? iv.roomId!);
  clash("panel_clash", "Panel double-booked", (iv) => panel.get(iv.panelId!)?.name ?? iv.panelId!);

  for (const iv of list) {
    const s = student.get(iv.studentId);
    const p = panel.get(iv.panelId!);
    const c = company.get(iv.companyId);
    const firstDay = c?.allowedDays[0] ?? 0;
    const delay = world.companyArrivalDelayMin[iv.companyId] ?? 0;

    if (s?.withdrawn) {
      push({
        severity: "critical",
        kind: "student_withdrawn",
        title: `${s.name} still has interviews after withdrawing`,
        detail: `${c?.name ?? iv.companyId} is still holding a slot.`,
        interviewIds: [iv.id],
      });
    }
    if (p && !p.active) {
      push({
        severity: "critical",
        kind: "panel_inactive",
        title: `${p.name} dropped but is still booked`,
        detail: "This interview sits on an inactive panel.",
        interviewIds: [iv.id],
      });
    }
    if (
      iv.roomId &&
      world.blackouts.some(
        (b) =>
          b.roomId === iv.roomId &&
          overlaps(b, { day: iv.day!, startMin: iv.startMin!, endMin: iv.endMin! }),
      )
    ) {
      push({
        severity: "critical",
        kind: "room_blackout",
        title: `${room.get(iv.roomId)?.name ?? iv.roomId} is unavailable`,
        detail: "Scheduled interview overlaps a room blackout.",
        interviewIds: [iv.id],
      });
    }
    if (c && iv.day === firstDay && delay > 0 && iv.startMin! < world.dayStartMin + delay) {
      push({
        severity: "critical",
        kind: "company_not_arrived",
        title: `${c.name} has not arrived yet`,
        detail: `Interview starts before the delayed arrival (${delay / 60}h late).`,
        interviewIds: [iv.id],
      });
    }
  }

  const unscheduled = world.interviews.filter((iv) => iv.status === "unscheduled").length;
  if (unscheduled > 0) {
    push({
      severity: "warning",
      kind: "capacity",
      title: `${unscheduled} interviews could not be placed`,
      detail: "Open the unscheduled list for per-interview reasons. Hard constraints were not broken.",
      interviewIds: [],
    });
  }

  return conflicts;
}
