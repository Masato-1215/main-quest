import { useEffect, useState } from "react";
import { api, ApiError } from "../api";
import { Window } from "../Window";

interface Habit {
  id: number;
  name: string;
  note: string | null;
  goal_text: string | null;
  goal_value: number | null;
  goal_unit: string | null;
  current_value: number | null;
  supports_axis: string | null;
  active: number;
}

type Draft = {
  name: string;
  note: string;
  goal_text: string;
  goal_value: string;
  goal_unit: string;
  current_value: string;
  supports_axis: string;
  active: boolean;
};

const EMPTY: Draft = {
  name: "",
  note: "",
  goal_text: "",
  goal_value: "",
  goal_unit: "",
  current_value: "",
  supports_axis: "",
  active: true,
};
const AXES = ["本業", "個人開発", "作家"];

/** 習慣と、その数字のゴールの登録・編集 */
export function Habits() {
  const [habits, setHabits] = useState<Habit[]>([]);
  const [editing, setEditing] = useState<number | "new" | null>(null);
  const [draft, setDraft] = useState<Draft>(EMPTY);
  const [message, setMessage] = useState("");

  const load = () => api<{ habits: Habit[] }>("/habits").then((r) => setHabits(r.habits));
  useEffect(() => {
    load();
  }, []);

  function edit(h: Habit | null) {
    setMessage("");
    if (!h) {
      setEditing("new");
      setDraft(EMPTY);
      return;
    }
    setEditing(h.id);
    setDraft({
      name: h.name,
      note: h.note ?? "",
      goal_text: h.goal_text ?? "",
      goal_value: h.goal_value?.toString() ?? "",
      goal_unit: h.goal_unit ?? "",
      current_value: h.current_value?.toString() ?? "",
      supports_axis: h.supports_axis ?? "",
      active: h.active === 1,
    });
  }

  async function save() {
    const num = (s: string) => (s.trim() === "" ? null : Number(s));
    const body = {
      ...draft,
      goal_value: num(draft.goal_value),
      current_value: num(draft.current_value),
    };
    try {
      if (editing === "new") await api("/habits", { body });
      else await api(`/habits/${editing}`, { method: "PUT", body });
      setEditing(null);
      await load();
    } catch (err) {
      setMessage(err instanceof ApiError && err.details[0] ? err.details[0] : "保存に失敗しました。");
    }
  }

  const set = (key: keyof Draft) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) =>
    setDraft({ ...draft, [key]: e.target.type === "checkbox" ? (e.target as HTMLInputElement).checked : e.target.value });

  return (
    <Window title="習慣">
      {editing === null ? (
        <>
          <ul className="goal-list">
            {habits.map((h) => (
              <li key={h.id} className={h.active ? "" : "muted"}>
                <button type="button" className="link" onClick={() => edit(h)}>
                  <span className="axis">{h.name}</span>
                  {formatGoal(h)}
                  {!h.active && "（停止中）"}
                </button>
              </li>
            ))}
          </ul>
          <div className="form spaced">
            <button type="button" onClick={() => edit(null)}>
              習慣を追加
            </button>
          </div>
        </>
      ) : (
        <div className="form">
          <input value={draft.name} onChange={set("name")} placeholder="名前（例：筋トレ）" aria-label="名前" />
          <input value={draft.note} onChange={set("note")} placeholder="やり方のメモ（任意）" aria-label="メモ" />
          <input
            value={draft.goal_text}
            onChange={set("goal_text")}
            placeholder="ゴール（例：ベンチプレス60kg）"
            aria-label="ゴール"
          />
          <div className="row">
            <input
              inputMode="decimal"
              value={draft.current_value}
              onChange={set("current_value")}
              placeholder="今"
              aria-label="今の数字"
            />
            <span className="muted">→</span>
            <input
              inputMode="decimal"
              value={draft.goal_value}
              onChange={set("goal_value")}
              placeholder="目標"
              aria-label="目標の数字"
            />
            <input value={draft.goal_unit} onChange={set("goal_unit")} placeholder="単位" aria-label="単位" />
          </div>
          <select value={draft.supports_axis} onChange={set("supports_axis")} aria-label="紐づける目標">
            <option value="">紐づける目標：なし</option>
            {AXES.map((a) => (
              <option key={a} value={a}>
                {a}のため
              </option>
            ))}
          </select>
          {editing !== "new" && (
            <label className="check">
              <input type="checkbox" checked={draft.active} onChange={set("active")} />
              有効
            </label>
          )}
          <div className="row">
            <button type="button" onClick={() => setEditing(null)}>
              戻る
            </button>
            <button type="button" onClick={save} disabled={draft.name.trim() === ""}>
              保存
            </button>
          </div>
          {message && <p className="system-line warn">{message}</p>}
        </div>
      )}
    </Window>
  );
}

function formatGoal(h: Habit) {
  const numbers =
    h.goal_value !== null ? `${h.current_value ?? "?"} / ${h.goal_value}${h.goal_unit ?? ""}` : null;
  return [h.goal_text, numbers].filter(Boolean).join(" ・ ") || "ゴール未設定";
}
