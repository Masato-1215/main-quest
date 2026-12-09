// アプリが扱うデータの形。
// ここには「誰のデータか」に関係する値（軸の名前や回数など）を一切書かない。
// それらはすべてユーザーのデータとして保存する。

/** すべてのデータに共通する項目。同期（将来のクラウド保存）で「どれが新しいか」を判断するのに使う。 */
export type Entity = {
  id: string;
  createdAt: string; // ISO 8601 の日時
  updatedAt: string;
};

/** 軸：ユーザーが並行して進める分野（例：本業、個人開発、作家）。 */
export type Axis = Entity & {
  name: string;
  color: string;
  order: number;
};

/** 最終ゴール（例：30歳の姿）。 */
export type FinalGoal = Entity & {
  axisId: string;
  year: number;
  goal: string;
};

/** 年ごとの目印。 */
export type YearlyMilestone = Entity & {
  axisId: string;
  year: number;
  milestone: string;
  measure: string;
};

/** 四半期の目標。 */
export type QuarterlyGoal = Entity & {
  axisId: string;
  quarter: string; // "2027-Q1"
  goal: string;
  doneWhen: string;
};

/** 月ごとの、軸ごとの目標回数。 */
export type MonthPlan = Entity & {
  month: string; // "2027-01"
  targets: { axisId: string; sessions: number }[];
};

export type MonthlyGoalStatus = "open" | "done" | "dropped";

/** 月の目標。四半期の目標とは「同じ軸」と「その月が属する四半期」でつながる。 */
export type MonthlyGoal = Entity & {
  axisId: string;
  month: string; // "2027-01"
  goal: string;
  doneWhen: string;
  status: MonthlyGoalStatus;
};

/** 作業した記録。月の目標を取り込み直しても消えないよう、軸だけを持つ。 */
export type WorkLog = Entity & {
  date: string; // "2027-01-15"
  axisId: string;
  note?: string;
};

/** 毎日の習慣（例：英語 30分）。 */
export type Habit = Entity & {
  name: string;
  minutesPerDay?: number;
  active: boolean;
  order: number;
};

/** 毎日の習慣をやった印。 */
export type HabitCheck = Entity & {
  habitId: string;
  date: string; // "2027-01-15"
};

/** 保存するデータの種類と、その型の対応表。保存の窓口と書き出しファイルで共通に使う。 */
export type Collections = {
  axes: Axis;
  finalGoals: FinalGoal;
  yearlyMilestones: YearlyMilestone;
  quarterlyGoals: QuarterlyGoal;
  monthPlans: MonthPlan;
  monthlyGoals: MonthlyGoal;
  workLogs: WorkLog;
  habits: Habit;
  habitChecks: HabitCheck;
};

export type CollectionName = keyof Collections;

export const COLLECTION_NAMES: CollectionName[] = [
  "axes",
  "finalGoals",
  "yearlyMilestones",
  "quarterlyGoals",
  "monthPlans",
  "monthlyGoals",
  "workLogs",
  "habits",
  "habitChecks",
];
