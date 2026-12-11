import { useEffect, useState } from "react";
import { api } from "../api";
import { axisColor } from "../axis";

interface Pace {
  percent: number;
  expected: number;
  remaining: number;
  daysLeft: number;
  status: "ahead" | "onTrack" | "behind";
}
interface AxisBalance {
  axis: string;
  planned: number;
  done: number;
  pace: Pace;
}
interface HabitRate {
  axis: string;
  title: string;
  done: number;
  days: number;
  percent: number;
}

/**
 * 今月の進み具合。軸ごとに、できた回数のバーと％、白い線が「今日までに本来できているはずの位置」。
 * 下の数字は、月末までの残り日数・目標まであと何回・ペースとの差（＋は先行、−は遅れ）。習慣は実施率。
 */
export function Balance() {
  const [data, setData] = useState<{ axes: AxisBalance[]; habits: HabitRate[] } | null>(null);
  useEffect(() => {
    api<{ axes: AxisBalance[]; habits: HabitRate[] }>("/balance")
      .then(setData)
      .catch(() => setData({ axes: [], habits: [] }));
  }, []);
  if (!data || (data.axes.length === 0 && data.habits.length === 0)) return null;

  return (
    <ul className="balance-list">
      {data.axes.map((a) => {
        const gap = Math.round((a.done - a.pace.expected) * 10) / 10;
        return (
          <li key={a.axis} className={a.pace.status} style={{ "--axis": axisColor(a.axis) } as React.CSSProperties}>
            <div className="balance-head">
              <span className="axis">{a.axis}</span>
              <span className="balance-num">
                <b>{a.pace.percent}%</b> {a.done}/{a.planned}回
              </span>
            </div>
            <div className="bar">
              <div className="bar-done" style={{ width: `${a.pace.percent}%` }} />
              {a.planned > 0 && <div className="bar-pace" style={{ left: `${Math.min(100, (a.pace.expected / a.planned) * 100)}%` }} />}
            </div>
            <div className="balance-sub">
              残り{a.pace.daysLeft}日 · あと{a.pace.remaining}回 · ペース {gap >= 0 ? `+${gap}` : `−${-gap}`}
            </div>
          </li>
        );
      })}
      {data.habits.map((h) => (
        <li key={h.axis} style={{ "--axis": axisColor(h.axis) } as React.CSSProperties}>
          <div className="balance-head">
            <span className="axis">{h.title}</span>
            <span className="balance-num">
              <b>{h.percent}%</b> {h.done}/{h.days}日
            </span>
          </div>
          <div className="bar">
            <div className="bar-done" style={{ width: `${h.percent}%` }} />
          </div>
        </li>
      ))}
    </ul>
  );
}
