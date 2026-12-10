import { useEffect, useState } from "react";
import { api } from "../api";
import { Window } from "../Window";

interface Goal {
  id: number;
  level: "final" | "yearly" | "quarterly" | "monthly";
  axis: string;
  period: string;
  title: string;
  measure: string | null;
  sessions: number | null;
  status: string;
}
interface GoalsResponse {
  goals: Goal[];
  sessions: { month: string; axis: string; count: number }[];
  habits: {
    id: number;
    name: string;
    axis: string | null;
    note: string | null;
    goal_text: string | null;
    supports_axis: string | null;
  }[];
  defaultSessions: { axis: string; count: number }[];
}

/**
 * 目標の一覧（取り込みの確認用の仮の画面）。
 * 進み具合の表示は後の PR で足す。今は「今月・今の四半期・今年・最終」だけを並べる。
 */
export function Goals() {
  const [data, setData] = useState<GoalsResponse | null>(null);

  useEffect(() => {
    api<GoalsResponse>("/goals").then(setData).catch(() => setData({ goals: [], sessions: [], habits: [], defaultSessions: [] }));
  }, []);

  if (!data) return null;
  if (data.goals.length === 0) {
    return (
      <Window title="目標">
        <p className="system-line">目標が登録されていません。設定から取り込んでください。</p>
      </Window>
    );
  }

  const now = new Date();
  const year = String(now.getFullYear());
  const month = `${year}-${String(now.getMonth() + 1).padStart(2, "0")}`;
  const quarter = `${year}-Q${Math.floor(now.getMonth() / 3) + 1}`;
  const pick = (level: Goal["level"], period?: string) =>
    data.goals.filter((g) => g.level === level && (period === undefined || g.period === period));
  const sessions = data.sessions.filter((s) => s.month === month);
  // 今の期間に目標がなければ（例：12月はロードマップが1月から始まる）、次に来る期間を見せる
  const upcoming = (level: Goal["level"], current: string) =>
    data.goals
      .filter((g) => g.level === level && g.period >= current)
      .map((g) => g.period)
      .sort()[0] ?? current;
  const shownQuarter = upcoming("quarterly", quarter);
  const shownYear = upcoming("yearly", year);

  return (
    <>
      <Window title={`今月 ${month}`}>
        {sessions.length > 0 && (
          <p className="system-line muted">
            作業回数：{sessions.map((s) => `${s.axis} ${s.count}`).join(" / ")}
          </p>
        )}
        <GoalList goals={pick("monthly", month)} />
      </Window>
      <Window title={`四半期 ${shownQuarter}${shownQuarter === quarter ? "" : "（次）"}`}>
        <GoalList goals={pick("quarterly", shownQuarter)} />
      </Window>
      <Window title={`${shownYear}年${shownYear === year ? "" : "（次）"}`}>
        <GoalList goals={pick("yearly", shownYear)} />
      </Window>
      {data.defaultSessions.length > 0 && (
        <Window title="月の基本の作業回数">
          <p className="system-line">
            {data.defaultSessions.map((s) => `${s.axis} ${s.count}`).join(" / ")}
          </p>
        </Window>
      )}
      <Window title="最終ゴール">
        <GoalList goals={pick("final")} />
      </Window>
      {data.habits.length > 0 && (
        <Window title="習慣">
          <ul className="goal-list">
            {data.habits.map((h) => (
              <li key={h.id}>
                <span className="axis">{h.axis ?? h.name}</span>
                {h.name}
                {h.supports_axis && <span className="muted">（{h.supports_axis}のため）</span>}
                {h.note && <div className="muted">{h.note}</div>}
              </li>
            ))}
          </ul>
        </Window>
      )}
    </>
  );
}

function GoalList({ goals }: { goals: Goal[] }) {
  if (goals.length === 0) return <p className="system-line muted">なし</p>;
  return (
    <ul className="goal-list">
      {goals.map((g) => (
        <li key={g.id}>
          <span className="axis">{g.axis}</span>
          {g.title}
          {g.level === "quarterly" && g.sessions !== null && <span className="muted">（{g.sessions}回）</span>}
        </li>
      ))}
    </ul>
  );
}
