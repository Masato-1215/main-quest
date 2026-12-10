import { useEffect, useState } from "react";
import { api } from "../api";
import { Window } from "../Window";

interface Quest {
  id: number;
  kind: "goal" | "habit" | "penalty";
  axis: string;
  title: string;
  target: number;
  unit: string;
  reason: string;
}
interface Day {
  date: string;
  work_axis: string | null;
  penalty_count: number;
  message: string;
  source: "ai" | "fallback";
  quests: Quest[];
}
interface Usage {
  costJpy: number;
  state: "ok" | "warn" | "stop_extras" | "over";
}

const KIND_LABEL = { goal: "目標", habit: "習慣", penalty: "罰" } as const;

/**
 * 本日のクエスト。各クエストをタップすると「なぜこのクエストか」が出る。
 * 毎朝の自動作成ができるまでは、「受け取る」ボタンで作る。
 */
export function Quests() {
  const [day, setDay] = useState<Day | null | undefined>(undefined);
  const [busy, setBusy] = useState(false);
  const [open, setOpen] = useState<number | null>(null);
  const [usage, setUsage] = useState<Usage | null>(null);

  useEffect(() => {
    api<{ day: Day | null }>("/quests/today").then((r) => setDay(r.day));
    api<Usage>("/usage").then(setUsage).catch(() => {});
  }, []);

  async function receive() {
    setBusy(true);
    try {
      setDay((await api<{ day: Day }>("/quests/today", { method: "POST" })).day);
    } finally {
      setBusy(false);
    }
  }

  if (day === undefined) return null;

  return (
    <>
      {usage && usage.state !== "ok" && (
        <p className="system-line warn">今月のAI費用が{Math.round(usage.costJpy)}円に達しています。</p>
      )}
      <Window title="本日のクエスト">
        {day === null ? (
          <div className="form">
            <p className="system-line">クエストはまだ届いていません。</p>
            <button type="button" onClick={receive} disabled={busy}>
              {busy ? "生成中…" : "受け取る"}
            </button>
          </div>
        ) : (
          <>
            <p className="system-line">{day.message}</p>
            <ul className="quest-list">
              {day.quests.map((q) => (
                <li key={q.id} className={`quest ${q.kind}`}>
                  <button type="button" className="link" onClick={() => setOpen(open === q.id ? null : q.id)}>
                    <span className="quest-kind">{KIND_LABEL[q.kind]}</span>
                    <span className="quest-title">{q.title}</span>
                    <span className="quest-target">
                      0 / {q.target}
                      {q.unit}
                    </span>
                  </button>
                  {open === q.id && <p className="quest-reason">{q.reason}</p>}
                </li>
              ))}
            </ul>
            {day.source === "fallback" && <p className="system-line muted">AIに接続できなかったため、標準のクエストです。</p>}
          </>
        )}
      </Window>
    </>
  );
}
