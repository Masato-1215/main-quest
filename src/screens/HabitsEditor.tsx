import { useState } from "react";
import { createEntity, touch } from "../domain/entity";
import type { Habit } from "../domain/types";
import { sortHabits } from "../domain/sort";
import { useCollection, useRepository } from "../storage/RepositoryContext";
import { useFeedback } from "../ui/Feedback";

// 毎日の習慣の管理（例：英語 30分）。軸とは別に、毎日チェックするもの。

export function HabitsEditor() {
  const repo = useRepository();
  const { confirm } = useFeedback();
  const habits = sortHabits(useCollection("habits"));
  const [name, setName] = useState("");
  const [minutes, setMinutes] = useState("");

  async function add() {
    const trimmed = name.trim();
    if (!trimmed) return;
    // 保存を待つ間に次の入力が始まっても消さないよう、先に入力欄を空にする。
    setName("");
    setMinutes("");
    const m = Number(minutes);
    await repo.habits.put(
      createEntity({
        name: trimmed,
        minutesPerDay: minutes && m > 0 ? m : undefined,
        active: true,
        order: habits.length === 0 ? 0 : habits[habits.length - 1].order + 1,
      }),
    );
  }

  async function remove(habit: Habit) {
    const checks = (await repo.habitChecks.list()).filter((c) => c.habitId === habit.id);
    const warning = checks.length > 0 ? `\n達成の記録 ${checks.length} 件も消えます。` : "";
    if (!(await confirm(`「${habit.name}」を削除しますか？${warning}`, { okLabel: "削除する", danger: true }))) return;
    await repo.habitChecks.removeMany(checks.map((c) => c.id));
    await repo.habits.remove(habit.id);
  }

  return (
    <div>
      <ul className="list">
        {habits.map((habit) => (
          <li key={habit.id} className="list-item">
            <input
              className="grow"
              defaultValue={habit.name}
              aria-label="デイリーの名前"
              onBlur={(e) => {
                const v = e.target.value.trim();
                if (v && v !== habit.name) repo.habits.put(touch(habit, { name: v }));
              }}
            />
            <input
              type="number"
              inputMode="numeric"
              className="num"
              min={0}
              defaultValue={habit.minutesPerDay ?? ""}
              aria-label="1日の目安（分）"
              onBlur={(e) => {
                const m = Number(e.target.value);
                repo.habits.put(touch(habit, { minutesPerDay: e.target.value && m > 0 ? m : undefined }));
              }}
            />
            分
            <button className="small danger" onClick={() => remove(habit)} aria-label="削除">
              ×
            </button>
          </li>
        ))}
      </ul>
      <form
        className="row"
        onSubmit={(e) => {
          e.preventDefault();
          add();
        }}
      >
        <input className="grow" placeholder="新しいデイリー（例：英語）" value={name} onChange={(e) => setName(e.target.value)} />
        <input
          type="number"
          inputMode="numeric"
          className="num"
          min={0}
          placeholder="分"
          value={minutes}
          onChange={(e) => setMinutes(e.target.value)}
        />
        <button type="submit">追加</button>
      </form>
    </div>
  );
}
