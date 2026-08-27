export type CompanyTier =
  | "super_dream"
  | "dream"
  | "mass"
  | "core"
  | "startup";

export type InterviewStatus = "scheduled" | "unscheduled" | "cancelled";

export type ReplanMode = "stable" | "aggressive";

export interface Company {
  id: string;
  name: string;
  shortName: string;
  tier: CompanyTier;
  /** Higher fills student calendars first. */
  priority: number;
  cgpaCutoff: number;
  interviewDurationMin: number;
  panelCount: number;
  allowedDays: number[];
  targetShortlist: number;
  preferredBranches: string[];
}

export interface Panel {
  id: string;
  companyId: string;
  name: string;
  active: boolean;
}

export interface Student {
  id: string;
  name: string;
  cgpa: number;
  branch: string;
  shortlistedCompanyIds: string[];
  withdrawn: boolean;
  withdrawReason?: string;
}

export interface Room {
  id: string;
  name: string;
  floor: number;
  block: string;
}

export interface Interval {
  day: number;
  startMin: number;
  endMin: number;
}

export interface RoomBlackout extends Interval {
  roomId: string;
  reason: string;
}

export interface CompanyWindow {
  id: string;
  companyId: string;
  day: number;
  startMin: number;
  endMin: number;
  roomIds: string[];
  panelIds: string[];
}

export interface Interview {
  id: string;
  studentId: string;
  companyId: string;
  status: InterviewStatus;
  day?: number;
  startMin?: number;
  endMin?: number;
  roomId?: string;
  panelId?: string;
  unscheduledReason?: string;
}

export interface World {
  seed: number;
  collegeName: string;
  days: number;
  dayStartMin: number;
  dayEndMin: number;
  slotMin: number;
  companies: Company[];
  panels: Panel[];
  students: Student[];
  rooms: Room[];
  interviews: Interview[];
  windows: CompanyWindow[];
  blackouts: RoomBlackout[];
  /** Extra minutes after 09:00 before a company can start on its first allowed day. */
  companyArrivalDelayMin: Record<string, number>;
  nowDay: number;
  nowMin: number;
}

export type Disruption =
  | { type: "company_late"; companyId: string; hours: number }
  | { type: "panel_drop"; companyId: string; panelId: string }
  | { type: "student_withdraw"; studentId: string; reason?: string }
  | {
      type: "room_unavailable";
      roomId: string;
      day: number;
      startMin: number;
      endMin: number;
      reason?: string;
    }
  | { type: "defense_scenario" };

export interface Conflict {
  id: string;
  severity: "critical" | "warning";
  kind: string;
  title: string;
  detail: string;
  interviewIds: string[];
}

export interface SlotRef {
  day: number;
  startMin: number;
  endMin: number;
  roomId?: string;
  panelId?: string;
}

export interface Move {
  interviewId: string;
  studentId: string;
  companyId: string;
  from: SlotRef;
  to: SlotRef;
}

export interface Notification {
  audience: "student" | "company" | "room_staff" | "coordinator";
  whoId: string;
  whoLabel: string;
  message: string;
}

export interface ReplanDiff {
  id: string;
  at: string;
  mode: ReplanMode;
  disruption: Disruption;
  summary: string;
  notes: string[];
  moved: Move[];
  cancelled: { interviewId: string; reason: string }[];
  newlyUnscheduled: { interviewId: string; reason: string }[];
  newlyScheduled: { interviewId: string; roomId: string; day: number; startMin: number }[];
  notifications: Notification[];
  churn: {
    lockedCount: number;
    unlockedCount: number;
    interviewsTouched: number;
    movedCount: number;
    cancelledCount: number;
    newlyUnscheduledCount: number;
    newlyScheduledCount: number;
    churnPct: number;
  };
}

export interface TierStats {
  scheduled: number;
  total: number;
  pct: number;
}

export interface ScheduleMetrics {
  totalInterviews: number;
  scheduled: number;
  unscheduled: number;
  cancelled: number;
  scheduledPct: number;
  activeDemandPct: number;
  studentClashes: number;
  roomClashes: number;
  panelClashes: number;
  roomUtilizationPct: number;
  panelUtilizationPct: number;
  avgStudentGapMin: number;
  avgFirstInterviewDelayMin: number;
  unscheduledByReason: { reason: string; count: number }[];
  byTier: Record<CompanyTier, TierStats>;
  studentsWithZeroInterviews: number;
  oversubscribedStudents: number;
}

export interface Session {
  world: World;
  metrics: ScheduleMetrics;
  conflicts: Conflict[];
  lastDiff: ReplanDiff | null;
  history: ReplanDiff[];
}
