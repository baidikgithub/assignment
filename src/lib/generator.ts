import {
  BRANCHES,
  BRANCH_WEIGHTS,
  COMPANY_BLUEPRINTS,
  DAY_COUNT,
  DAY_END_MIN,
  DAY_START_MIN,
  FIRST_NAMES,
  LAST_NAMES,
  ROOM_COUNT,
  SLOT_MIN,
  STUDENT_COUNT,
} from "./constants";
import { createRng, pick, pickIndex } from "./rng";
import type { Company, Interview, Panel, Room, Student, World } from "./types";

function sampleCgpa(rng: () => number): number {
  const u = rng();
  let raw: number;
  if (u < 0.08) raw = 9.0 + rng() * 0.8;
  else if (u < 0.22) raw = 8.5 + rng() * 0.5;
  else if (u < 0.5) raw = 7.5 + rng() * 1.0;
  else if (u < 0.82) raw = 6.5 + rng() * 1.0;
  else raw = 6.0 + rng() * 0.5;
  return Math.round(raw * 100) / 100;
}

function sampleBranch(rng: () => number): string {
  const weights = BRANCHES.map((b) => BRANCH_WEIGHTS[b]);
  return BRANCHES[pickIndex(rng, weights)]!;
}

function makeStudents(rng: () => number): Student[] {
  const used = new Set<string>();
  const students: Student[] = [];
  let i = 0;
  while (students.length < STUDENT_COUNT) {
    i += 1;
    const name = `${pick(rng, FIRST_NAMES)} ${pick(rng, LAST_NAMES)}`;
    const key = name.toLowerCase();
    if (used.has(key)) continue;
    used.add(key);
    students.push({
      id: `s-${students.length + 1}`,
      name,
      cgpa: sampleCgpa(rng),
      branch: sampleBranch(rng),
      shortlistedCompanyIds: [],
      withdrawn: false,
    });
    if (i > STUDENT_COUNT * 8) break;
  }
  return students;
}

function shortlistScore(
  rng: () => number,
  student: Student,
  company: Company,
): number {
  let score = student.cgpa;
  if (company.preferredBranches.includes(student.branch)) score += 0.85;
  if (student.branch === "CSE" && (company.tier === "super_dream" || company.tier === "dream" || company.tier === "startup")) {
    score += 0.35;
  }
  // Resume / interview-call noise — top students still dominate.
  score += rng() * 0.45;
  return score;
}

function assignShortlists(rng: () => number, companies: Company[], students: Student[]): Interview[] {
  const interviews: Interview[] = [];
  let n = 0;

  for (const company of companies) {
    const eligible = students.filter((s) => s.cgpa + 1e-9 >= company.cgpaCutoff);
    const ranked = eligible
      .map((s) => ({ s, score: shortlistScore(rng, s, company) }))
      .sort((a, b) => b.score - a.score);

    const take = ranked.slice(0, Math.min(company.targetShortlist, ranked.length));
    for (const { s } of take) {
      s.shortlistedCompanyIds.push(company.id);
      n += 1;
      interviews.push({
        id: `iv-${n}`,
        studentId: s.id,
        companyId: company.id,
        status: "unscheduled",
      });
    }
  }

  return interviews;
}

function makeRooms(): Room[] {
  return Array.from({ length: ROOM_COUNT }, (_, i) => {
    const n = i + 1;
    const floor = n <= 10 ? 1 : 2;
    return {
      id: `r-${n}`,
      name: `R-${n.toString().padStart(2, "0")}`,
      floor,
      block: floor === 1 ? "A" : "B",
    };
  });
}

export function generateWorld(seed = 42): World {
  const rng = createRng(seed);
  const companies: Company[] = COMPANY_BLUEPRINTS.map((bp) => ({
    id: `c-${bp.slug}`,
    name: bp.name,
    shortName: bp.shortName,
    tier: bp.tier,
    priority: bp.priority,
    cgpaCutoff: bp.cgpaCutoff,
    interviewDurationMin: bp.interviewDurationMin,
    panelCount: bp.panelCount,
    allowedDays: [...bp.allowedDays],
    targetShortlist: bp.targetShortlist,
    preferredBranches: [...bp.preferredBranches],
  }));

  const panels: Panel[] = companies.flatMap((c) =>
    Array.from({ length: c.panelCount }, (_, i) => ({
      id: `p-${c.id}-${i + 1}`,
      companyId: c.id,
      name: `${c.shortName} P${i + 1}`,
      active: true,
    })),
  );

  const students = makeStudents(rng);
  const interviews = assignShortlists(rng, companies, students);

  return {
    seed,
    collegeName: "Mirai Institute of Technology",
    days: DAY_COUNT,
    dayStartMin: DAY_START_MIN,
    dayEndMin: DAY_END_MIN,
    slotMin: SLOT_MIN,
    companies,
    panels,
    students,
    rooms: makeRooms(),
    interviews,
    windows: [],
    blackouts: [],
    companyArrivalDelayMin: {},
    nowDay: 0,
    nowMin: DAY_START_MIN,
  };
}

export function datasetSummary(world: World) {
  const shortlistCounts = world.students.map((s) => s.shortlistedCompanyIds.length);
  const avg = shortlistCounts.reduce((a, b) => a + b, 0) / shortlistCounts.length;
  const max = Math.max(...shortlistCounts);
  const zero = shortlistCounts.filter((n) => n === 0).length;
  const top = world.students
    .slice()
    .sort((a, b) => b.shortlistedCompanyIds.length - a.shortlistedCompanyIds.length)
    .slice(0, 5)
    .map((s) => ({
      name: s.name,
      cgpa: s.cgpa,
      branch: s.branch,
      shortlists: s.shortlistedCompanyIds.length,
    }));

  return {
    companies: world.companies.length,
    students: world.students.length,
    rooms: world.rooms.length,
    interviews: world.interviews.length,
    avgShortlists: Math.round(avg * 10) / 10,
    maxShortlists: max,
    studentsWithZero: zero,
    busiestStudents: top,
  };
}
