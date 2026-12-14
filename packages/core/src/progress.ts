/**
 * 判定・罰クエスト・経験値・レベル・能力値の計算。
 *
 * 1日の流れ（毎朝、前日の分をまとめて計算する）：
 *   1. judgeDay     … 前日のクエストごとの達成度と、その日が達成か未達成かを決める
 *                     （2026-12-14 から：少しでもやったクエストは達成扱い。0 のクエストがあれば未達成）
 *   2. dayXp        … もらえる経験値（やった量に比例、最大 RULES.maxXpRatio 倍）と、未達成なら減る経験値を出す
 *   3. nextPenalty  … 翌日に積む罰クエストの数を決める（月が変わったら 0 に戻す）
 *   4. applyDay     … 1〜3 をまとめて、プレイヤーの状態（経験値・能力値）を更新する。
 *                     クエスト以外にやったこと（extras）の経験値もここで足す（達成・罰には関わらない）
 *
 * どの関数も、渡された値だけから結果を作る（DB・AI・時計を見ない）。
 */
import { extraXp } from "./axes";
import { monthOf, type LocalDate } from "./date";
import { RULES } from "./rules";

// ---- 能力値 ----

/** 能力値は全員共通の固定5種。ユーザーは変えられない */
export const STATS = {
  creativity: "創造力", // 開発・執筆など、ないものを作って形にする
  intellect: "知力", // 資格の勉強、読書、語学などの学び
  vitality: "体力", // 筋トレなど体を鍛える
  endurance: "忍耐力", // 習慣クエストを毎日こなす
  charm: "魅力", // 人と関わる・伝える・発信する
} as const;
export type StatKey = keyof typeof STATS;
export const STAT_KEYS = Object.keys(STATS) as StatKey[];

// ---- 入力の形 ----

export type QuestKind = "goal" | "habit" | "penalty";

export interface Quest {
  id: string;
  kind: QuestKind;
  /** 数字の目標（例：原稿2枚なら 2） */
  target: number;
  /** どの能力値を伸ばすか（AI が決める）。習慣クエストには忍耐力が必ず加わる */
  stats: StatKey[];
}

export interface Report {
  questId: string;
  /** 実際にできた数（例：原稿1.5枚なら 1.5） */
  actual: number;
}

export interface PlayerState {
  xp: number;
  stats: Record<StatKey, number>;
}

export const NEW_PLAYER: PlayerState = {
  xp: 0,
  stats: { creativity: 0, intellect: 0, vitality: 0, endurance: 0, charm: 0 },
};

// ---- 1. 判定 ----

export interface QuestJudgement {
  questId: string;
  /** 達成度（0〜1）。目標より多くできても 1 で止める。その日の達成度と軸の進み具合に使う */
  ratio: number;
  /** 経験値の倍率（0〜RULES.maxXpRatio）。15分/30分なら 0.5、45分/30分なら 1.5 */
  xpRatio: number;
}

export interface DayJudgement {
  quests: QuestJudgement[];
  /** その日の達成度（クエストの達成度の平均。クエストがなければ 1） */
  ratio: number;
  /** 0 のクエストが1つもないか（少しでもやれば、そのクエストは達成扱い） */
  cleared: boolean;
}

/** 報告がないクエストは 0（何もしなかった）として扱う */
export function judgeDay(quests: Quest[], reports: Report[]): DayJudgement {
  const judged = quests.map((q) => {
    const actual = reports
      .filter((r) => r.questId === q.id)
      .reduce((sum, r) => sum + Math.max(0, r.actual), 0);
    const raw = q.target <= 0 ? 1 : actual / q.target;
    return { questId: q.id, ratio: Math.min(1, raw), xpRatio: Math.min(RULES.maxXpRatio, raw) };
  });
  const ratio = judged.length === 0 ? 1 : judged.reduce((s, j) => s + j.ratio, 0) / judged.length;
  return { quests: judged, ratio, cleared: judged.every((j) => j.ratio > 0) };
}

// ---- 2. 経験値 ----

export interface DayXp {
  /** クエストでもらえた経験値（やった量に比例。途中までなら少なく、多くやれば最大2倍） */
  earned: number;
  /** 未達成で減る経験値（達成度が高いほど小さい）。達成なら 0 */
  lost: number;
  /** 能力値ごとの伸び */
  statGains: Record<StatKey, number>;
}

