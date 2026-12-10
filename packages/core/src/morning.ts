/**
 * 毎朝の処理（前日の判定、今日のクエスト作成、通知）を、今走らせるかどうか。
 *
 * 定時実行は15分ごとに起きる。決めた時刻を過ぎていて、今日まだ走っていなければ走らせる。
 * 「過ぎていれば」にしているので、定時実行が1回抜けても、次の回で取り返せる。
 */
import type { LocalDate } from "./date";

const TIME = /^([01]\d|2[0-3]):[0-5]\d$/;

/** "07:00" のような時刻として正しいか */
export function isValidTime(time: string): boolean {
  return TIME.test(time);
}

export function isMorningDue(args: {
  /** 利用者の地域での今日 */
  today: LocalDate;
  /** 利用者の地域での今の時刻（"07:05"） */
  now: string;
  /** 毎朝の時刻（"07:00"） */
  notifyTime: string;
  /** 最後に毎朝の処理をした日。まだなら null */
  lastRun: LocalDate | null;
}): boolean {
  if (!isValidTime(args.notifyTime)) return false;
  if (args.lastRun !== null && args.lastRun >= args.today) return false;
  return args.now >= args.notifyTime;
}
