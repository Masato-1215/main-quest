// 画面に出す呼び方をここに集める。
// データの名前（axis, goal など）は変えず、見せ方だけを RPG の言葉にする。
// 1か所にまとめておくと、あとで世界観を切り替えたり、英語版を作ったりしやすい。

import type { GoalLevel } from "../domain/types";

export const W = {
  appName: "MAIN QUEST",
  home: "拠点",
  axis: "ルート",
  session: "出撃",
  sessionDone: "出撃済",
  habit: "デイリー",
  training: "修練",
  stat: "能力",
  roadmap: "冒険の地図",
  menu: "メニュー",
  doneWhen: "クリア条件",
  save: "セーブデータ",
  clear: "CLEAR",
  drop: "撤退",
  shadow: "影のエンディング",
  shadowQuestion: "何も変えなければ、5年後の普通の火曜日はどうなっている？",
  identity: "アイデンティティ",
  rule: "ルール",
  review: "冒険の記録",
  level: {
    ending: "エンディング",
    chapter: "章",
    boss: "ボス",
    quest: "クエスト",
  } satisfies Record<GoalLevel, string>,
  /** 各段階が何を表すか。地図の入力欄と「あそびかた」で使う。 */
  levelMeaning: {
    ending: "最終ゴール。何年も先にたどり着きたい姿",
    chapter: "1年の目印。エンディングに近づくための今年の到達点",
    boss: "3か月（四半期）で倒す目標。下のクエストをCLEARするとHPが減る",
    quest: "今月やること。1か月で終わる大きさにする",
  } satisfies Record<GoalLevel, string>,
  /** 各段階の入力欄の例。長文ではなく1行で書けることを伝える。 */
  example: {
    ending: "例：出版社から小説を出している",
    chapter: "例：新人賞に長編を1作出す",
    boss: "例：長編のプロットを完成させる",
    quest: "例：第1章を書き上げる",
  } satisfies Record<GoalLevel, string>,
} as const;

export const LEVELS: GoalLevel[] = ["ending", "chapter", "boss", "quest"];
