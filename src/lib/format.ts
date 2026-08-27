import { TIER_LABEL } from "./constants";
import type { Company, CompanyTier, Disruption, Interview, Student, World } from "./types";
import { formatSlot } from "./time";

export function companyById(world: World, id: string): Company | undefined {
  return world.companies.find((c) => c.id === id);
}

export function studentById(world: World, id: string): Student | undefined {
  return world.students.find((s) => s.id === id);
}

export function interviewLabel(world: World, interview: Interview): string {
  const student = studentById(world, interview.studentId)?.name ?? interview.studentId;
  const company = companyById(world, interview.companyId)?.shortName ?? interview.companyId;
  return `${student} × ${company}`;
}

export function tierLabel(tier: CompanyTier): string {
  return TIER_LABEL[tier];
}

export function disruptionTitle(world: World, d: Disruption): string {
  switch (d.type) {
    case "company_late":
      return `${companyById(world, d.companyId)?.name ?? d.companyId} arrived ${d.hours}h late`;
    case "panel_drop":
      return `${world.panels.find((p) => p.id === d.panelId)?.name ?? "Panel"} dropped`;
    case "student_withdraw":
      return `${studentById(world, d.studentId)?.name ?? d.studentId} withdrew`;
    case "room_unavailable":
      return `${world.rooms.find((r) => r.id === d.roomId)?.name ?? d.roomId} unavailable`;
    case "defense_scenario":
      return "Live defense scenario";
  }
}

export function interviewSlotText(iv: Interview): string {
  if (iv.status !== "scheduled" || iv.day === undefined || iv.startMin === undefined || iv.endMin === undefined) {
    return "—";
  }
  return formatSlot(iv.day, iv.startMin, iv.endMin);
}
