// アプリが扱うデータの形。
// ここには「誰のデータか」に関係する値（ルートの名前や回数など）を一切書かない。
// それらはすべてユーザーが画面で入れるデータとして保存する。

/** すべてのデータに共通する項目。将来のクラウド同期で「どれが新しいか」を判断するのに使う。 */
export type Entity = {
  id: string;
  createdAt: string; // ISO 8601 の日時
  updatedAt: string;
};

/** ルート：並行して進める分野（例：作家、個人開発、本業）。 */
export type Axis = Entity & {
  name: string;
  color: string;
  order: number;
  /** このルートで守るルール（制約）を1つ。例："夜22時以降はやらない"。任意。 */
  rule?: string;
};

/**
 * 目標の段階。上から順に大きい。
 * - ending  : エンディング（最終ゴール）
 * - chapter : 章（年ごとの目印）
 * - boss    : ボス（四半期の目標）
 * - quest   : クエスト（月の目標）
 */
export type GoalLevel = "ending" | "chapter" | "boss" | "quest";

export type GoalStatus = "open" | "done" | "dropped";

/**
 * 目標。すべての段階を1つの形で持ち、parentId で上の目標につなぐ（木の形）。
 * 1つの形にしておくと、段階を増やしたり減らしたりしても作りを変えずに済む。
 * 入力は「タイトル1行」が基本で、クリア条件は書きたいときだけ。
 */
export type Goal = Entity & {
  axisId: string;
  level: GoalLevel;
  parentId?: string;
  title: string;
  doneWhen?: string;
  /** いつの目標か。ending: "2036"、chapter: "2027"、boss: "2027-Q1"、quest: "2027-01" */
  period: string;
  status: GoalStatus;
  doneAt?: string; // CLEAR にした日時
};

/** 月ごとの、ルートごとの出撃の目標回数。 */
export type MonthPlan = Entity & {
  month: string; // "2027-01"
  targets: { axisId: string; sessions: number }[];
};

/** 出撃した記録。 */
export type WorkLog = Entity & {
  date: string; // "2027-01-15"
  axisId: string;
  note?: string;
};

/** デイリー：毎日こなすもの（例：英語 30分）。 */
export type Habit = Entity & {
  name: string;
  minutesPerDay?: number;
  active: boolean;
  order: number;
};

export type HabitCheck = Entity & {
  habitId: string;
  date: string;
};

/**
 * 修練：目標には直接つながらないが、自分を強くするもの（読書、筋トレ、アイデア出しなど）。
 * 積み重ねると「能力（stat）」が上がる。能力の名前はユーザーが決める。
 */
export type Training = Entity & {
  name: string;
  stat: string; // 例："知力"
  active: boolean;
  order: number;
};

export type TrainingLog = Entity & {
  trainingId: string;
  date: string;
};

export type HeroClass = "knight" | "mage" | "paladin" | "healer";

/** 主人公の設定。1人分だけ持つ（id は "hero"）。 */
export type Profile = Entity & {
  heroClass: HeroClass;
  /** アイデンティティ文。例："私は毎日少しずつでも作り続ける人間だ"。任意。 */
  identity?: string;
  /** 影のエンディング：何も変えなかった未来。任意。 */
  shadowEnding?: string;
};

/** 月の振り返り（冒険の記録）。month は振り返った月。 */
export type Review = Entity & {
  month: string; // "2027-01"
  /** 来月の修正（1つだけ）。任意。 */
  fix?: string;
};

/** 保存するデータの種類と、その型の対応表。保存の窓口と書き出しファイルで共通に使う。 */
export type Collections = {
  axes: Axis;
  goals: Goal;
  monthPlans: MonthPlan;
  workLogs: WorkLog;
  habits: Habit;
  habitChecks: HabitCheck;
  trainings: Training;
  trainingLogs: TrainingLog;
  profiles: Profile;
  reviews: Review;
};

export type CollectionName = keyof Collections;

export const COLLECTION_NAMES: CollectionName[] = [
  "axes",
  "goals",
  "monthPlans",
  "workLogs",
  "habits",
  "habitChecks",
  "trainings",
  "trainingLogs",
  "profiles",
  "reviews",
];
