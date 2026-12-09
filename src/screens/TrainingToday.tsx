import { createEntity } from "../domain/entity";
import { sortTrainings } from "../domain/sort";
import type { Training } from "../domain/types";
import { useCollection, useRepository } from "../storage/RepositoryContext";
import { PixelIcon } from "../ui/PixelIcon";
import { W } from "../ui/words";

// 拠点に出す「修練」。目標には直接つながらないが、積むと能力が上がる。
// 1日に1回、タップで付け外しできる。

export function TrainingToday({ date }: { date: string }) {
  const repo = useRepository();
  const trainings = sortTrainings(useCollection("trainings"));
  const logs = useCollection("trainingLogs") ?? [];
  if (trainings.length === 0) return null;

  async function toggle(t: Training) {
    const existing = logs.filter((l) => l.trainingId === t.id && l.date === date);
    if (existing.length > 0) await repo.trainingLogs.removeMany(existing.map((l) => l.id));
    else await repo.trainingLogs.put(createEntity({ trainingId: t.id, date }));
  }

  return (
    <>
      <h3>
        <PixelIcon name="dumbbell" color="var(--mp)" /> {W.training}
      </h3>
      <div className="chips">
        {trainings.map((t) => {
          const done = logs.some((l) => l.trainingId === t.id && l.date === date);
          return (
            <button key={t.id} className={done ? "chip on" : "chip"} onClick={() => toggle(t)} aria-pressed={done}>
              {done ? "✓ " : ""}
              {t.name}
              <span className="chip-stat">{t.stat}+1</span>
            </button>
          );
        })}
      </div>
    </>
  );
}
