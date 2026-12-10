/**
 * 習慣の API。数字で測れるゴール（例：ベンチプレス 60 kg）と、どの目標のための習慣かを登録する。
 * 消すのではなく active = 0 にして止める（あとで過去の記録とつなげるため）。
 */
import { GOAL_AXES } from "@main-quest/core";
import { Hono } from "hono";
import type { AppBindings } from "./env";

export const habitRoutes = new Hono<AppBindings>();

interface HabitInput {
  name: string;
  note: string | null;
  goal_text: string | null;
  goal_value: number | null;
  goal_unit: string | null;
  current_value: number | null;
  supports_axis: string | null;
  active: boolean;
}

habitRoutes.get("/habits", async (c) => {
  const { results } = await c.env.DB.prepare(
    "SELECT id, name, axis, note, goal_text, goal_value, goal_unit, current_value, supports_axis, active FROM habits WHERE user_id = ? ORDER BY active DESC, id",
  )
    .bind(c.get("userId"))
    .all();
  return c.json({ habits: results });
});

habitRoutes.post("/habits", async (c) => {
  const input = readHabit(await c.req.json().catch(() => undefined));
  if (typeof input === "string") return c.json({ error: "invalid_body", details: [input] }, 400);
  const row = await c.env.DB.prepare(
    "INSERT INTO habits (user_id, name, note, goal_text, goal_value, goal_unit, current_value, supports_axis, active) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?) ON CONFLICT(user_id, name) DO NOTHING RETURNING id",
  )
    .bind(c.get("userId"), ...values(input))
    .first<{ id: number }>();
  if (!row) return c.json({ error: "duplicate_name", details: ["同じ名前の習慣があります。"] }, 409);
  return c.json({ id: row.id });
});

habitRoutes.put("/habits/:id", async (c) => {
  const id = Number(c.req.param("id"));
  const input = readHabit(await c.req.json().catch(() => undefined));
  if (typeof input === "string") return c.json({ error: "invalid_body", details: [input] }, 400);
  try {
    const result = await c.env.DB.prepare(
      "UPDATE habits SET name = ?, note = ?, goal_text = ?, goal_value = ?, goal_unit = ?, current_value = ?, supports_axis = ?, active = ? WHERE id = ? AND user_id = ?",
    )
      .bind(...values(input), id, c.get("userId"))
      .run();
    if (result.meta.changes === 0) return c.json({ error: "not_found" }, 404);
  } catch {
    return c.json({ error: "duplicate_name", details: ["同じ名前の習慣があります。"] }, 409);
  }
  return c.json({ id });
});

function values(h: HabitInput) {
  return [h.name, h.note, h.goal_text, h.goal_value, h.goal_unit, h.current_value, h.supports_axis, h.active ? 1 : 0];
}

/** 受け取った内容を確かめる。間違っていれば理由の文字列を返す */
function readHabit(body: unknown): HabitInput | string {
  if (typeof body !== "object" || body === null) return "内容がありません。";
  const b = body as Record<string, unknown>;
  const text = (v: unknown) => (typeof v === "string" && v.trim() !== "" ? v.trim() : null);
  const num = (v: unknown) => (typeof v === "number" && Number.isFinite(v) ? v : null);

  const name = text(b.name);
  if (!name) return "名前を入れてください。";
  const supports = text(b.supports_axis);
  if (supports && !(GOAL_AXES as readonly string[]).includes(supports)) {
    return `紐づける目標は ${GOAL_AXES.join("・")} のどれかにしてください。`;
  }
  return {
    name,
    note: text(b.note),
    goal_text: text(b.goal_text),
    goal_value: num(b.goal_value),
    goal_unit: text(b.goal_unit),
    current_value: num(b.current_value),
    supports_axis: supports,
    active: b.active !== false,
  };
}
