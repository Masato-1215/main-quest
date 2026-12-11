import { useEffect, useState } from "react";
import { api } from "../api";
import { axisColor } from "../axis";
import { Window } from "../Window";
import { Balance } from "./Balance";
import { Understanding } from "./Understanding";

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
interface MonthPlan {
  month: string;
  source: "ai" | "fallback" | "imported" | null;
  message: string | null;
  review: {
    month: string;
    axes: { axis: string; planned: number; done: number }[];
    judgedDays: number;
    clearedDays: number;
    xpTotal: number;
    summary: string;
    comments: { axis: string; comment: string }[];
  } | null;
}
interface GoalsResponse {
  plan: MonthPlan | null;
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
 * 目標の一覧と、今月の軸ごとの進み具合。
 * 「今月・今の四半期・今年・最終」を並べ、今月の窓に、どの軸が遅れているかを出す。
 */
export function Goals() {
  const [data, setData] = useState<GoalsResponse | null>(null);

  useEffect(() => {
    api<GoalsResponse>("/goals").then(setData).catch(() => setData({ plan: null, goals: [], sessions: [], habits: [], defaultSessions: [] }));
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
      {data.plan?.message && (data.plan.source !== "imported" || data.plan.review) && (
        <p className="system-line">{data.plan.message}</p>
      )}
      <Window title={`今月 ${month}`}>
        <Balance />
        <GoalList goals={pick("monthly", month)} />
      </Window>
      {data.plan?.review && <Review review={data.plan.review} />}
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
      <Understanding />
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
          <span className="axis" style={{ color: axisColor(g.axis) }}>
            {g.axis}
          </span>
          {g.title}
          {g.level === "quarterly" && g.sessions !== null && <span className="muted">（{g.sessions}回）</span>}
        </li>
      ))}
    </ul>
  );
}

/** 先月の振り返り。数字はアプリが数え、文章は月初に AI が書く */
function Review({ review }: { review: NonNullable<MonthPlan["review"]> }) {
  const comment = (axis: string) => review.comments.find((c) => c.axis === axis)?.comment;
  return (
    <Window title={`先月の振り返り ${review.month}`}>
      <p className="system-line muted">
        判定 {review.judgedDays}日 / 全部達成 {review.clearedDays}日 / 経験値 {review.xpTotal >= 0 ? "+" : ""}
        {review.xpTotal}
      </p>
      {review.summary && <p className="system-line">{review.summary}</p>}
      <ul className="goal-list">
        {review.axes.map((a) => (
          <li key={a.axis}>
            <span className="axis">{a.axis}</span>
            {a.done} / {a.planned}回{comment(a.axis) && <div className="muted">{comment(a.axis)}</div>}
          </li>
        ))}
        {review.comments
          .filter((c) => !review.axes.some((a) => a.axis === c.axis))
          .map((c) => (
            <li key={c.axis}>
              <span className="axis">{c.axis}</span>
              <span className="muted">{c.comment}</span>
            </li>
          ))}
      </ul>
    </Window>
  );
}
