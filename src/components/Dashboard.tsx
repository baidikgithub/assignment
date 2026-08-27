"use client";

import { useEffect, useMemo, useState, type ReactNode } from "react";
import { DAY_NAMES, TIER_COLOR, TIER_LABEL } from "@/lib/constants";
import {
  applyAndReplan,
  applyDisruption,
  createSession,
  defenseHint,
  replan,
  setClock,
} from "@/lib/engine";
import { datasetSummary } from "@/lib/generator";
import { interviewLabel, studentById } from "@/lib/format";
import { companyLoad } from "@/lib/metrics";
import { formatTime } from "@/lib/time";
import type { CompanyTier, Disruption, ReplanMode, Session } from "@/lib/types";
import { DiffModal } from "./DiffModal";
import { Timeline } from "./Timeline";

const TIERS: CompanyTier[] = ["super_dream", "dream", "mass", "core", "startup"];

export function Dashboard() {
  const [session, setSession] = useState<Session | null>(null);
  const [seed, setSeed] = useState(42);
  const [mode, setMode] = useState<ReplanMode>("stable");
  const [viewDay, setViewDay] = useState(0);
  const [query, setQuery] = useState("");
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [showDiff, setShowDiff] = useState(false);
  const [tab, setTab] = useState<"disrupt" | "unscheduled" | "companies">("disrupt");
  const [busy, setBusy] = useState(false);

  const [lateCompany, setLateCompany] = useState("");
  const [lateHours, setLateHours] = useState(2);
  const [panelCompany, setPanelCompany] = useState("");
  const [panelId, setPanelId] = useState("");
  const [withdrawId, setWithdrawId] = useState("");
  const [roomId, setRoomId] = useState("");
  const [roomDay, setRoomDay] = useState(0);
  const [roomFrom, setRoomFrom] = useState(12 * 60);
  const [roomTo, setRoomTo] = useState(18 * 60);

  useEffect(() => {
    const next = createSession(seed);
    setSession(next);
    setLateCompany(next.world.companies[0]?.id ?? "");
    setPanelCompany(next.world.companies[0]?.id ?? "");
    setPanelId(next.world.panels[0]?.id ?? "");
    setRoomId(next.world.rooms[0]?.id ?? "");
    setWithdrawId(next.world.students[0]?.id ?? "");
  }, [seed]);

  const summary = useMemo(() => (session ? datasetSummary(session.world) : null), [session]);
  const critical = session?.conflicts.filter((c) => c.severity === "critical") ?? [];
  const selected = session?.world.interviews.find((i) => i.id === selectedId) ?? null;
  const hint = session ? defenseHint(session) : "";

  function run<T>(fn: () => T) {
    setBusy(true);
    requestAnimationFrame(() => {
      fn();
      setBusy(false);
    });
  }

  if (!session || !summary) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center gap-4 bg-[var(--ios-bg)]">
        <div className="ios-spinner" />
        <div className="text-[17px] font-semibold">Placement</div>
        <div className="text-[15px] text-[var(--ios-secondary)]">Building this week’s board…</div>
      </div>
    );
  }

  const { world, metrics } = session;
  const dirty = critical.length > 0;

  const inject = (d: Disruption, andReplan: boolean) => {
    run(() => {
      const next = andReplan ? applyAndReplan(session, d, mode) : applyDisruption(session, d);
      setSession(next);
      if (andReplan && next.lastDiff) setShowDiff(true);
    });
  };

  return (
    <div className="min-h-screen bg-[var(--ios-bg)]">
      <header className="ios-blur sticky top-0 z-30 border-b border-[var(--ios-separator)]">
        <div className="mx-auto flex max-w-[1600px] items-center justify-between gap-3 px-4 py-2.5 md:px-6">
          <div className="text-[13px] font-semibold tracking-tight text-[var(--ios-secondary)]">Mirai Labs</div>
          <div className="ios-seg min-w-[220px]">
            <button type="button" className={mode === "stable" ? "is-on" : ""} onClick={() => setMode("stable")}>
              Stable
            </button>
            <button
              type="button"
              className={mode === "aggressive" ? "is-on" : ""}
              onClick={() => setMode("aggressive")}
            >
              Aggressive
            </button>
          </div>
        </div>
      </header>

      <main className="mx-auto flex max-w-[1600px] flex-col gap-5 px-4 py-5 md:px-6">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <h1 className="text-[34px] font-bold leading-none tracking-tight">Placement</h1>
            <p className="mt-2 text-[15px] text-[var(--ios-secondary)]">
              {world.collegeName} · {summary.students} students · {summary.companies} companies ·{" "}
              {summary.interviews} interviews
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <label className="flex items-center gap-2 rounded-[12px] bg-white px-3 py-2 text-[15px] shadow-[var(--ios-shadow)]">
              Seed
              <input
                type="number"
                value={seed}
                onChange={(e) => setSeed(Number(e.target.value) || 42)}
                className="w-16 bg-transparent tabular outline-none"
              />
            </label>
            <button
              type="button"
              onClick={() => run(() => setSession(createSession(seed)))}
              className="ios-btn ios-btn-tinted"
            >
              Regenerate
            </button>
          </div>
        </div>

        <section className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
          <Kpi
            label="Scheduled"
            value={`${metrics.scheduledPct}%`}
            sub={`${metrics.scheduled}/${metrics.scheduled + metrics.unscheduled} active`}
            tone="ok"
          />
          <Kpi
            label="Hard clashes"
            value={String(metrics.studentClashes + metrics.roomClashes + metrics.panelClashes)}
            sub={`student ${metrics.studentClashes} · room ${metrics.roomClashes} · panel ${metrics.panelClashes}`}
            tone={
              metrics.studentClashes + metrics.roomClashes + metrics.panelClashes > 0 ? "danger" : "default"
            }
          />
          <Kpi label="Room use" value={`${metrics.roomUtilizationPct}%`} sub="20 rooms × 4 × 9h" />
          <Kpi
            label="Unscheduled"
            value={String(metrics.unscheduled)}
            sub={`${metrics.cancelled} cancelled`}
            tone={metrics.unscheduled > 0 ? "warn" : "default"}
          />
          <Kpi
            label="Replan churn"
            value={session.lastDiff ? `${session.lastDiff.churn.churnPct}%` : "—"}
            sub={session.lastDiff ? `${session.lastDiff.churn.interviewsTouched} touched` : "No replan yet"}
          />
        </section>

        <section className="ios-card p-4">
          <div className="mb-3 text-[13px] font-medium text-[var(--ios-secondary)]">Filled by company tier</div>
          <div className="grid gap-3 md:grid-cols-5">
            {TIERS.map((tier) => {
              const t = metrics.byTier[tier];
              return (
                <div key={tier}>
                  <div className="flex items-center justify-between text-[13px]">
                    <span>{TIER_LABEL[tier]}</span>
                    <span className="tabular text-[var(--ios-secondary)]">{t.pct}%</span>
                  </div>
                  <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-[var(--ios-fill)]">
                    <div
                      className="h-full rounded-full"
                      style={{ width: `${t.pct}%`, background: TIER_COLOR[tier] }}
                    />
                  </div>
                  <div className="mt-1 text-[12px] tabular text-[var(--ios-secondary)]">
                    {t.scheduled}/{t.total}
                  </div>
                </div>
              );
            })}
          </div>
        </section>

        <section className="ios-card flex flex-wrap items-center gap-3 px-4 py-3">
          <div className="text-[13px] font-medium text-[var(--ios-secondary)]">Now</div>
          <select
            value={world.nowDay}
            onChange={(e) => {
              const day = Number(e.target.value);
              setSession(setClock(session, day, world.nowMin));
              setViewDay(day);
            }}
            className="ios-field w-auto"
          >
            {DAY_NAMES.map((d, i) => (
              <option key={d} value={i}>
                {d}
              </option>
            ))}
          </select>
          <input
            type="range"
            min={world.dayStartMin}
            max={world.dayEndMin}
            step={5}
            value={world.nowMin}
            onChange={(e) => setSession(setClock(session, world.nowDay, Number(e.target.value)))}
            className="ios-slider min-w-[200px] flex-1"
          />
          <div className="text-[17px] font-semibold tabular">{formatTime(world.nowMin)}</div>
          <div className="text-[13px] text-[var(--ios-secondary)]">Past interviews stay locked.</div>
        </section>

        {dirty && (
          <div className="rounded-[14px] bg-[#ff3b30] px-4 py-3 text-white shadow-[var(--ios-shadow)]">
            <div className="text-[15px] font-semibold">
              Board is dirty — {critical.length} hard conflicts
            </div>
            <div className="mt-1 text-[13px] text-white/90">
              Replan before students walk into the wrong room.
            </div>
            <div className="mt-2 grid gap-1 text-[12px] text-white/85 md:grid-cols-2">
              {critical.slice(0, 6).map((c) => (
                <div key={c.id}>
                  {c.title} — {c.detail}
                </div>
              ))}
            </div>
          </div>
        )}

        <div className="grid min-h-[640px] gap-4 xl:grid-cols-[360px_1fr]">
          <aside className="flex min-h-0 flex-col gap-3">
            <div className="ios-seg">
              {(
                [
                  ["disrupt", "Disrupt"],
                  ["unscheduled", "Left over"],
                  ["companies", "Companies"],
                ] as const
              ).map(([id, label]) => (
                <button key={id} type="button" className={tab === id ? "is-on" : ""} onClick={() => setTab(id)}>
                  {label}
                </button>
              ))}
            </div>

            <div className="ios-card min-h-0 flex-1 overflow-auto p-4">
              {tab === "disrupt" && (
                <div className="space-y-5">
                  <div>
                    <div className="text-[17px] font-semibold">Live defense</div>
                    <p className="mt-1 text-[13px] text-[var(--ios-secondary)]">{hint}</p>
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => inject({ type: "defense_scenario" }, true)}
                      className="ios-btn ios-btn-blue mt-3 w-full disabled:opacity-40"
                    >
                      Inject scenario and replan
                    </button>
                  </div>

                  <Field label="Company arrives late">
                    <select value={lateCompany} onChange={(e) => setLateCompany(e.target.value)} className="ios-field">
                      {world.companies.map((c) => (
                        <option key={c.id} value={c.id}>
                          {c.name}
                        </option>
                      ))}
                    </select>
                    <input
                      type="number"
                      min={1}
                      max={6}
                      value={lateHours}
                      onChange={(e) => setLateHours(Number(e.target.value))}
                      className="ios-field"
                    />
                    <Dual
                      onInject={() => inject({ type: "company_late", companyId: lateCompany, hours: lateHours }, false)}
                      onGo={() => inject({ type: "company_late", companyId: lateCompany, hours: lateHours }, true)}
                    />
                  </Field>

                  <Field label="Panel drops">
                    <select
                      value={panelCompany}
                      onChange={(e) => {
                        setPanelCompany(e.target.value);
                        const first = world.panels.find((p) => p.companyId === e.target.value && p.active);
                        if (first) setPanelId(first.id);
                      }}
                      className="ios-field"
                    >
                      {world.companies.map((c) => (
                        <option key={c.id} value={c.id}>
                          {c.name}
                        </option>
                      ))}
                    </select>
                    <select value={panelId} onChange={(e) => setPanelId(e.target.value)} className="ios-field">
                      {world.panels
                        .filter((p) => p.companyId === panelCompany)
                        .map((p) => (
                          <option key={p.id} value={p.id}>
                            {p.name} {p.active ? "" : "(already down)"}
                          </option>
                        ))}
                    </select>
                    <Dual
                      onInject={() => inject({ type: "panel_drop", companyId: panelCompany, panelId }, false)}
                      onGo={() => inject({ type: "panel_drop", companyId: panelCompany, panelId }, true)}
                    />
                  </Field>

                  <Field label="Student withdraws">
                    <input
                      list="student-list"
                      value={withdrawId}
                      onChange={(e) => setWithdrawId(e.target.value)}
                      placeholder="Student id"
                      className="ios-field"
                    />
                    <datalist id="student-list">
                      {world.students.slice(0, 800).map((s) => (
                        <option key={s.id} value={s.id}>
                          {s.name} · {s.branch} · {s.cgpa}
                        </option>
                      ))}
                    </datalist>
                    <StudentPicker world={world} onPick={setWithdrawId} />
                    <Dual
                      onInject={() =>
                        inject({ type: "student_withdraw", studentId: resolveStudentId(world, withdrawId) }, false)
                      }
                      onGo={() =>
                        inject({ type: "student_withdraw", studentId: resolveStudentId(world, withdrawId) }, true)
                      }
                    />
                  </Field>

                  <Field label="Room unavailable">
                    <select value={roomId} onChange={(e) => setRoomId(e.target.value)} className="ios-field">
                      {world.rooms.map((r) => (
                        <option key={r.id} value={r.id}>
                          {r.name}
                        </option>
                      ))}
                    </select>
                    <select value={roomDay} onChange={(e) => setRoomDay(Number(e.target.value))} className="ios-field">
                      {DAY_NAMES.map((d, i) => (
                        <option key={d} value={i}>
                          {d}
                        </option>
                      ))}
                    </select>
                    <div className="grid grid-cols-2 gap-2">
                      <TimeInput value={roomFrom} onChange={setRoomFrom} />
                      <TimeInput value={roomTo} onChange={setRoomTo} />
                    </div>
                    <Dual
                      onInject={() =>
                        inject(
                          { type: "room_unavailable", roomId, day: roomDay, startMin: roomFrom, endMin: roomTo },
                          false,
                        )
                      }
                      onGo={() =>
                        inject(
                          { type: "room_unavailable", roomId, day: roomDay, startMin: roomFrom, endMin: roomTo },
                          true,
                        )
                      }
                    />
                  </Field>

                  <button
                    type="button"
                    disabled={busy}
                    onClick={() =>
                      run(() => {
                        const next = replan(session, null, mode);
                        setSession(next);
                        if (next.lastDiff) setShowDiff(true);
                      })
                    }
                    className="ios-btn ios-btn-orange w-full disabled:opacity-40"
                  >
                    Replan current board
                  </button>
                  {session.lastDiff && (
                    <button
                      type="button"
                      onClick={() => setShowDiff(true)}
                      className="w-full text-center text-[15px] text-[var(--ios-blue)]"
                    >
                      Open last change summary
                    </button>
                  )}
                </div>
              )}

              {tab === "unscheduled" && (
                <div className="space-y-3">
                  <p className="text-[13px] text-[var(--ios-secondary)]">
                    Nothing fails silently. Each leftover interview has a reason.
                  </p>
                  <div className="ios-grouped">
                    {metrics.unscheduledByReason.map((r, i) => (
                      <div
                        key={r.reason}
                        className={`px-4 py-3 ${i < metrics.unscheduledByReason.length - 1 ? "ios-hairline" : ""}`}
                      >
                        <div className="text-[15px]">{r.reason}</div>
                        <div className="text-[13px] tabular text-[var(--ios-secondary)]">{r.count} interviews</div>
                      </div>
                    ))}
                  </div>
                  <div className="ios-grouped">
                    {world.interviews
                      .filter((iv) => iv.status === "unscheduled")
                      .slice(0, 40)
                      .map((iv, i, arr) => (
                        <button
                          key={iv.id}
                          type="button"
                          onClick={() => setSelectedId(iv.id)}
                          className={`block w-full px-4 py-3 text-left ${i < arr.length - 1 ? "ios-hairline" : ""}`}
                        >
                          <div className="text-[15px] font-medium">{interviewLabel(world, iv)}</div>
                          <div className="text-[13px] text-[var(--ios-secondary)]">{iv.unscheduledReason}</div>
                        </button>
                      ))}
                  </div>
                </div>
              )}

              {tab === "companies" && (
                <div className="ios-grouped">
                  {world.companies.map((c, i) => {
                    const load = companyLoad(world, c.id);
                    return (
                      <div
                        key={c.id}
                        className={`px-4 py-3 ${i < world.companies.length - 1 ? "ios-hairline" : ""}`}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <div className="text-[15px] font-medium">{c.name}</div>
                          <span className="text-[12px]" style={{ color: TIER_COLOR[c.tier] }}>
                            {TIER_LABEL[c.tier]}
                          </span>
                        </div>
                        <div className="mt-0.5 text-[12px] tabular text-[var(--ios-secondary)]">
                          {load.scheduled}/{load.total} scheduled · {c.panelCount} panels · {c.interviewDurationMin}m
                          · cutoff {c.cgpaCutoff}
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </aside>

          <div className="flex min-h-0 flex-col gap-3">
            <div className="flex flex-wrap items-center gap-2">
              <div className="ios-seg">
                {DAY_NAMES.map((d, i) => (
                  <button key={d} type="button" className={viewDay === i ? "is-on" : ""} onClick={() => setViewDay(i)}>
                    {d.replace("Day ", "D")}
                  </button>
                ))}
              </div>
              <div className="relative min-w-[200px] flex-1">
                <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-[15px] text-[var(--ios-gray)]">
                  ⌕
                </span>
                <input
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder="Search"
                  className="ios-search"
                />
              </div>
            </div>
            <Timeline
              world={world}
              viewDay={viewDay}
              query={query}
              selectedId={selectedId}
              onSelect={setSelectedId}
            />
            {selected && (
              <div className="ios-card px-4 py-3">
                <div className="text-[17px] font-semibold">{interviewLabel(world, selected)}</div>
                <div className="mt-1 text-[15px] text-[var(--ios-secondary)]">
                  {selected.status === "scheduled"
                    ? `${DAY_NAMES[selected.day ?? 0]} ${formatTime(selected.startMin ?? 0)}–${formatTime(selected.endMin ?? 0)} · ${world.rooms.find((r) => r.id === selected.roomId)?.name} · ${world.panels.find((p) => p.id === selected.panelId)?.name}`
                    : `${selected.status} — ${selected.unscheduledReason ?? ""}`}
                </div>
                {studentById(world, selected.studentId) && (
                  <div className="mt-1 text-[13px] text-[var(--ios-secondary)]">
                    {studentById(world, selected.studentId)!.branch} · CGPA{" "}
                    {studentById(world, selected.studentId)!.cgpa} ·{" "}
                    {studentById(world, selected.studentId)!.shortlistedCompanyIds.length} shortlists
                  </div>
                )}
              </div>
            )}
          </div>
        </div>

        <footer className="pb-8 text-[13px] text-[var(--ios-secondary)]">
          A good schedule maximises placed interviews without clashes, protects Day-1 companies, and keeps replan
          churn low. Hard constraints never auto-bend.
        </footer>
      </main>

      {showDiff && session.lastDiff && (
        <DiffModal world={world} diff={session.lastDiff} onClose={() => setShowDiff(false)} />
      )}
    </div>
  );
}

function Kpi({
  label,
  value,
  sub,
  tone = "default",
}: {
  label: string;
  value: string;
  sub: string;
  tone?: "ok" | "warn" | "danger" | "default";
}) {
  const color =
    tone === "danger"
      ? "text-[var(--ios-red)]"
      : tone === "warn"
        ? "text-[var(--ios-orange)]"
        : tone === "ok"
          ? "text-[var(--ios-green)]"
          : "text-black";
  return (
    <div className="ios-card px-4 py-3">
      <div className="text-[13px] text-[var(--ios-secondary)]">{label}</div>
      <div className={`mt-1 text-[28px] font-bold tabular tracking-tight ${color}`}>{value}</div>
      <div className="mt-1 text-[12px] text-[var(--ios-secondary)]">{sub}</div>
    </div>
  );
}

function resolveStudentId(world: Session["world"], raw: string): string {
  const exact = world.students.find((s) => s.id === raw || s.name === raw);
  if (exact) return exact.id;
  const fuzzy = world.students.find((s) => s.name.toLowerCase() === raw.trim().toLowerCase());
  return fuzzy?.id ?? raw;
}

function Field({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="space-y-2">
      <div className="ios-section-label px-0">{label}</div>
      {children}
    </div>
  );
}

function Dual({ onInject, onGo }: { onInject: () => void; onGo: () => void }) {
  return (
    <div className="grid grid-cols-2 gap-2">
      <button type="button" onClick={onInject} className="ios-btn text-[13px]">
        Inject only
      </button>
      <button type="button" onClick={onGo} className="ios-btn ios-btn-tinted text-[13px]">
        Inject + replan
      </button>
    </div>
  );
}

function TimeInput({ value, onChange }: { value: number; onChange: (n: number) => void }) {
  const h = Math.floor(value / 60);
  const m = value % 60;
  return (
    <input
      type="time"
      value={`${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}`}
      onChange={(e) => {
        const [hh, mm] = e.target.value.split(":").map(Number);
        onChange((hh ?? 0) * 60 + (mm ?? 0));
      }}
      className="ios-field"
    />
  );
}

function StudentPicker({
  world,
  onPick,
}: {
  world: Session["world"];
  onPick: (id: string) => void;
}) {
  const [q, setQ] = useState("");
  const hits = world.students
    .filter((s) => {
      if (!q.trim()) return false;
      return s.name.toLowerCase().includes(q.toLowerCase()) || s.id.includes(q);
    })
    .slice(0, 6);
  return (
    <div>
      <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Type a student name" className="ios-field" />
      {hits.length > 0 && (
        <div className="ios-grouped mt-2">
          {hits.map((s, i) => (
            <button
              key={s.id}
              type="button"
              onClick={() => {
                onPick(s.id);
                setQ(s.name);
              }}
              className={`block w-full px-3 py-2 text-left text-[13px] ${i < hits.length - 1 ? "ios-hairline" : ""}`}
            >
              {s.name} · {s.id} · {s.shortlistedCompanyIds.length} shortlists
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
