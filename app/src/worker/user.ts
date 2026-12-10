import { toLocalDate } from "@main-quest/core";

/** 利用者の地域での「今日」 */
export async function todayFor(db: D1Database, userId: string, fallbackTimeZone: string) {
  const row = await db.prepare("SELECT time_zone FROM users WHERE id = ?").bind(userId).first<{ time_zone: string }>();
  return toLocalDate(new Date(), row?.time_zone ?? fallbackTimeZone);
}
