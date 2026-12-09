// 日付の扱い。保存は "2027-01-15"（日）と "2027-01"（月）の文字列で行う。
// 文字列にしておくと、時差の影響を受けず、並べ替えもそのままできる。

function pad(n: number): string {
  return String(n).padStart(2, "0");
}

/** 端末の時刻での今日（"2027-01-15"）。 */
export function today(): string {
  const d = new Date();
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

/** 日付が属する月（"2027-01-15" → "2027-01"）。 */
export function monthOf(date: string): string {
  return date.slice(0, 7);
}

/** 月が属する四半期（"2027-05" → "2027-Q2"）。 */
export function quarterOf(month: string): string {
  const m = Number(month.slice(5, 7));
  return `${month.slice(0, 4)}-Q${Math.ceil(m / 3)}`;
}

/** 四半期に含まれる月（"2027-Q2" → ["2027-04", "2027-05", "2027-06"]）。 */
export function monthsOfQuarter(quarter: string): string[] {
  const y = quarter.slice(0, 4);
  const q = Number(quarter.slice(6));
  return [1, 2, 3].map((i) => `${y}-${pad((q - 1) * 3 + i)}`);
}

/** 月を n か月ずらす（"2027-12", 1 → "2028-01"）。 */
export function addMonths(month: string, n: number): string {
  const [y, m] = month.split("-").map(Number);
  const d = new Date(y, m - 1 + n, 1);
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}`;
}

/** その月の日数。 */
export function daysInMonth(month: string): number {
  const [y, m] = month.split("-").map(Number);
  return new Date(y, m, 0).getDate();
}

/** その月で、date の日を含めて残っている日数。 */
export function daysLeftInMonth(date: string): number {
  return daysInMonth(monthOf(date)) - Number(date.slice(8, 10)) + 1;
}

/** "2027-01" → "2027年1月" */
export function formatMonth(month: string): string {
  return `${month.slice(0, 4)}年${Number(month.slice(5, 7))}月`;
}

/** "2027-01-15" → "1月15日（金）" */
export function formatDay(date: string): string {
  const [y, m, d] = date.split("-").map(Number);
  const w = "日月火水木金土"[new Date(y, m - 1, d).getDay()];
  return `${m}月${d}日（${w}）`;
}

/** 目標の段階ごとの「今」の期間。 */
export function currentPeriod(level: "ending" | "chapter" | "boss" | "quest", date = today()): string {
  const month = monthOf(date);
  if (level === "quest") return month;
  if (level === "boss") return quarterOf(month);
  return month.slice(0, 4);
}

/** 期間を見やすく（"2027-Q1" → "2027 Q1"、"2027-01" → "2027年1月"）。 */
export function formatPeriod(period: string): string {
  if (/^\d{4}-\d{2}$/.test(period)) return formatMonth(period);
  if (/^\d{4}-Q\d$/.test(period)) return period.replace("-", " ");
  return `${period}年`;
}
