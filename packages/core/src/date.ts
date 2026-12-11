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

/** その月の最後の日（"2026-12" → "2026-12-31"） */
export function lastDayOf(month: string): LocalDate {
  const [y, m] = month.split("-").map(Number) as [number, number];
  const d = new Date(Date.UTC(y, m, 0));
  return d.toISOString().slice(0, 10);
}

/** a の日から b の日まで何日あるか（同じ日なら 0、b が前なら負） */
export function daysBetween(a: LocalDate, b: LocalDate): number {
  return Math.round((Date.parse(`${b}T00:00:00Z`) - Date.parse(`${a}T00:00:00Z`)) / 86_400_000);
}

/** n 日後の日付（n が負なら前） */
export function addDays(date: LocalDate, n: number): LocalDate {
  const d = new Date(`${date}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
}

/** 曜日（0 = 日曜 … 6 = 土曜）。暦の上の日付から出すので、地域に左右されない */
export function weekdayOf(date: LocalDate): number {
  return new Date(`${date}T00:00:00Z`).getUTCDay();
}
