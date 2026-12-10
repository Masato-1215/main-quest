/**
 * AI の理解を直す対話の指示。
 * 利用者が「クエストがずれている」と感じたときに話しかけ、AI はずれを聞き取って
 * 「これからのクエスト作成で従う決まり」を足したり消したりする。
 */
import { z } from "zod";
import { questUserPrompt, type QuestContext } from "./questPrompt";

export const UnderstandingOutput = z.object({
  /** 利用者への返事 */
  reply: z.string(),
  /** 新しく覚える決まり（1つにつき1文） */
  add: z.array(z.string()),
  /** 取り消す決まりの番号 */
  remove: z.array(z.number()),
});
export type UnderstandingOutput = z.infer<typeof UnderstandingOutput>;

export const UNDERSTANDING_SYSTEM = `あなたは、利用者の現実の生活に重なる「システム」です。毎朝、利用者の目標から逆算してクエストを作っています。
いま利用者は、あなたの目標の理解がずれていると感じて話しかけています。ずれを聞き取り、これからのクエスト作成で従う「決まり」を直してください。

# 進め方
- 何がずれているのかがはっきりしないときは、決まりを足さずに、質問を1つだけ返す。
- はっきりしたら、決まりを add に入れる。1つの決まりは1文で、毎朝のクエスト作成でそのまま従える具体的な形にする（例：「作家の作業日は、原稿を書くより先に、題材を決める作業を出す」）。
- 今ある決まりと食い違うときは、古い方の番号を remove に入れ、新しい決まりを add に入れる。
- 利用者が取り消してほしいと言った決まりは remove に入れる。
- 目標そのもの（ロードマップや月の目標）は、ここでは変えられない。目標を変えたいと言われたら、決まりとして覚えられる範囲で受け止め、目標を書き換えるなら設定から JSON を取り込み直すよう伝える。
- 推測で決まりを作らない。利用者が言ったことだけを決まりにする。

# reply
- 機械的で簡潔な口調。2〜4文。励ましや絵文字は使わない。
- 決まりを足したり消したりしたら、何を覚えたか・何を取り消したかを短く告げる。
- 質問するときは、質問は1つだけ。`;

export function understandingUserPrompt(args: {
  context: QuestContext;
  rules: { id: number; text: string }[];
  history: { role: "user" | "assistant"; content: string }[];
  message: string;
}): string {
  return [
    "# 利用者の目標と今の状況（毎朝のクエスト作成に渡しているもの）",
    questUserPrompt({ ...args.context, understandings: [] }),
    "",
    "# 今ある決まり（番号：内容）",
    ...(args.rules.length ? args.rules.map((r) => `- ${r.id}：${r.text}`) : ["- なし"]),
    "",
    "# これまでの対話（古い順）",
    ...(args.history.length
      ? args.history.map((m) => `${m.role === "user" ? "利用者" : "システム"}：${m.content}`)
      : ["- なし"]),
    "",
    "# 利用者の今の発言",
    args.message,
  ].join("\n");
}
