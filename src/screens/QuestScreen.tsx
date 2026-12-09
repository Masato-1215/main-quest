import { useState } from "react";
import { formatMonth, monthOf, quarterOf, today } from "../domain/dates";
import { createEntity } from "../domain/entity";
import { bossHp } from "../domain/progress";
import { sortAxes } from "../domain/sort";
import type { Axis, Goal, MonthPlan, WorkLog } from "../domain/types";
import { useCollection, useRepository } from "../storage/RepositoryContext";
import { BossGauge } from "../ui/BossGauge";
import { GoalItem } from "../ui/GoalItem";
import { PixelIcon } from "../ui/PixelIcon";
import { QuickAdd } from "../ui/QuickAdd";
import { W } from "../ui/words";

// クエスト：今月のクエストを、ルートごとに1行で足して、CLEAR していく画面。
// 上に「今の四半期のボス」を出し、クエストを CLEAR するとボスの HP が減る。
// 量（出撃回数）ではなく、目標に近づいたかをここで見る。

export function QuestScreen() {
  const axes = sortAxes(useCollection("axes"));
  const goals = useCollection("goals") ?? [];
  const workLogs = useCollection("workLogs") ?? [];
  const monthPlans = useCollection("monthPlans") ?? [];
  const [month, setMonth] = useState(monthOf(today()));

  const quests = goals.filter((g) => g.level === "quest" && g.period === month);
  const counted = quests.filter((g) => g.status !== "dropped");
  const cleared = counted.filter((g) => g.status === "done").length;

  return (
    <section>
      <h2>
        <PixelIcon name="scroll" color="var(--gold)" size={24} /> {W.level.quest}
        <input
          type="month"
          className="date-picker"
          value={month}
          aria-label="月"
          onChange={(e) => e.target.value && setMonth(e.target.value)}
        />
      </h2>
      <p className="summary">
        {formatMonth(month)} {W.clear} {cleared} / {counted.length}
      </p>
      {axes.length === 0 && <p className="hint">{W.menu}で{W.axis}を作ろう</p>}
      {axes.map((axis) => (
        <AxisQuests key={axis.id} axis={axis} month={month} goals={goals} workLogs={workLogs} monthPlans={monthPlans} />
      ))}
    </section>
  );
}

function AxisQuests({
  axis,
  month,
  goals,
  workLogs,
  monthPlans,
}: {
  axis: Axis;
  month: string;
  goals: Goal[];
  workLogs: WorkLog[];
  monthPlans: MonthPlan[];
}) {
  const repo = useRepository();
  const quarter = quarterOf(month);
  const bosses = goals.filter((g) => g.axisId === axis.id && g.level === "boss" && g.period === quarter);
  const quests = goals.filter((g) => g.axisId === axis.id && g.level === "quest" && g.period === month);
  const [bossId, setBossId] = useState<string>("");
  // 選んでいなければ、まだ倒していない最初のボスにつなぐ。
  const target = bosses.find((b) => b.id === bossId) ?? bosses.find((b) => b.status !== "done") ?? bosses[0];

  async function add(title: string) {
    await repo.goals.put(
      createEntity({ axisId: axis.id, level: "quest" as const, parentId: target?.id, title, period: month, status: "open" as const }),
    );
  }

  return (
    <div className="axis-block" style={{ borderLeftColor: axis.color }}>
      <h3>
        <PixelIcon name="sword" color={axis.color} /> {axis.name}
      </h3>
      {bosses.map((boss) => {
        const hp = bossHp(boss, { goals, workLogs, monthPlans });
        return (
          <div key={boss.id} className="boss">
            <div className="boss-label">
              <PixelIcon name="skull" color="var(--hp)" /> {W.level.boss}：{boss.title}
              {boss.status === "done" && <span className="tag defeated">撃破</span>}
            </div>
            <BossGauge hp={hp} />
            {boss.doneWhen && (
              <div className="hint">
                {W.doneWhen}：{boss.doneWhen}
              </div>
            )}
          </div>
        );
      })}
      <ul className="list">
        {quests.map((q) => (
          <li key={q.id}>
            <GoalItem goal={q} />
          </li>
        ))}
      </ul>
      {bosses.length > 1 && (
        <label className="hint row">
          つなぐ{W.level.boss}：
          <select value={target?.id ?? ""} onChange={(e) => setBossId(e.target.value)}>
            {bosses.map((b) => (
              <option key={b.id} value={b.id}>
                {b.title}
              </option>
            ))}
          </select>
        </label>
      )}
      <QuickAdd placeholder={`＋${W.level.quest}（${W.example.quest}）`} onAdd={add} />
    </div>
  );
}
