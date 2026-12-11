/**
 * ルールの数字。ここを変えると、経験値や罰の重さが変わる。
 * 使いながら調整する前提で、1か所にまとめている。
 */
export const RULES = {
  /** クエストを全部やったときにもらえる経験値（種類ごと） */
  questXp: { goal: 30, habit: 10, penalty: 15 },
  /** その日が未達成のときに減る経験値の最大（全く手をつけなかったとき）。達成度に応じて軽くなる */
  failPenaltyXp: 50,
  /**
   * 罰クエストが積み上がる上限（雪だるまの最大）。
   * 2026-12-10：本人の判断で上限なし（Infinity）。月が変われば 0 に戻る。上限を戻すなら、ここに数を書く
   */
  maxPenaltyQuests: Infinity as number,
  /** 現実の節目でもらえる経験値 */
  milestoneXp: { major: 500, minor: 150 },
  /** レベル n から n+1 に上がるのに必要な経験値 = levelStep × n */
  levelStep: 100,
  /** 作業日の目標クエストの長さ（分）。2026-12-11：本人の希望で60分 */
  goalMinutes: 60,
  /** 数字の入っていない習慣の、1日の目標（1回やる） */
  habitDefault: { target: 1, unit: "回" },
} as const;
