import { useState } from "react";
import { createEntity, touch } from "../domain/entity";
import { sortTrainings } from "../domain/sort";
import type { Training } from "../domain/types";
import { useCollection, useRepository } from "../storage/RepositoryContext";
import { useFeedback } from "../ui/Feedback";

// 修練の管理。名前と、上がる能力を1行ずつ。能力の名前も自由に決められる。

const STAT_SUGGESTIONS = ["知力", "体力", "発想力", "感性"];

export function TrainingsEditor() {
  const repo = useRepository();
  const { confirm } = useFeedback();
  const trainings = sortTrainings(useCollection("trainings"));
  const [name, setName] = useState("");
  const [stat, setStat] = useState("");

  async function add() {
    const n = name.trim();
    const s = stat.trim() || "力";
    if (!n) return;
    setName("");
    setStat("");
    await repo.trainings.put(
      createEntity({ name: n, stat: s, active: true, order: trainings.length === 0 ? 0 : trainings[trainings.length - 1].order + 1 }),
    );
  }

  async function remove(t: Training) {
    const logs = (await repo.trainingLogs.list()).filter((l) => l.trainingId === t.id);
    const warning = logs.length > 0 ? `\n記録 ${logs.length} 件も消えます。` : "";
    if (!(await confirm(`「${t.name}」を消しますか？${warning}`, { okLabel: "消す", danger: true }))) return;
    await repo.trainingLogs.removeMany(logs.map((l) => l.id));
    await repo.trainings.remove(t.id);
  }

  return (
    <div>
      <ul className="list">
        {trainings.map((t) => (
          <li key={t.id} className="list-item">
            <input
              className="grow"
              defaultValue={t.name}
              aria-label="修練の名前"
              onBlur={(e) => {
                const v = e.target.value.trim();
                if (v && v !== t.name) repo.trainings.put(touch(t, { name: v }));
              }}
            />
            <input
              className="stat-input"
              defaultValue={t.stat}
              aria-label="上がる能力"
              onBlur={(e) => {
                const v = e.target.value.trim();
                if (v && v !== t.stat) repo.trainings.put(touch(t, { stat: v }));
              }}
            />
            <button className="small danger" onClick={() => remove(t)} aria-label="削除">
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
        <input className="grow" placeholder="例：読書・筋トレ・アイデア出し" value={name} onChange={(e) => setName(e.target.value)} />
        <input className="stat-input" placeholder="能力" list="stat-suggestions" value={stat} onChange={(e) => setStat(e.target.value)} />
        <datalist id="stat-suggestions">
          {STAT_SUGGESTIONS.map((s) => (
            <option key={s} value={s} />
          ))}
        </datalist>
        <button type="submit">追加</button>
      </form>
    </div>
  );
}
