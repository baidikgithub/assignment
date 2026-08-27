import { Occupancy } from "./occupancy";
import { companiesByPriority, indexWorld, isLocked } from "./lookups";
import { companyStartOnDay, intervalOf, overlaps } from "./time";
import type { Company, CompanyWindow, Interview, World } from "./types";

function pickRooms(roomIds: string[], count: number): string[] {
  const sorted = roomIds.slice().sort((a, b) => a.localeCompare(b, undefined, { numeric: true }));
  if (sorted.length <= count) return sorted;
  let bestStart = 0;
  let bestRun = 1;
  let runStart = 0;
  let run = 1;
  for (let i = 1; i < sorted.length; i++) {
    const prev = Number(sorted[i - 1]!.split("-")[1]);
    const cur = Number(sorted[i]!.split("-")[1]);
    if (cur === prev + 1) {
      run += 1;
      if (run > bestRun) {
        bestRun = run;
        bestStart = runStart;
      }
    } else {
      run = 1;
      runStart = i;
    }
  }
  if (bestRun >= count) return sorted.slice(bestStart, bestStart + count);
  return sorted.slice(0, count);
}

function findBlock(
  world: World,
  roomOcc: Occupancy,
  day: number,
  earliest: number,
  panelCount: number,
  duration: number,
  wantMin: number,
): { startMin: number; endMin: number; roomIds: string[] } | null {
  const step = Math.max(world.slotMin, 15);
  for (let t = earliest; t + duration <= world.dayEndMin; t += step) {
    const scored = world.rooms
      .map((r) => ({
        id: r.id,
        free: roomOcc.freeLengthFrom(r.id, day, t, world.dayEndMin),
      }))
      .filter((r) => r.free >= duration)
      .sort((a, b) => b.free - a.free);

    if (scored.length === 0) continue;
    const use = Math.min(panelCount, scored.length);
    const chosen = pickRooms(
      scored.slice(0, Math.max(use, Math.min(scored.length, use + 3))).map((r) => r.id),
      use,
    );
    const blockLen = Math.min(
      wantMin,
      ...chosen.map((id) => roomOcc.freeLengthFrom(id, day, t, world.dayEndMin)),
    );
    const snapped = Math.floor(blockLen / duration) * duration;
    if (snapped < duration) continue;
    return { startMin: t, endMin: t + snapped, roomIds: chosen };
  }
  return null;
}

export function allocateWindows(world: World, respectExistingBookings = false): CompanyWindow[] {
  const roomOcc = new Occupancy();
  for (const b of world.blackouts) {
    roomOcc.book(b.roomId, b);
  }
  if (respectExistingBookings) {
    for (const iv of world.interviews) {
      if (iv.status !== "scheduled" || iv.day === undefined || iv.startMin === undefined || iv.endMin === undefined || !iv.roomId) {
        continue;
      }
      if (isLocked(world, iv)) {
        roomOcc.book(iv.roomId, intervalOf(iv.day, iv.startMin, iv.endMin));
      }
    }
  }

  const windows: CompanyWindow[] = [];
  let winN = 0;

  for (const company of companiesByPriority(world)) {
    const demand = world.interviews.filter(
      (i) => i.companyId === company.id && i.status !== "cancelled",
    ).length;
    const duration = company.interviewDurationMin;
    const activePanels = world.panels.filter((p) => p.companyId === company.id && p.active);
    if (activePanels.length === 0 || demand === 0) continue;

    let remainingMin = demand * duration;
    const firstDay = company.allowedDays[0] ?? 0;

    for (const day of company.allowedDays) {
      if (remainingMin <= 0) break;
      let cursor = companyStartOnDay(world, company.id, day, firstDay);
      let guard = 0;
      while (remainingMin > 0 && cursor + duration <= world.dayEndMin && guard < 12) {
        guard += 1;
        const wantMin = Math.min(
          world.dayEndMin - cursor,
          Math.ceil(remainingMin / activePanels.length / duration) * duration,
        );
        const block = findBlock(
          world,
          roomOcc,
          day,
          cursor,
          activePanels.length,
          duration,
          Math.max(duration, wantMin),
        );
        if (!block) break;

        const panelIds = activePanels.slice(0, block.roomIds.length).map((p) => p.id);
        winN += 1;
        const window: CompanyWindow = {
          id: `w-${winN}`,
          companyId: company.id,
          day: day,
          startMin: block.startMin,
          endMin: block.endMin,
          roomIds: block.roomIds,
          panelIds,
        };
        windows.push(window);
        const iv = intervalOf(day, block.startMin, block.endMin);
        for (const roomId of block.roomIds) roomOcc.book(roomId, iv);
        remainingMin -= block.roomIds.length * (block.endMin - block.startMin);
        cursor = block.endMin;
      }
    }
  }

  return windows;
}

