import type { Interval } from "./types";
import { overlaps } from "./time";

export class Occupancy {
  private map = new Map<string, Interval[]>();

  clone(): Occupancy {
    const next = new Occupancy();
    for (const [key, list] of this.map) {
      next.map.set(key, list.map((iv) => ({ ...iv })));
    }
    return next;
  }

  book(key: string, iv: Interval): void {
    const list = this.map.get(key) ?? [];
    list.push({ ...iv });
    this.map.set(key, list);
  }

  release(key: string, iv: Interval): void {
    const list = this.map.get(key);
    if (!list) return;
    const idx = list.findIndex(
      (x) => x.day === iv.day && x.startMin === iv.startMin && x.endMin === iv.endMin,
    );
    if (idx >= 0) list.splice(idx, 1);
  }

  isFree(key: string, iv: Interval): boolean {
    const list = this.map.get(key);
    if (!list) return true;
    return !list.some((x) => overlaps(x, iv));
  }

  intervals(key: string): Interval[] {
    return this.map.get(key) ?? [];
  }

  freeLengthFrom(key: string, day: number, startMin: number, dayEndMin: number): number {
    const busy = (this.map.get(key) ?? [])
      .filter((x) => x.day === day && x.endMin > startMin)
      .sort((a, b) => a.startMin - b.startMin);

    for (const iv of busy) {
      if (iv.startMin <= startMin && iv.endMin > startMin) return 0;
      if (iv.startMin > startMin) return Math.max(0, iv.startMin - startMin);
    }
    return Math.max(0, dayEndMin - startMin);
  }
}

export function pairClashes(
  items: Array<{ key: string; day: number; startMin: number; endMin: number; id: string }>,
): number {
  const byKey = new Map<string, typeof items>();
  for (const item of items) {
    const list = byKey.get(item.key) ?? [];
    list.push(item);
    byKey.set(item.key, list);
  }
  let clashes = 0;
  for (const list of byKey.values()) {
    list.sort((a, b) => a.day - b.day || a.startMin - b.startMin);
    for (let i = 0; i < list.length; i++) {
      for (let j = i + 1; j < list.length; j++) {
        const a = list[i]!;
        const b = list[j]!;
        if (b.day !== a.day || b.startMin >= a.endMin) break;
        if (a.startMin < b.endMin && b.startMin < a.endMin) clashes += 1;
      }
    }
  }
  return clashes;
}