export function dayXp(quests: Quest[], judgement: DayJudgement): DayXp {
  const statGains = { ...NEW_PLAYER.stats };
  let earned = 0;

  for (const quest of quests) {
    const xpRatio = judgement.quests.find((j) => j.questId === quest.id)?.xpRatio ?? 0;
    const xp = Math.floor(RULES.questXp[quest.kind] * xpRatio);
    earned += xp;

    // 能力値：もらえた経験値を、そのクエストが伸ばす能力値で分ける
    const stats = statsOf(quest);
    if (stats.length === 0) continue;
    const share = Math.floor(xp / stats.length);
    for (const s of stats) statGains[s] += share;
  }

  const lost = judgement.cleared ? 0 : Math.round(RULES.failPenaltyXp * (1 - judgement.ratio));
  return { earned, lost, statGains };
}

/** 習慣クエストは「毎日こなすこと」そのものが忍耐力になるので、必ず忍耐力を足す */
function statsOf(quest: Quest): StatKey[] {
  const unique = [...new Set(quest.stats)];
  if (quest.kind === "habit" && !unique.includes("endurance")) unique.push("endurance");
  return unique;
}

// ---- 3. 罰クエスト ----

/**
 * 翌日に積む罰クエストの数。
 * - 達成した日の翌日は 0（罰はなくなる）
 * - 未達成なら、その日の罰クエストの数 + 1（雪だるま式に増える。上限は RULES.maxPenaltyQuests（今はなし））
 * - 翌日が別の月なら 0（月が変わったらリセット）
 */
export function nextPenalty(args: {
  day: LocalDate;
  nextDay: LocalDate;
  cleared: boolean;
  penaltyToday: number;
}): number {
  if (monthOf(args.day) !== monthOf(args.nextDay)) return 0;
  if (args.cleared) return 0;
  return Math.min(RULES.maxPenaltyQuests, args.penaltyToday + 1);
}

// ---- 4. まとめて状態を更新 ----

export interface DayResult {
  judgement: DayJudgement;
  xp: DayXp;
  /** 経験値の増減（earned − lost） */
  xpDelta: number;
  before: PlayerState;
  after: PlayerState;
  levelBefore: number;
  levelAfter: number;
  penaltyNext: number;
  /** クエスト以外にやったことでもらった経験値 */
  extraEarned: number;
}

export function applyDay(args: {
  state: PlayerState;
  day: LocalDate;
  nextDay: LocalDate;
  quests: Quest[];
  reports: Report[];
  /** クエスト以外にやったこと（自分で記録した作業） */
  extras?: { axis: string }[];
}): DayResult {
  const judgement = judgeDay(args.quests, args.reports);
  const xp = dayXp(args.quests, judgement);
  const extra = extraXp(args.extras ?? []);
  const penaltyToday = args.quests.filter((q) => q.kind === "penalty").length;

  // 経験値は 0 より下がらない。能力値は下がらない（積み上げた力は消えない）
  const after: PlayerState = {
    xp: Math.max(0, args.state.xp + xp.earned + extra.earned - xp.lost),
    stats: { ...args.state.stats },
  };
  for (const s of STAT_KEYS) after.stats[s] += xp.statGains[s] + extra.statGains[s];

  return {
    judgement,
    xp,
    xpDelta: after.xp - args.state.xp,
    before: args.state,
    after,
    levelBefore: levelOf(args.state.xp),
    levelAfter: levelOf(after.xp),
    penaltyNext: nextPenalty({ day: args.day, nextDay: args.nextDay, cleared: judgement.cleared, penaltyToday }),
    extraEarned: extra.earned,
  };
}

/** 現実の節目（資格合格、作品の完成、習慣の数字のゴール到達など）でもらう経験値 */
export function milestoneXp(size: "major" | "minor"): number {
  return RULES.milestoneXp[size];
}

// ---- レベル ----

/**
 * 経験値からレベルを出す。レベル1は 0、レベル2は 100、レベル3は 300、レベル4は 600…
 * （n から n+1 へは levelStep × n 必要。上に行くほど上がりにくい）
 */
export function levelOf(xp: number): number {
  let level = 1;
  while (xp >= xpForLevel(level + 1)) level++;
  return level;
}

/** レベル n になるのに必要な経験値の合計 */
export function xpForLevel(level: number): number {
  return (RULES.levelStep * (level - 1) * level) / 2;
}

// ---- 試運転 ----

/**
 * 試運転の日か。本格開始の日（startDate）より前の日は、判定しても
 * 経験値・能力値・罰クエスト・軸の進み具合に何も残さない。startDate がなければ試運転はない
 */
export function isTrialDay(date: LocalDate, startDate: LocalDate | null): boolean {
  return startDate !== null && date < startDate;
}