function windowUsableStart(world: World, company: Company, win: CompanyWindow): number {
  const firstDay = company.allowedDays[0] ?? 0;
  const arrival = companyStartOnDay(world, company.id, win.day, firstDay);
  return Math.max(win.startMin, arrival);
}

function roomHasBlackout(world: World, roomId: string, iv: { day: number; startMin: number; endMin: number }): boolean {
  return world.blackouts.some((b) => b.roomId === roomId && overlaps(b, iv));
}

export function diagnoseUnscheduled(
  world: World,
  interview: Interview,
  occ: Occupancy,
): string {
  const { company, student } = indexWorld(world);
  const c = company.get(interview.companyId);
  const s = student.get(interview.studentId);
  if (!c || !s) return "Missing company or student record.";
  if (s.withdrawn) return "Student withdrew.";

  const wins = world.windows.filter((w) => w.companyId === c.id);
  if (wins.length === 0) {
    return "No room window left after higher-priority companies took the rooms.";
  }

  const duration = c.interviewDurationMin;
  let studentBusy = 0;
  let capacityFull = 0;
  let beforeArrival = 0;
  let blackout = 0;
  let candidates = 0;

  for (const win of wins) {
    const start = windowUsableStart(world, c, win);
    if (start >= win.endMin) {
      beforeArrival += 1;
      continue;
    }
    for (let t = start; t + duration <= win.endMin; t += world.slotMin) {
      const slot = intervalOf(win.day, t, t + duration);
      candidates += 1;
      if (!occ.isFree(s.id, slot)) {
        studentBusy += 1;
        continue;
      }
      let anyPanel = false;
      for (let p = 0; p < win.panelIds.length; p++) {
        const panelId = win.panelIds[p]!;
        const roomId = win.roomIds[p]!;
        const panel = world.panels.find((x) => x.id === panelId);
        if (!panel?.active) continue;
        if (roomHasBlackout(world, roomId, slot)) {
          blackout += 1;
          continue;
        }
        if (!occ.isFree(panelId, slot) || !occ.isFree(roomId, slot)) continue;
        anyPanel = true;
        break;
      }
      if (!anyPanel) capacityFull += 1;
    }
  }

  if (candidates === 0 && beforeArrival > 0) {
    return "Company arrival delay left no usable window on its allocated rooms.";
  }
  if (candidates === 0) {
    return "No room window left after higher-priority companies took the rooms.";
  }
  if (studentBusy === candidates) {
    return "Student has no free overlap with this company's window (oversubscribed).";
  }
  if (blackout > 0 && capacityFull + studentBusy + blackout >= candidates) {
    return "Room blackout removed the only remaining slots for this interview.";
  }
  if (capacityFull > 0) {
    return "Company panel/room capacity is exhausted in its allocated windows.";
  }
  return "No feasible room + panel + student-free slot remains.";
}

