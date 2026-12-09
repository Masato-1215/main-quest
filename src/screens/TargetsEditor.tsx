import { useEffect, useMemo, useState } from "react";
import { formatMonth } from "../domain/dates";
import { createEntity, touch } from "../domain/entity";
import type { Axis, MonthPlan } from "../domain/types";
import { useRepository } from "../storage/RepositoryContext";
import { W } from "../ui/words";

// 月ごとの出撃の目標回数を決める欄。拠点と月の振り返りで使う。

export function TargetsEditor({
  month,
  axes,
  plan,
  plans,
  onDone,
}: {
  month: string;
  axes: Axis[];
  plan: MonthPlan | undefined;
  plans: MonthPlan[];
  onDone: () => void;
}) {
  const repo = useRepository();
  // 今月の目標があればそれを、なければいちばん近い過去の月の目標を、最初から入れておく。
  const previous = useMemo(
    () => (plan ? undefined : [...plans].filter((p) => p.month < month).sort((a, b) => b.month.localeCompare(a.month))[0]),
    [plan, plans, month],
  );
  const source = plan ?? previous;
  const fromSource = () =>
    Object.fromEntries(axes.map((a) => [a.id, String(source?.targets.find((t) => t.axisId === a.id)?.sessions ?? "")]));
  const [values, setValues] = useState<Record<string, string>>(fromSource);
  const [dirty, setDirty] = useState(false);
  // 開いたあとで保存済みの目標が読み込まれても、まだ触っていなければ入力欄に反映する。
  const sourceKey = JSON.stringify([source?.id, source?.targets, axes.map((a) => a.id)]);
  useEffect(() => {
    if (!dirty) setValues(fromSource());
  }, [sourceKey, dirty]);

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
      <h3>
        {formatMonth(month)}の{W.session}回数
      </h3>
      {axes.map((a) => (
        <label key={a.id} className="list-item">
          <span className="grow">{a.name}</span>
          <input
            type="number"
            inputMode="numeric"
            min={0}
            className="num"
            value={values[a.id] ?? ""}
            onChange={(e) => {
              setDirty(true);
              setValues({ ...values, [a.id]: e.target.value });
            }}
          />
          回
        </label>
      ))}
      {!plan && previous && <p className="hint">{formatMonth(previous.month)}の回数を入れています。変えずに決定してもOK。</p>}
      <p className="hint">合計 {total}回</p>
      <div className="row">
        <button className="primary" onClick={save}>
          決定
        </button>
        <button onClick={onDone}>やめる</button>
      </div>
    </div>
  );
}
