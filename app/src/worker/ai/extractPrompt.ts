/**
 * 報告の文から、クエストごとの「できた数」と「ひとことメモ」を抜き出す指示。
 * 単純な処理なので Haiku 5.5 を使う。
 */
import { z } from "zod";

export const ExtractOutput = z.object({
  entries: z.array(
    z.object({
      quest_id: z.number(),
      actual: z.number(),
      memo: z.string(),
    }),
  ),
});

export const EXTRACT_SYSTEM = `利用者が話した（または書いた）その日の報告から、クエストごとの実績を抜き出します。

- 報告に出てくるクエストだけを entries に入れる。触れられていないクエストは入れない。
- actual は、そのクエストの単位でできた数（例：単位が「枚」で「1枚半書いた」なら 1.5）。分の単位で「1時間」なら 60。
- 「全部終わった」「できた」のように数がなければ、そのクエストの目標の数とみなす。「できなかった」は 0。
- memo は、内容や気づきを20字ほどで。なければ空の文字。
- 音声入力の聞き取りの誤りがあり得るので、文脈で一番自然な読み方をする。`;

export function extractUserPrompt(
  quests: { id: number; title: string; target: number; unit: string }[],
  text: string,
): string {
  return [
    "# クエスト",
    ...quests.map((q) => `- quest_id ${q.id}：${q.title}（目標 ${q.target}${q.unit}）`),
    "",
    "# 報告",
    text,
  ].join("\n");
}