function tryPlace(
  world: World,
  interview: Interview,
  occ: Occupancy,
): boolean {
  const { company, student } = indexWorld(world);
  const c = company.get(interview.companyId);
  const s = student.get(interview.studentId);
  if (!c || !s || s.withdrawn) return false;

  const duration = c.interviewDurationMin;
  const wins = world.windows.filter((w) => w.companyId === c.id);

  for (const win of wins) {
    const start = windowUsableStart(world, c, win);
    for (let t = start; t + duration <= win.endMin; t += world.slotMin) {
      const slot = intervalOf(win.day, t, t + duration);
      if (!occ.isFree(s.id, slot)) continue;
      for (let p = 0; p < win.panelIds.length; p++) {
        const panelId = win.panelIds[p]!;
        const roomId = win.roomIds[p]!;
        const panel = world.panels.find((x) => x.id === panelId);
        if (!panel?.active) continue;
        if (roomHasBlackout(world, roomId, slot)) continue;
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
  }
  return false;
}

export function seedOccupancy(world: World, onlyLocked = false): Occupancy {
  const occ = new Occupancy();
  for (const b of world.blackouts) occ.book(b.roomId, b);
  for (const iv of world.interviews) {
    if (iv.status !== "scheduled") continue;
    if (onlyLocked && !isLocked(world, iv)) continue;
    if (iv.day === undefined || iv.startMin === undefined || iv.endMin === undefined) continue;
    if (!iv.studentId || !iv.roomId || !iv.panelId) continue;
    const slot = intervalOf(iv.day, iv.startMin, iv.endMin);
    occ.book(iv.studentId, slot);
    occ.book(iv.roomId, slot);
    occ.book(iv.panelId, slot);
  }
  return occ;
}

function studentConstraintScore(world: World, studentId: string, exceptCompany: string): number {
  const s = world.students.find((x) => x.id === studentId);
  if (!s) return 0;
  return s.shortlistedCompanyIds.filter((id) => {
    if (id === exceptCompany) return false;
    const c = world.companies.find((x) => x.id === id);
    return (c?.priority ?? 0) >= 0;
  }).length;
}

export function fillSchedule(world: World, opts?: { onlyUnlocked?: boolean }): void {
  const occ = seedOccupancy(world, Boolean(opts?.onlyUnlocked));
  const { student, company } = indexWorld(world);

  for (const c of companiesByPriority(world)) {
    const pending = world.interviews.filter((iv) => {
      if (iv.companyId !== c.id) return false;
      if (iv.status === "cancelled") return false;
      if (opts?.onlyUnlocked && isLocked(world, iv)) return false;
      return iv.status !== "scheduled";
    });

    pending.sort((a, b) => {
      const sa = student.get(a.studentId);
      const sb = student.get(b.studentId);
      const ca = studentConstraintScore(world, a.studentId, c.id);
      const cb = studentConstraintScore(world, b.studentId, c.id);
      if (cb !== ca) return cb - ca;
      return (sb?.cgpa ?? 0) - (sa?.cgpa ?? 0);
    });

    for (const iv of pending) {
      const s = student.get(iv.studentId);
      if (s?.withdrawn) {
        iv.status = "cancelled";
        iv.unscheduledReason = "Student withdrew.";
        clearSlot(iv);
        continue;
      }
      const placed = tryPlace(world, iv, occ);
      if (!placed) {
        iv.status = "unscheduled";
        clearSlot(iv);
        iv.unscheduledReason = diagnoseUnscheduled(world, iv, occ);
      }
    }
  }
}

export function clearSlot(iv: Interview): void {
  iv.day = undefined;
  iv.startMin = undefined;
  iv.endMin = undefined;
  iv.roomId = undefined;
  iv.panelId = undefined;
}

export function buildInitialSchedule(world: World): World {
  const next = structuredClone(world);
  for (const iv of next.interviews) {
    if (iv.status === "cancelled") continue;
    iv.status = "unscheduled";
    clearSlot(iv);
    iv.unscheduledReason = undefined;
  }
  next.windows = allocateWindows(next);
  fillSchedule(next);
  return next;
}

export function rebuildUnlocked(world: World): World {
  const next = structuredClone(world);
  for (const iv of next.interviews) {
    if (iv.status === "cancelled") continue;
    if (isLocked(next, iv)) continue;
    iv.status = "unscheduled";
    clearSlot(iv);
    iv.unscheduledReason = undefined;
  }
  next.windows = allocateWindows(next, true);
  fillSchedule(next, { onlyUnlocked: true });
  return next;
}
