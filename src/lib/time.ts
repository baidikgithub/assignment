import { DAY_END_MIN, DAY_NAMES, DAY_START_MIN } from "./constants";
import type { Interval, World } from "./types";

export function pad2(n: number): string {
  return n.toString().padStart(2, "0");
}

export function formatTime(min: number): string {
  const h = Math.floor(min / 60);
  const m = min % 60;
  return `${pad2(h)}:${pad2(m)}`;
}

export function formatDay(day: number): string {
  return DAY_NAMES[day] ?? `Day ${day + 1}`;
}

export function formatRange(startMin: number, endMin: number): string {
  return `${formatTime(startMin)}–${formatTime(endMin)}`;
}

export function formatSlot(day: number, startMin: number, endMin: number): string {
  return `${formatDay(day)} ${formatRange(startMin, endMin)}`;
}

export function overlaps(a: Interval, b: Interval): boolean {
  return a.day === b.day && a.startMin < b.endMin && b.startMin < a.endMin;
}

export function intervalOf(day: number, startMin: number, endMin: number): Interval {
  return { day, startMin, endMin };
}

export function workingMinutesPerDay(world: World): number {
  return world.dayEndMin - world.dayStartMin;
}

export function isWithinDay(world: World, startMin: number, endMin: number): boolean {
  return startMin >= world.dayStartMin && endMin <= world.dayEndMin && endMin > startMin;
}

export function clampToDay(world: World, startMin: number, endMin: number): Interval | null {
  const start = Math.max(startMin, world.dayStartMin);
  const end = Math.min(endMin, world.dayEndMin);
  if (end - start <= 0) return null;
  return { day: 0, startMin: start, endMin: end };
}

export function companyStartOnDay(
  world: World,
  companyId: string,
  day: number,
  firstAllowedDay: number,
): number {
  const delay = world.companyArrivalDelayMin[companyId] ?? 0;
  if (day === firstAllowedDay) {
    return Math.min(DAY_END_MIN, world.dayStartMin + delay);
  }
  return world.dayStartMin;
}

export { DAY_START_MIN, DAY_END_MIN };
