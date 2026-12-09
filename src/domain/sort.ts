import type { Axis, Habit } from "./types";

/** 軸を並び順どおりに並べる。 */
export function sortAxes(axes: Axis[] | undefined): Axis[] {
  return [...(axes ?? [])].sort((a, b) => a.order - b.order);
}

/** 使用中の習慣を並び順どおりに並べる。 */
export function sortHabits(habits: Habit[] | undefined): Habit[] {
  return [...(habits ?? [])].filter((h) => h.active).sort((a, b) => a.order - b.order);
}
