/**
 * AI に渡す、利用者の今の状況（目標・作業回数・習慣・最近のクエスト）。
 * 毎日のクエストはもう AI で作らない。月の切り替えと、理解を直す対話で使う。
 */

export interface QuestContext {
  today: string;
  weekday: string;
  workAxis: string | null;
  penaltyCount: number;
  monthGoals: { axis: string; title: string; measure: string | null }[];
  monthQuota: { axis: string; count: number; done: number }[];
  quarterGoals: { axis: string; period: string; title: string; measure: string | null }[];
  yearGoals: { axis: string; period: string; title: string; measure: string | null }[];
  finalGoals: { axis: string; title: string }[];
  habits: { name: string; axis: string | null; note: string | null; goal: string | null }[];
  notes: string[];
  /** 利用者が対話で直した「AI の理解」。必ず従う */
  understandings: string[];
  recent: { date: string; title: string; target: number; unit: string }[];
}

/** AI に渡す材料を、読みやすい文章にまとめる */
export function questUserPrompt(c: QuestContext): string {
  const lines: string[] = [];
  const list = <T,>(items: T[], f: (x: T) => string) => (items.length ? items.map((x) => `- ${f(x)}`) : ["- なし"]);

  lines.push(`# 今日\n${c.today}（${c.weekday}）`);
  lines.push(
    `# 今日の作業\n${
      c.workAxis === null ? "作業日ではない（習慣クエストだけ）" : c.workAxis === "予備" ? "予備日" : `作業日：${c.workAxis}`
    }`,
  );
  lines.push(`# 罰クエストの数\n${c.penaltyCount}`);
  lines.push(["# 今月の目標", ...list(c.monthGoals, (g) => `[${g.axis}] ${g.title}（達成の基準：${g.measure ?? "なし"}）`)].join("\n"));
  lines.push(["# 今月の作業回数（済み / 予定）", ...list(c.monthQuota, (q) => `${q.axis}：${q.done} / ${q.count}`)].join("\n"));
  lines.push(["# 四半期の目標", ...list(c.quarterGoals, (g) => `[${g.axis}] ${g.period} ${g.title}（${g.measure ?? ""}）`)].join("\n"));
  lines.push(["# 年の目標", ...list(c.yearGoals, (g) => `[${g.axis}] ${g.period} ${g.title}（${g.measure ?? ""}）`)].join("\n"));
  lines.push(["# 最終ゴール", ...list(c.finalGoals, (g) => `[${g.axis}] ${g.title}`)].join("\n"));
  lines.push(
    ["# 習慣", ...list(c.habits, (h) => `${h.name}${h.axis ? `（${h.axis}）` : ""}${h.goal ? ` ゴール：${h.goal}` : ""}${h.note ? ` メモ：${h.note}` : ""}`)].join("\n"),
  );
  if (c.notes.length) lines.push(["# ロードマップのメモ", ...c.notes.map((n) => `- ${n}`)].join("\n"));
  if (c.understandings.length) {
    lines.push(["# 利用者が直した理解（必ず従う）", ...c.understandings.map((n) => `- ${n}`)].join("\n"));
  }
  lines.push(["# 最近のクエスト（新しい順）", ...list(c.recent, (q) => `${q.date} ${q.title}（${q.target}${q.unit}）`)].join("\n"));
  return lines.join("\n\n");
}
