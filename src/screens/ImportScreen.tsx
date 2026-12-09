import { useState } from "react";
import { formatMonth } from "../domain/dates";
import { applyPlan, newAxisNames, parsePlan, type ParsedPlan } from "../importing/planImport";
import { useCollection, useRepository } from "../storage/RepositoryContext";

// 取り込み：AI が作った JSON を貼り付け → 中身を確認 → 確定。
// 確定前に中身を見せるのは、AI の出力の間違い（軸の名前の揺れなど）にここで気づけるようにするため。

export function ImportScreen({ onDone }: { onDone: (kind: ParsedPlan["kind"]) => void }) {
  const repo = useRepository();
  const axes = useCollection("axes") ?? [];
  const [text, setText] = useState("");
  const [plan, setPlan] = useState<ParsedPlan>();
  const [error, setError] = useState<string>();

  function check() {
    try {
      setPlan(parsePlan(text));
      setError(undefined);
    } catch (e) {
      setPlan(undefined);
      setError(e instanceof Error ? e.message : "読み込めませんでした。");
    }
  }

  async function confirmImport() {
    if (!plan) return;
    await applyPlan(repo, plan);
    setText("");
    setPlan(undefined);
    onDone(plan.kind);
  }

  const newAxes = plan ? newAxisNames(plan, axes) : [];

  return (
    <section>
      <h2>取り込み</h2>
      <p className="hint">AI が作ったロードマップや月の目標の JSON を貼り付けてください。種類は自動で見分けます。</p>
      <textarea
        className="paste"
        value={text}
        placeholder='{"month": "2027-01", "sessions": [...], "goals": [...]}'
        onChange={(e) => {
          setText(e.target.value);
          setPlan(undefined);
        }}
      />
      <div className="row">
        <button onClick={check} disabled={!text.trim()}>
          中身を確認
        </button>
      </div>
      {error && <p className="error">{error}</p>}

      {plan && (
        <div className="panel">
          {plan.kind === "roadmap" ? (
            <>
              <h3>ロードマップ</h3>
              <p>
                最終ゴール {plan.finalGoals.length}件・年の目印 {plan.yearly.length}件・四半期の目標 {plan.quarterly.length}件
              </p>
              <p className="hint">今のロードマップはすべて置き換わります。作業記録や月の目標は消えません。</p>
            </>
          ) : (
            <>
              <h3>{formatMonth(plan.month)}の目標</h3>
              {plan.sessions.length > 0 && (
                <p>回数：{plan.sessions.map((s) => `${s.axis} ${s.count}回`).join("・")}</p>
              )}
              <ul>
                {plan.goals.map((g, i) => (
                  <li key={i}>
                    <strong>{g.axis}</strong>：{g.goal}
                    {g.doneWhen && <div className="hint">達成の条件：{g.doneWhen}</div>}
                  </li>
                ))}
              </ul>
              <p className="hint">この月の目標はすべて置き換わります（達成のチェックも外れます）。作業記録は消えません。</p>
            </>
          )}
          {newAxes.length > 0 && (
            <p className="warn">
              新しい軸が作られます：{newAxes.join("、")}
              <br />
              <span className="hint">既存の軸と同じつもりなら、名前の表記をそろえてから取り込んでください。</span>
            </p>
          )}
          <div className="row">
            <button className="primary" onClick={confirmImport}>
              取り込む
            </button>
            <button onClick={() => setPlan(undefined)}>やめる</button>
          </div>
        </div>
      )}
    </section>
  );
}
