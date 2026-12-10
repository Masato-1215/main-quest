import { useEffect, useState } from "react";
import { api } from "../api";

interface AxisBalance {
  axis: string;
  planned: number;
  scheduled: number;
  past: number;
  done: number;
  behind: number;
  lagging: boolean;
}

/**
 * 今月の軸ごとの進み具合。バーは「目標の回数」に対して、
 * 濃い部分 = できた回数、薄い部分 = 予定に入れた回数。予定より1回分以上遅れた軸を知らせる。
 */
export function Balance() {
  const [axes, setAxes] = useState<AxisBalance[] | null>(null);
  useEffect(() => {
    api<{ axes: AxisBalance[] }>("/balance").then((r) => setAxes(r.axes)).catch(() => setAxes([]));
  }, []);
  if (!axes || axes.length === 0) return null;

  const lagging = axes.filter((a) => a.lagging).sort((a, b) => b.behind - a.behind);
  return (
    <div className="balance">
      {lagging.length > 0 ? (
        <p className="system-line warn">
          {lagging.map((a) => `${a.axis}が予定より${a.behind}回遅れています`).join("。")}。
        </p>
      ) : (
        <p className="system-line muted">予定どおり進んでいます。</p>
      )}
      <ul className="balance-list">
        {axes.map((a) => {
          const max = Math.max(a.planned, a.scheduled, 1);
          return (
            <li key={a.axis} className={a.lagging ? "lagging" : ""}>
              <div className="balance-head">
                <span className="axis">{a.axis}</span>
                <span className="balance-num">
                  {a.done} / {a.planned}回
                  {a.scheduled < a.planned && <span className="muted">（予定に未割り当て {a.planned - a.scheduled}）</span>}
                </span>
              </div>
              <div className="bar">
                <div className="bar-scheduled" style={{ width: `${(a.scheduled / max) * 100}%` }} />
                <div className="bar-done" style={{ width: `${(Math.min(a.done, max) / max) * 100}%` }} />
              </div>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
