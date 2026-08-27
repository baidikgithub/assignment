# Placement Control

Take-home for **Mirai Labs — Software Developer Intern**. A placement-week operations console: realistic data, a feasible interview schedule, stability-first replans, and a coordinator UI built for a bad day.

```bash
npm install
npm run dev
```

Open [http://localhost:3000](http://localhost:3000). Generate is deterministic — seed `42` is the default defense week.

## What you are looking at

Placement week at a large engineering college: **35 companies, 800 students, 4 days, 20 rooms**. Students sit on overlapping shortlists. Companies have CGPA cutoffs, panel counts, and different interview lengths. On the day, companies arrive late, panels vanish, rooms die, and students walk out with an offer.

The coordinator used a whiteboard. This replaces it.

| Piece | Where |
| --- | --- |
| Dataset generator | `src/lib/generator.ts` |
| Feasible scheduler | `src/lib/scheduler.ts` |
| Disruption + replan | `src/lib/replan.ts` |
| Metrics + clash audit | `src/lib/metrics.ts`, `src/lib/conflicts.ts` |
| Coordinator console | `src/components/Dashboard.tsx` |

## What a good schedule means

Reported on the dashboard, every run:

| Metric | Intent |
| --- | --- |
| **Scheduled %** | Primary objective — place as many shortlisted interviews as room-hours allow |
| **Hard clashes** | Must stay 0. A student, room, or panel in two places is a failed board |
| **Scheduled % by tier** | Super-dream / dream companies get the student’s calendar first |
| **Room utilisation** | Are the 20 rooms earning their keep? |
| **Avg gap between a student’s interviews** | Waiting-time proxy; not optimised at the cost of clashes |
| **Unscheduled, with reasons** | Infeasibility is a first-class output |
| **Replan churn %** | Interviews touched / previously scheduled. This is the stability score |

A perfect 100% is usually impossible: demand exceeds 20 rooms × 4 × 9 hours once mass recruiters are in the mix, and top students are on too many lists. The system is allowed to leave interviews unscheduled. It is **not** allowed to hide that.

## Constraint priority — who bends what

Hard constraints **never** auto-bend:

1. No student in two places
2. No room double-booked
3. No panel double-booked
4. Past / in-progress interviews are locked to the clock

When the board is infeasible, leftover interviews are listed with a reason (no window after higher-priority room allocation, student oversubscribed, panel capacity gone, arrival delay ate the morning, room blackout).

The **coordinator** decides what bends, not the algorithm:

- Extend the day, add a room, or drop a company’s overflow — human call
- **Stable replan** (default): touch only broken interviews and fill holes
- **Aggressive replan**: rebuild all *future* unlocked interviews if the coordinator accepts the churn

The product rule: *moving 200 appointments to fix a 2-hour delay is technically valid and operationally a disaster.* Default is the small patch.

## How the scheduler works

1. **Generate a real-shaped week.** CGPA is mixed, CSE is over-represented, Day-1 prestige companies shortlist the top of the pile, mass recruiters shortlist hundreds, and the busiest students land on many overlapping lists.
2. **Allocate company windows, prestige first.** Google does not scatter across random rooms. It gets a contiguous room-block for the hours it actually needs; leftover afternoon rooms go to volume recruiters. This matches how a placement cell already thinks.
3. **Fill students company-by-company by priority.** A Google slot is written onto the student calendar before TCS tries to claim the same hour. Inside a company, oversubscribed students are packed first.
4. **Diagnose leftovers.** If a slot cannot be found, write down why.

## How replan works

| Disruption | Stable repair |
| --- | --- |
| Company *N* hours late | Only that company’s first-day morning breaks. Shift *them*. Everyone else stays unless they were already on a now-invalid slot |
| Panel drop | Re-place that panel’s future interviews onto remaining panels in the same company window |
| Student withdraw | Cancel their future interviews, free the chairs, pull waitlist students into the holes. No revenge reshuffle |
| Room unavailable | Same time, different room first (student’s watch does not change). Only then slide inside the company window |
| Defense inject | Biggest Day-1 recruiter 3h late + one panel down + 15 withdrawals, then replan |

Every replan returns a **diff**: what moved, what could not be kept, who was filled, and who must be told (student, company, room staff, coordinator).

The **Now** slider locks the past. You can set “it’s 11:40 on Day 1” and prove a replan will not unpick interviews that already happened.

## Live defense

1. Leave seed at `42` (or say the seed out loud if you change it).
2. Walk the KPIs: scheduled %, zero clashes, tier bars, unscheduled reasons.
3. Set the clock to mid Day 1 if you want to show locking.
4. Click **Inject scenario and replan**.
5. Open the diff. Defend churn: stable mode refused to rebuild the rest of campus to save one recruiter.
6. If they ask “can you do better?”, switch to **Aggressive** and run **Replan current board**. Compare churn. That *is* the product decision.

## Dataset realism (what we modelled)

- Super-dream / dream on Day 1, mass recruiters spanning Day 1–2, core and startups later
- High CGPA + CSE → many overlapping shortlists
- Mass recruiters: 15-minute interviews, 4–5 panels, 90–180 calls
- 20 rooms across two floors; companies prefer consecutive rooms on one floor
- Some students get zero calls. That is placement week.

Regenerate with another seed if they want to see the shape hold under a different roll.
