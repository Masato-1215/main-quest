import { useState } from "react";
import { formatMonth, monthOf, quarterOf, today } from "../domain/dates";
import { touch } from "../domain/entity";
import type { MonthlyGoal, MonthlyGoalStatus } from "../domain/types";
import { useCollection, useRepository } from "../storage/RepositoryContext";
import { sortAxes } from "../domain/sort";

// 今月の目標：回数（量）ではなく「目標に近づいたか」を見る画面。
// 月の目標ごとに達成／見送りを付け、その下に、つながる四半期の目標を出す。

const NEXT: Record<MonthlyGoalStatus, MonthlyGoalStatus> = { open: "done", done: "dropped", dropped: "open" };
const LABEL: Record<MonthlyGoalStatus, string> = { open: "未", done: "✓ 達成", dropped: "見送り" };

export function GoalsScreen({ onOpenImport }: { onOpenImport: () => void }) {
  const repo = useRepository();
  const axes = sortAxes(useCollection("axes"));
  const goals = useCollection("monthlyGoals") ?? [];
  const quarterly = useCollection("quarterlyGoals") ?? [];
  const [month, setMonth] = useState(monthOf(today()));

  const monthGoals = goals.filter((g) => g.month === month);
  const quarter = quarterOf(month);
  const doneCount = monthGoals.filter((g) => g.status === "done").length;
  const counted = monthGoals.filter((g) => g.status !== "dropped").length;

  return (
    <section>
      <h2>
        {formatMonth(month)}の目標
        <input
          type="month"
          className="date-picker"
          value={month}
          aria-label="月"
          onChange={(e) => e.target.value && setMonth(e.target.value)}
        />
      </h2>

      {monthGoals.length === 0 ? (
        <>
          <p className="hint">この月の目標はまだありません。AI に作ってもらった JSON を取り込んでください。</p>
          <button onClick={onOpenImport}>取り込みを開く</button>
        </>
      ) : (
        <p className="summary">
          達成 {doneCount} / {counted}
          {monthGoals.length !== counted && <span className="hint">（見送り {monthGoals.length - counted}件を除く）</span>}
        </p>
      )}

      {axes.map((axis) => {
        const list = monthGoals.filter((g) => g.axisId === axis.id);
        const q = quarterly.filter((g) => g.axisId === axis.id && g.quarter === quarter);
        if (list.length === 0 && q.length === 0) return null;
        return (
          <div key={axis.id} className="axis-block" style={{ borderLeftColor: axis.color }}>
            <h3>{axis.name}</h3>
            <ul className="list">
              {list.map((g) => (
                <GoalItem key={g.id} goal={g} onCycle={() => repo.monthlyGoals.put(touch(g, { status: NEXT[g.status] }))} />
              ))}
            </ul>
            {q.length > 0 && (
              <div className="parent-goal">
                <div className="hint">つながる {quarter} の目標</div>
                {q.map((g) => (
                  <div key={g.id}>
                    {g.goal}
                    {g.doneWhen && <div className="hint">達成の条件：{g.doneWhen}</div>}
                  </div>
                ))}
              </div>
            )}
          </div>
        );
      })}
    </section>
  );
}

function GoalItem({ goal, onCycle }: { goal: MonthlyGoal; onCycle: () => void }) {
  return (
    <li className={`goal ${goal.status}`}>
      <div className="grow">
        <div>{goal.goal}</div>
        {goal.doneWhen && <div className="hint">達成の条件：{goal.doneWhen}</div>}
      </div>
      <button className={goal.status === "done" ? "check on" : "check"} onClick={onCycle} aria-label="状態を切り替える">
        {LABEL[goal.status]}
      </button>
    </li>
  );
}
