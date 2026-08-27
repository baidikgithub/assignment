"use client";

import type { ReactNode } from "react";
import { affectedLabel } from "@/lib/replan";
import { formatSlot } from "@/lib/time";
import type { ReplanDiff, World } from "@/lib/types";

interface Props {
  world: World;
  diff: ReplanDiff;
  onClose: () => void;
}

export function DiffModal({ world, diff, onClose }: Props) {
  return (
    <div className="ios-sheet-backdrop fixed inset-0 z-50 flex items-end justify-center p-0 sm:items-center sm:p-6">
      <button type="button" aria-label="Dismiss" className="absolute inset-0" onClick={onClose} />
      <div className="relative flex max-h-[92vh] w-full max-w-[640px] flex-col overflow-hidden rounded-t-[20px] bg-white shadow-[0_-8px_40px_rgba(0,0,0,0.18)] sm:rounded-[20px]">
        <div className="flex justify-center pt-2 sm:hidden">
          <div className="h-1.5 w-9 rounded-full bg-[var(--ios-fill-2)]" />
        </div>
        <div className="flex items-start justify-between px-5 pb-3 pt-3">
          <button type="button" onClick={onClose} className="text-[17px] font-normal text-[var(--ios-blue)]">
            Close
          </button>
          <button type="button" onClick={onClose} className="text-[17px] font-semibold text-[var(--ios-blue)]">
            Done
          </button>
        </div>
        <div className="px-5 pb-3">
          <div className="text-[13px] font-medium text-[var(--ios-secondary)]">Replan summary</div>
          <h2 className="mt-1 text-[22px] font-bold leading-tight tracking-tight">{diff.summary}</h2>
          <div className="mt-3 grid grid-cols-3 gap-2">
            <Stat label="Moved" value={diff.churn.movedCount} />
            <Stat label="Dropped" value={diff.churn.newlyUnscheduledCount} tone="danger" />
            <Stat label="Filled" value={diff.churn.newlyScheduledCount} tone="ok" />
            <Stat label="Cancelled" value={diff.churn.cancelledCount} />
            <Stat label="Churn" value={`${diff.churn.churnPct}%`} />
            <Stat label="Locked" value={diff.churn.lockedCount} />
          </div>
        </div>
        <div className="min-h-0 flex-1 space-y-6 overflow-auto bg-[var(--ios-bg)] px-4 py-4">
          {diff.notes.length > 0 && (
            <section>
              <div className="ios-section-label">Why this result</div>
              <div className="ios-grouped">
                {diff.notes.map((n, i) => (
                  <div
                    key={n}
                    className={`px-4 py-3 text-[15px] ${i < diff.notes.length - 1 ? "ios-hairline" : ""}`}
                  >
                    {n}
                  </div>
                ))}
              </div>
            </section>
          )}
          <Section title={`Moved (${diff.moved.length})`}>
            {diff.moved.length === 0 ? (
              <Empty />
            ) : (
              diff.moved.map((m, i) => (
                <Row
                  key={m.interviewId}
                  last={i === diff.moved.length - 1}
                  title={affectedLabel(world, m.interviewId)}
                  detail={`${formatSlot(m.from.day, m.from.startMin, m.from.endMin)} ${m.from.roomId ?? ""} → ${formatSlot(m.to.day, m.to.startMin, m.to.endMin)} ${m.to.roomId ?? ""}`}
                />
              ))
            )}
          </Section>
          <Section title={`Could not keep (${diff.newlyUnscheduled.length})`}>
            {diff.newlyUnscheduled.length === 0 ? (
              <Empty />
            ) : (
              diff.newlyUnscheduled.map((x, i) => (
                <Row
                  key={x.interviewId}
                  last={i === diff.newlyUnscheduled.length - 1}
                  title={affectedLabel(world, x.interviewId)}
                  detail={x.reason}
                />
              ))
            )}
          </Section>
          <Section title={`Filled from waitlist (${diff.newlyScheduled.length})`}>
            {diff.newlyScheduled.length === 0 ? (
              <Empty />
            ) : (
              diff.newlyScheduled.map((x, i) => (
                <Row
                  key={x.interviewId}
                  last={i === diff.newlyScheduled.length - 1}
                  title={affectedLabel(world, x.interviewId)}
                  detail={`${formatSlot(x.day, x.startMin, x.startMin)} ${x.roomId}`}
                />
              ))
            )}
          </Section>
          <Section title={`Notify (${diff.notifications.length})`}>
            {diff.notifications.map((n, i) => (
              <Row
                key={`${n.whoId}-${i}`}
                last={i === diff.notifications.length - 1}
                title={`${n.audience} · ${n.whoLabel}`}
                detail={n.message}
              />
            ))}
          </Section>
        </div>
      </div>
    </div>
  );
}

function Stat({
  label,
  value,
  tone,
}: {
  label: string;
  value: string | number;
  tone?: "ok" | "danger";
}) {
  const color =
    tone === "ok" ? "text-[var(--ios-green)]" : tone === "danger" ? "text-[var(--ios-red)]" : "text-black";
  return (
    <div className="rounded-[12px] bg-[var(--ios-bg)] px-3 py-2">
      <div className="text-[11px] text-[var(--ios-secondary)]">{label}</div>
      <div className={`text-[20px] font-semibold tabular ${color}`}>{value}</div>
    </div>
  );
}

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section>
      <div className="ios-section-label">{title}</div>
      <div className="ios-grouped">{children}</div>
    </section>
  );
}

function Row({ title, detail, last }: { title: string; detail: string; last?: boolean }) {
  return (
    <div className={`px-4 py-3 ${last ? "" : "ios-hairline"}`}>
      <div className="text-[15px] font-medium">{title}</div>
      <div className="mt-0.5 text-[13px] text-[var(--ios-secondary)]">{detail}</div>
    </div>
  );
}

function Empty() {
  return (
    <div className="px-4 py-3 text-[15px] text-[var(--ios-secondary)]">
      None — the rest of the board was left alone.
    </div>
  );
}
