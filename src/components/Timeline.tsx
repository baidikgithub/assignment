"use client";

import { TIER_COLOR } from "@/lib/constants";
import { companyById, studentById } from "@/lib/format";
import { formatTime } from "@/lib/time";
import type { Interview, World } from "@/lib/types";

const HOURS = [9, 10, 11, 12, 13, 14, 15, 16, 17, 18];

interface Props {
  world: World;
  viewDay: number;
  query: string;
  selectedId: string | null;
  onSelect: (id: string) => void;
}

export function Timeline({ world, viewDay, query, selectedId, onSelect }: Props) {
  const q = query.trim().toLowerCase();
  const span = world.dayEndMin - world.dayStartMin;
  const interviews = world.interviews.filter((iv) => {
    if (iv.status !== "scheduled" || iv.day !== viewDay) return false;
    if (!q) return true;
    const s = studentById(world, iv.studentId);
    const c = companyById(world, iv.companyId);
    return (
      (s?.name ?? "").toLowerCase().includes(q) ||
      (c?.name ?? "").toLowerCase().includes(q) ||
      (c?.shortName ?? "").toLowerCase().includes(q)
    );
  });

  const byRoom = new Map<string, Interview[]>();
  for (const room of world.rooms) byRoom.set(room.id, []);
  for (const iv of interviews) {
    if (!iv.roomId) continue;
    byRoom.get(iv.roomId)?.push(iv);
  }

  const nowPct =
    world.nowDay === viewDay ? ((world.nowMin - world.dayStartMin) / span) * 100 : null;

  return (
    <div className="ios-card flex min-h-0 flex-1 flex-col overflow-hidden">
      <div className="flex items-center justify-between px-4 py-3">
        <div>
          <div className="text-[17px] font-semibold tracking-tight">Room board</div>
          <div className="text-[13px] text-[var(--ios-secondary)]">
            {interviews.length} interviews · tap a block for detail
          </div>
        </div>
      </div>
      <div className="min-h-0 flex-1 overflow-auto">
        <div
          className="ios-blur sticky top-0 z-20 grid ios-hairline"
          style={{ gridTemplateColumns: "76px 1fr" }}
        >
          <div className="px-3 py-2 text-[12px] font-medium text-[var(--ios-secondary)]">Room</div>
          <div className="relative h-7">
            {HOURS.map((h) => {
              const left = ((h * 60 - world.dayStartMin) / span) * 100;
              return (
                <div
                  key={h}
                  className="absolute top-1 text-[11px] tabular text-[var(--ios-secondary)]"
                  style={{ left: `${left}%` }}
                >
                  {formatTime(h * 60)}
                </div>
              );
            })}
          </div>
        </div>
        {world.rooms.map((room, idx) => (
          <div
            key={room.id}
            className="grid"
            style={{
              gridTemplateColumns: "76px 1fr",
              background: idx % 2 === 0 ? "#fff" : "#fafafa",
            }}
          >
            <div className="flex flex-col justify-center px-3 py-2">
              <div className="text-[13px] font-semibold">{room.name}</div>
              <div className="text-[11px] text-[var(--ios-secondary)]">Floor {room.floor}</div>
            </div>
            <div className="relative h-12 border-l border-[var(--ios-separator)]">
              {HOURS.slice(0, -1).map((h) => {
                const left = ((h * 60 - world.dayStartMin) / span) * 100;
                return (
                  <div
                    key={h}
                    className="absolute inset-y-0 w-px bg-[var(--ios-separator)]"
                    style={{ left: `${left}%` }}
                  />
                );
              })}
              {(byRoom.get(room.id) ?? []).map((iv) => {
                const c = companyById(world, iv.companyId);
                const s = studentById(world, iv.studentId);
                const left = ((iv.startMin! - world.dayStartMin) / span) * 100;
                const width = ((iv.endMin! - iv.startMin!) / span) * 100;
                const color = c ? TIER_COLOR[c.tier] : "#8e8e93";
                const selected = selectedId === iv.id;
                return (
                  <button
                    key={iv.id}
                    type="button"
                    onClick={() => onSelect(iv.id)}
                    title={`${s?.name} · ${c?.name} · ${formatTime(iv.startMin!)}`}
                    className="absolute top-1.5 bottom-1.5 overflow-hidden px-1.5 text-left"
                    style={{
                      left: `${left}%`,
                      width: `max(${width}%, 18px)`,
                      background: `${color}26`,
                      borderLeft: `3px solid ${color}`,
                      borderRadius: "8px",
                      boxShadow: selected ? `0 0 0 2px ${color}` : "none",
                    }}
                  >
                    <div className="truncate text-[11px] font-semibold" style={{ color }}>
                      {c?.shortName}
                    </div>
                    <div className="truncate text-[11px] text-black/70">{s?.name.split(" ")[0]}</div>
                  </button>
                );
              })}
              {nowPct !== null && nowPct >= 0 && nowPct <= 100 && (
                <div
                  className="absolute inset-y-0 z-10 w-[2px] rounded-full bg-[var(--ios-red)]"
                  style={{ left: `${nowPct}%` }}
                />
              )}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
