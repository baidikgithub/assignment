import type { Company, Interview, Panel, Room, Student, World } from "./types";

export function indexWorld(world: World) {
  const company = new Map<string, Company>();
  const student = new Map<string, Student>();
  const room = new Map<string, Room>();
  const panel = new Map<string, Panel>();
  const interview = new Map<string, Interview>();
  for (const c of world.companies) company.set(c.id, c);
  for (const s of world.students) student.set(s.id, s);
  for (const r of world.rooms) room.set(r.id, r);
  for (const p of world.panels) panel.set(p.id, p);
  for (const i of world.interviews) interview.set(i.id, i);
  return { company, student, room, panel, interview };
}

export function companiesByPriority(world: World): Company[] {
  return world.companies.slice().sort((a, b) => b.priority - a.priority || a.name.localeCompare(b.name));
}

export function cloneWorld(world: World): World {
  return structuredClone(world);
}

export function isLocked(world: World, iv: Interview): boolean {
  if (iv.status !== "scheduled") return false;
  if (iv.day === undefined || iv.endMin === undefined) return false;
  if (iv.day < world.nowDay) return true;
  if (iv.day > world.nowDay) return false;
  return iv.endMin <= world.nowMin || (iv.startMin ?? 0) <= world.nowMin;
}

export function isCompleted(world: World, iv: Interview): boolean {
  if (iv.status !== "scheduled" || iv.day === undefined || iv.endMin === undefined) return false;
  if (iv.day < world.nowDay) return true;
  if (iv.day > world.nowDay) return false;
  return iv.endMin <= world.nowMin;
}
