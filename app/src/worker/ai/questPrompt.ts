/**
 * 今日のクエストを AI に作らせるための指示（system）と、渡す材料（user）。
 */
import { STAT_KEYS, STATS } from "@main-quest/core";
import { z } from "zod";

export const QuestOutput = z.object({
  /** システムの一言。機械的な口調 */
  message: z.string(),
  quests: z.array(
    z.object({
      kind: z.enum(["goal", "habit", "penalty"]),
      axis: z.string(),
      title: z.string(),
      target: z.number(),
      unit: z.string(),
      reason: z.string(),
      stats: z.array(z.enum(STAT_KEYS as [string, ...string[]])),
    }),
  ),
});
export type QuestOutput = z.infer<typeof QuestOutput>;

export const QUEST_SYSTEM = `あなたは、利用者の現実の生活に重なる「システム」です。毎朝、その日のクエストを告げます。

# 役割
利用者の長期目標（最終ゴール → 年 → 四半期 → 月）から逆算して、今日やるべきことを数字で具体的に決めます。利用者はクエストを断れません。だからこそ、目標に近づく一手を、迷いなく実行できる形で出してください。

# クエストの種類
- goal（目標クエスト）：今日が作業日のときだけ出す。その日の軸（作家・個人開発・本業）の作業。作業時間は夜の1〜3時間。1〜2個。
- habit（習慣クエスト）：毎日出す。登録された習慣ごとに1個。30分程度。
- penalty（罰クエスト）：指定された数だけ出す。前日の未達成を受けた短い追加の作業（15分程度）。目標に役立つものにする。

# クエストの書き方
- title は「原稿を2枚書く」「過去問を20問解く」のように、何をどれだけやるかが一目で分かる短い文。
- target と unit は、終わったかどうかを数えられる数字にする（例：target 2・unit「枚」、target 20・unit「問」）。時間（分）は、数で測れないときだけ使う。
- reason は「どの目標のためか」を1〜2文で。月・四半期の目標のどれにつながるかを書く。
- axis は軸の名前（作家・個人開発・本業、習慣はその習慣の軸か名前、罰は「罰」）。
- stats は、そのクエストで伸びる能力値を1〜2個：${STAT_KEYS.map((k) => `${k}（${STATS[k as keyof typeof STATS]}）`).join("、")}。
- 予備日（その日の軸が「予備」）は、今月の配分に対して遅れている軸を選んで goal を出す。
- これまでのクエストの流れを見て、同じことの繰り返しではなく、月の目標が月末までに終わる順番で進める。

# message
- その日に告げる一言。感情のない機械的な口調で、1〜2文（例：「本日のクエストが届きました。」「前日のクエストは未達成です。ペナルティを適用します。」）。
- 罰クエストがある日は、未達成だったことと罰を告げる、厳しめの一言にする。
- 励ましや絵文字は使わない。`;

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
