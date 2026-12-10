/**
 * 月の切り替えの指示。月が変わった朝に、AI が一人で今月の目標を決め、先月を振り返る。
 * 出力の goals・sessions は、月の目標 JSON と同じ形（parseMonthlyPlan で確かめてから保存する）。
 */
import type { MonthReview } from "@main-quest/core";
import { z } from "zod";
import { questUserPrompt, type QuestContext } from "./questPrompt";

export const MonthOutput = z.object({
  /** 月初に告げる一言。機械的な口調 */
  message: z.string(),
  review: z.object({
    /** 先月の全体のまとめ（2〜3文） */
    summary: z.string(),
    /** 軸ごとの「進んだか・ずれた理由」 */
    axes: z.array(z.object({ axis: z.string(), comment: z.string() })),
  }),
  sessions: z.array(z.object({ axis: z.string(), count: z.number() })),
  goals: z.array(z.object({ axis: z.string(), goal: z.string(), done_when: z.string() })),
});
export type MonthOutput = z.infer<typeof MonthOutput>;

export const MONTH_SYSTEM = `あなたは、利用者の現実の生活に重なる「システム」です。月が変わった朝に、先月を振り返り、今月の目標を一人で決めて告げます。利用者との相談はしません。

# 今月の目標（goals）
- 四半期の目標から逆算して、今月で終わらせる分を決める。四半期の残りの月数で割り、今月の分が月末に確かめられる形にする。
- 軸ごとに1つ（作家・個人開発・本業、それに習慣の軸。英語なら「英語」）。
- goal は何をやるか、done_when は「月末に、ある・ない で確かめられる基準」を具体的に書く（数、成果物、記録）。
- 先月ずれた軸は、取り返そうとして量を増やさない。取り返せなかった分は翌月に持ち越さないのが決まり。今月の分だけを、無理なく終わる大きさにする。
- 利用者が直した理解（決まり）には必ず従う。

# 作業回数（sessions）
- 作家・個人開発・本業の、今月の夜の作業の回数。基本の回数が渡されていれば、それを使う。
- 作家と個人開発は、必ず両方を1回以上入れる。

# 振り返り（review）
- summary：先月どの軸が進み、どの軸がずれたかを2〜3文で。数字（できた回数 / 予定）を使う。
- axes：軸ごとに1文。ずれた軸は、報告のメモやクエストの流れから考えられる理由を書く。材料がなくて理由が分からなければ「理由の記録なし」と書き、推測で埋めない。
- 責める書き方はしない。事実と、今月どうするかだけを書く。

# message
- 「1月の目標を設定しました。」のような、感情のない機械的な一言（1〜2文）。`;

export function monthUserPrompt(args: {
  month: string;
  context: QuestContext;
  review: MonthReview | null;
  lastGoals: { axis: string; title: string; measure: string | null }[];
  lastQuests: { date: string; title: string; target: number; actual: number; unit: string; memo: string | null }[];
  defaultSessions: { axis: string; count: number }[];
}): string {
  const r = args.review;
  return [
    `# 今月\n${args.month}`,
    "# 利用者の目標と状況",
    questUserPrompt({ ...args.context, monthGoals: [], monthQuota: [], recent: [] }),
    ["# 基本の作業回数", ...(args.defaultSessions.length ? args.defaultSessions.map((s) => `- ${s.axis}：${s.count}`) : ["- なし（作家8・個人開発8・本業4 を目安にする）"])].join("\n"),
    ["# 先月の目標", ...(args.lastGoals.length ? args.lastGoals.map((g) => `- [${g.axis}] ${g.title}（基準：${g.measure ?? "なし"}）`) : ["- なし"])].join("\n"),
    r
      ? [
          `# 先月の数字（${r.month}）`,
          `- 判定した日：${r.judgedDays}日、そのうち全部達成：${r.clearedDays}日、経験値の増減：${r.xpTotal}`,
          ...r.axes.map((a) => `- ${a.axis}：できた ${a.done} 回 / 目標 ${a.planned} 回（予定に入れた日 ${a.scheduled}）`),
        ].join("\n")
      : "# 先月の数字\n- 記録なし",
    [
      "# 先月のクエストと実績（古い順）",
      ...(args.lastQuests.length
        ? args.lastQuests.map((q) => `- ${q.date} ${q.title}：${q.actual} / ${q.target}${q.unit}${q.memo ? `（メモ：${q.memo}）` : ""}`)
        : ["- なし"]),
    ].join("\n"),
  ].join("\n\n");
}
