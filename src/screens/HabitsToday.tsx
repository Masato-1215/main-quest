import { monthOf } from "../domain/dates";
import { createEntity } from "../domain/entity";
import { PixelIcon } from "../ui/PixelIcon";
import { W } from "../ui/words";
import type { Habit } from "../domain/types";
import { useCollection, useRepository } from "../storage/RepositoryContext";
import { sortHabits } from "../domain/sort";

// ホームに出す「毎日の習慣」のチェック。今月何日できたかも一緒に見せる。

export function HabitsToday({ date }: { date: string }) {
  const repo = useRepository();
  const habits = sortHabits(useCollection("habits"));
  const checks = useCollection("habitChecks") ?? [];
  if (habits.length === 0) return null;

  const month = monthOf(date);
  const dayOfMonth = Number(date.slice(8, 10));

  async function toggle(habit: Habit) {
    const existing = checks.filter((c) => c.habitId === habit.id && c.date === date);
    if (existing.length > 0) {
      await repo.habitChecks.removeMany(existing.map((c) => c.id));
    } else {
      await repo.habitChecks.put(createEntity({ habitId: habit.id, date }));
    }
  }

  return (
    <>
      <h3>
        <PixelIcon name="star" color="var(--gold)" /> {W.habit}
      </h3>
      <ul className="list">
        {habits.map((habit) => {
          const done = checks.some((c) => c.habitId === habit.id && c.date === date);
          // 同じ日に2回押されても1日と数える。
          const days = new Set(checks.filter((c) => c.habitId === habit.id && monthOf(c.date) === month).map((c) => c.date)).size;
          return (
            <li key={habit.id} className="axis-card habit">
              <div className="grow">
                <div className="axis-name">
                  {habit.name}
                  {habit.minutesPerDay && <span className="target"> {habit.minutesPerDay}分</span>}
                </div>
                <div className="hint">
                  今月 {days} / {dayOfMonth}日 達成
                </div>
              </div>
              <button className={done ? "check on" : "check"} onClick={() => toggle(habit)} aria-pressed={done}>
                {done ? "✓ 達成" : "達成"}
              </button>
            </li>
          );
        })}
      </ul>
    </>
  );
}
