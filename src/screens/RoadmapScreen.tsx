import { monthOf, quarterOf, today } from "../domain/dates";
import { useCollection } from "../storage/RepositoryContext";
import { sortAxes } from "../domain/sort";

// ロードマップ：最終ゴール → 年の目印 → 四半期の目標 を軸ごとに読む画面（編集はしない）。
// 今の四半期を目立たせて、今月の目標がどこにつながるかを確かめやすくする。

export function RoadmapScreen({ onOpenImport }: { onOpenImport: () => void }) {
  const axes = sortAxes(useCollection("axes"));
  const finals = useCollection("finalGoals") ?? [];
  const yearly = useCollection("yearlyMilestones") ?? [];
  const quarterly = useCollection("quarterlyGoals") ?? [];
  const currentQuarter = quarterOf(monthOf(today()));
  const currentYear = Number(currentQuarter.slice(0, 4));

  if (finals.length + yearly.length + quarterly.length === 0) {
    return (
      <section>
        <h2>ロードマップ</h2>
        <p className="hint">まだロードマップがありません。AI に作ってもらった JSON を取り込んでください。</p>
        <button onClick={onOpenImport}>取り込みを開く</button>
      </section>
    );
  }

  return (
    <section>
      <h2>ロードマップ</h2>
      {axes.map((axis) => {
        const f = finals.filter((x) => x.axisId === axis.id).sort((a, b) => a.year - b.year);
        const y = yearly.filter((x) => x.axisId === axis.id).sort((a, b) => a.year - b.year);
        const q = quarterly.filter((x) => x.axisId === axis.id).sort((a, b) => a.quarter.localeCompare(b.quarter));
        if (f.length + y.length + q.length === 0) return null;
        return (
          <div key={axis.id} className="axis-block" style={{ borderLeftColor: axis.color }}>
            <h3>{axis.name}</h3>
            {f.map((x) => (
              <div key={x.id} className="final-goal">
                <span className="tag">{x.year}年</span> {x.goal}
              </div>
            ))}
            {y.map((x) => (
              <div key={x.id} className={x.year === currentYear ? "milestone current" : "milestone"}>
                <span className="tag">{x.year}年</span> {x.milestone}
                {x.measure && <div className="hint">測り方：{x.measure}</div>}
                {q
                  .filter((g) => g.quarter.startsWith(`${x.year}-`))
                  .map((g) => (
                    <div key={g.id} className={g.quarter === currentQuarter ? "quarter current" : "quarter"}>
                      <span className="tag">{g.quarter.slice(5)}</span> {g.goal}
                      {g.doneWhen && <div className="hint">達成の条件：{g.doneWhen}</div>}
                    </div>
                  ))}
              </div>
            ))}
            {/* 年の目印がない年の四半期目標も取りこぼさずに出す。 */}
            {q
              .filter((g) => !y.some((x) => g.quarter.startsWith(`${x.year}-`)))
              .map((g) => (
                <div key={g.id} className={g.quarter === currentQuarter ? "quarter current" : "quarter"}>
                  <span className="tag">{g.quarter}</span> {g.goal}
                  {g.doneWhen && <div className="hint">達成の条件：{g.doneWhen}</div>}
                </div>
              ))}
          </div>
        );
      })}
    </section>
  );
}
