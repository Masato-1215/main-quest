import { useEffect, useState } from "react";
import { api } from "../api";
import { Window } from "../Window";

interface Status {
  level: number;
  xp: number;
  levelXp: number;
  nextLevelXp: number;
  stats: { key: string; label: string; value: number }[];
  history: { date: string; cleared: boolean; ratio: number; xpDelta: number; penaltyNext: number }[];
}

/** プレイヤーのステータス：レベル・経験値・能力値と、最近の判定 */
export function Status() {
  const [s, setS] = useState<Status | null>(null);
  useEffect(() => {
    api<Status>("/status").then(setS);
  }, []);
  if (!s) return null;

  const span = s.nextLevelXp - s.levelXp;
  const into = s.xp - s.levelXp;
  const statMax = Math.max(100, ...s.stats.map((x) => x.value));

  return (
    <>
      <Window title="STATUS">
        <div className="level">
          <span className="level-label">LV</span>
          <span className="level-value">{s.level}</span>
        </div>
        <div className="bar xp-bar">
          <div className="bar-done" style={{ width: `${(into / span) * 100}%` }} />
        </div>
        <p className="system-line muted">
          経験値 {s.xp}　次のレベルまで {s.nextLevelXp - s.xp}
        </p>
      </Window>
      <Window title="能力値">
        <ul className="stat-list">
          {s.stats.map((x) => (
            <li key={x.key}>
              <span className="stat-label">{x.label}</span>
              <div className="bar">
                <div className="bar-done" style={{ width: `${(x.value / statMax) * 100}%` }} />
              </div>
              <span className="stat-value">{x.value}</span>
            </li>
          ))}
        </ul>
      </Window>
      <Window title="判定の記録">
        {s.history.length === 0 ? (
          <p className="system-line muted">まだ判定した日はありません。翌朝にクエストを受け取ると、前日が判定されます。</p>
        ) : (
          <ul className="history-list">
            {s.history.map((h) => (
              <li key={h.date} className={h.cleared ? "cleared" : "failed"}>
                <span>{h.date.slice(5).replace("-", "/")}</span>
                <span>{h.cleared ? "達成" : "未達成"}</span>
                <span>{Math.round(h.ratio * 100)}%</span>
                <span className="xp">{h.xpDelta >= 0 ? `+${h.xpDelta}` : h.xpDelta}</span>
              </li>
            ))}
          </ul>
        )}
      </Window>
    </>
  );
}
