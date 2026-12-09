import { useState } from "react";
import { daysLeftInMonth, formatDay, formatMonth, monthOf, today } from "../domain/dates";
import { createEntity, touch } from "../domain/entity";
import type { TabKey } from "../App";
import type { Axis, MonthPlan, WorkLog } from "../domain/types";
import { useCollection, useRepository } from "../storage/RepositoryContext";
import { sortAxes } from "../domain/sort";
import { HabitsToday } from "./HabitsToday";

// ホーム（今日）。毎日開く画面なので「記録が数秒で終わる」ことを最優先にする。
// 軸ごとに1タップで「この日やった」を付け外しでき、今月の回数／目標回数が見える。

export function HomeScreen({ onOpen }: { onOpen: (tab: TabKey) => void }) {
  const repo = useRepository();
  const axes = sortAxes(useCollection("axes"));
  const logs = useCollection("workLogs") ?? [];
  const plans = useCollection("monthPlans") ?? [];
  const goals = useCollection("monthlyGoals") ?? [];
  const [date, setDate] = useState(today());
  const [editingTargets, setEditingTargets] = useState(false);

  const month = monthOf(date);
  const plan = plans.find((p) => p.month === month);
  const monthLogs = logs.filter((l) => monthOf(l.date) === month);

  async function toggle(axis: Axis) {
    const existing = logs.filter((l) => l.axisId === axis.id && l.date === date);
    if (existing.length > 0) {
      await repo.workLogs.removeMany(existing.map((l) => l.id));
    } else {
      await repo.workLogs.put(createEntity({ axisId: axis.id, date }));
    }
  }

  if (axes.length === 0) {
    return (
      <section>
        <h2>今日</h2>
        <p className="hint">まず、並行して進めたい分野（軸）を設定で作ってください。</p>
        <button onClick={() => onOpen("settings")}>設定を開く</button>
      </section>
    );
  }

  return (
    <section>
      <h2>
        {date === today() ? "今日" : formatDay(date)}
        <input
          type="date"
          className="date-picker"
          value={date}
          max={today()}
          aria-label="記録する日"
          onChange={(e) => e.target.value && setDate(e.target.value)}
        />
      </h2>
      {date !== today() && (
        <p className="hint">
          {formatDay(date)}の記録をしています。<button className="link" onClick={() => setDate(today())}>今日に戻る</button>
        </p>
      )}

      <ul className="list">
        {axes.map((axis) => {
          const done = monthLogs.filter((l) => l.axisId === axis.id).length;
          const target = plan?.targets.find((t) => t.axisId === axis.id)?.sessions;
          const doneToday = logs.some((l) => l.axisId === axis.id && l.date === date);
          return (
            <li key={axis.id} className="axis-card" style={{ borderLeftColor: axis.color }}>
              <div className="grow">
                <div className="axis-name">{axis.name}</div>
                <div className="count">
                  {done}
                  {target !== undefined && <span className="target"> / {target}回</span>}
                </div>
                {target !== undefined && target > 0 && (
                  <div className="bar" aria-hidden>
                    <div style={{ width: `${Math.min(100, (done / target) * 100)}%`, background: axis.color }} />
                  </div>
                )}
              </div>
              <button className={doneToday ? "check on" : "check"} onClick={() => toggle(axis)} aria-pressed={doneToday}>
                {doneToday ? "✓ やった" : "やった"}
              </button>
            </li>
          );
        })}
      </ul>

      <p className="hint">
        {formatMonth(month)}・残り{daysLeftInMonth(date)}日
        {plan && `・あと${remaining(plan, axes, monthLogs)}回`}
      </p>

      {(() => {
        // 回数だけで終わらないよう、今月の目標の達成状況もホームに出す。
        const g = goals.filter((x) => x.month === month && x.status !== "dropped");
        if (g.length === 0) return null;
        return (
          <button className="goal-link" onClick={() => onOpen("goals")}>
            今月の目標 達成 {g.filter((x) => x.status === "done").length} / {g.length} →
          </button>
        );
      })()}

      <HabitsToday date={date} />

      <h3>目標回数</h3>
      {editingTargets ? (
        <TargetsEditor month={month} axes={axes} plan={plan} onDone={() => setEditingTargets(false)} />
      ) : (
        <button onClick={() => setEditingTargets(true)}>{formatMonth(month)}の目標回数を{plan ? "変える" : "決める"}</button>
      )}
    </section>
  );
}

/** 目標回数のうち、まだ届いていない分の合計。目標を超えた軸の分は、他の軸の不足に回さない。 */
function remaining(plan: MonthPlan, axes: Axis[], monthLogs: WorkLog[]): number {
  return axes.reduce((sum, axis) => {
    const target = plan.targets.find((t) => t.axisId === axis.id)?.sessions ?? 0;
    const done = monthLogs.filter((l) => l.axisId === axis.id).length;
    return sum + Math.max(0, target - done);
  }, 0);
}

function TargetsEditor({
  month,
  axes,
  plan,
  onDone,
}: {
  month: string;
  axes: Axis[];
  plan: MonthPlan | undefined;
  onDone: () => void;
}) {
  const repo = useRepository();
  const [values, setValues] = useState<Record<string, string>>(() =>
    Object.fromEntries(axes.map((a) => [a.id, String(plan?.targets.find((t) => t.axisId === a.id)?.sessions ?? "")])),
  );

  async function save() {
    const targets = axes
      .map((a) => ({ axisId: a.id, sessions: Number(values[a.id]) }))
      .filter((t) => values[t.axisId] !== "" && Number.isFinite(t.sessions) && t.sessions >= 0);
    await repo.monthPlans.put(plan ? touch(plan, { targets }) : createEntity({ month, targets }));
    onDone();
  }

  const total = axes.reduce((s, a) => s + (Number(values[a.id]) || 0), 0);

  return (
    <div className="panel">
      <h3>{formatMonth(month)}の目標回数</h3>
      {axes.map((a) => (
        <label key={a.id} className="list-item">
          <span className="grow">{a.name}</span>
          <input
            type="number"
            inputMode="numeric"
            min={0}
            className="num"
            value={values[a.id]}
            onChange={(e) => setValues({ ...values, [a.id]: e.target.value })}
          />
          回
        </label>
      ))}
      <p className="hint">合計 {total}回</p>
      <div className="row">
        <button onClick={save}>保存</button>
        <button onClick={onDone}>やめる</button>
      </div>
    </div>
  );
}
