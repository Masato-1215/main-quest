import type { Axis, Habit, Training } from "./types";

/** 軸を並び順どおりに並べる。 */
export function sortAxes(axes: Axis[] | undefined): Axis[] {
  return [...(axes ?? [])].sort((a, b) => a.order - b.order);
}

/** 使用中の習慣を並び順どおりに並べる。 */
export function sortHabits(habits: Habit[] | undefined): Habit[] {
  return [...(habits ?? [])].filter((h) => h.active).sort((a, b) => a.order - b.order);
}

/** 使用中の修練を並び順どおりに並べる。 */
export function sortTrainings(trainings: Training[] | undefined): Training[] {
  return [...(trainings ?? [])].filter((t) => t.active).sort((a, b) => a.order - b.order);
}
