/**
 * 日付の計算。
 *
 * 判定の締め切りや「今日のクエスト」は、サーバーの時計（UTC）ではなく
 * ユーザーの住んでいる地域の日付で決まる。例えば日本の朝7時は UTC では前日の22時。
 * ここでは「ある瞬間が、ある地域では何日の何時か」を求める関数だけを置く。
 */

/** "2026-12-21" のような形の日付（地域の暦の上の日付） */
export type LocalDate = string;

/** ある瞬間が、指定した地域で何日か（YYYY-MM-DD）を返す */
export function toLocalDate(instant: Date, timeZone: string): LocalDate {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(instant);
  const get = (type: string) => parts.find((p) => p.type === type)?.value ?? "";
  return `${get("year")}-${get("month")}-${get("day")}`;
}

/** ある瞬間が、指定した地域で何時何分か（"07:30" の形）を返す */
export function toLocalTime(instant: Date, timeZone: string): string {
  const parts = new Intl.DateTimeFormat("en-GB", {
    timeZone,
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  }).formatToParts(instant);
  const get = (type: string) => parts.find((p) => p.type === type)?.value ?? "";
  return `${get("hour")}:${get("minute")}`;
}

/** "2026-12" のような月を返す。月替わりのリセットに使う */
export function monthOf(date: LocalDate): string {
  return date.slice(0, 7);
}

/** "2027-01" の前の月（"2026-12"） */
export function prevMonth(month: string): string {
  const [y, m] = month.split("-").map(Number) as [number, number];
  return m === 1 ? `${y - 1}-12` : `${y}-${String(m - 1).padStart(2, "0")}`;
}

/** その月の1日（"2027-01" → "2027-01-01"） */
export function firstDayOf(month: string): LocalDate {
  return `${month}-01`;
}
