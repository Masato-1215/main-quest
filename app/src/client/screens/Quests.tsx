import { useEffect, useState } from "react";
import { api, ApiError } from "../api";
import { Window } from "../Window";
import { Understanding } from "./Understanding";

interface Quest {
  id: number;
  kind: "goal" | "habit" | "penalty";
  axis: string;
  title: string;
  target: number;
  unit: string;
  reason: string;
  actual: number;
  memo: string | null;
}
interface Day {
  date: string;
  work_axis: string | null;
  penalty_count: number;
  message: string;
  source: "ai" | "fallback";
  judged: boolean;
  quests: Quest[];
}
interface Last {
  date: string;
  cleared: boolean;
  ratio: number;
  xpDelta: number;
  penaltyNext: number;
  levelBefore: number;
  levelAfter: number;
}

const KIND_LABEL = { goal: "目標", habit: "習慣", penalty: "罰" } as const;

/**
 * 本日のクエスト。各クエストをタップすると「なぜこのクエストか」が出る。
 * ふだんは毎朝の時刻（設定の「毎朝の通知」）に自動で届く。届く前でも「受け取る」で先に作れる。
 * 下の「報告」で、今日か昨日の分の実績を記録する。
 */
export function Quests() {
  const [today, setToday] = useState<Day | null | undefined>(undefined);
  const [yesterday, setYesterday] = useState<Day | null>(null);
  const [which, setWhich] = useState<"today" | "yesterday">("today");
  const [busy, setBusy] = useState(false);
  const [open, setOpen] = useState<number | null>(null);
  const [last, setLast] = useState<Last | null>(null);
  const [talk, setTalk] = useState(false);

  async function reload() {
    const [t, y] = await Promise.all([
      api<{ day: Day | null; last: Last | null }>("/quests/today"),
      api<{ day: Day | null }>("/quests/yesterday"),
    ]);
    setToday(t.day);
    setLast(t.last);
    // 判定が済んだ昨日は、もう報告できないので切り替えを出さない
    setYesterday(y.day && !y.day.judged && y.day.quests.length > 0 ? y.day : null);
  }

  useEffect(() => {
    reload();
  }, []);

  async function receive() {
    setBusy(true);
    try {
      await api("/quests/today", { method: "POST" });
      setWhich("today");
      await reload();
    } finally {
      setBusy(false);
    }
  }

  async function redo() {
    setBusy(true);
    try {
      await api("/quests/today/redo", { method: "POST" });
      await reload();
    } catch {
      // 作り直せない日（報告済みなど）は、今の表示のまま
      await reload();
    } finally {
      setBusy(false);
    }
  }

  if (today === undefined) return null;
  const day = which === "yesterday" && yesterday ? yesterday : today;

  return (
    <>
      {yesterday && (
        <div className="segmented">
          <button type="button" className={which === "today" ? "active" : ""} onClick={() => setWhich("today")}>
            今日
          </button>
          <button type="button" className={which === "yesterday" ? "active" : ""} onClick={() => setWhich("yesterday")}>
            昨日
          </button>
        </div>
      )}
      <Window title={which === "yesterday" && yesterday ? "昨日のクエスト" : "本日のクエスト"}>
        {day === null ? (
          <div className="form">
            <p className="system-line">クエストはまだ届いていません。</p>
            {yesterday && <p className="system-line warn">受け取ると前日が判定され、昨日の報告は締め切られます。</p>}
            <button type="button" onClick={receive} disabled={busy}>
              {busy ? "生成中…" : "受け取る"}
            </button>
          </div>
        ) : (
          <>
            {which === "today" && last && <Verdict last={last} />}
            <p className="system-line">{day.message}</p>
            <ul className="quest-list">
              {day.quests.map((q) => (
                <li key={q.id} className={`quest ${q.kind}${q.actual >= q.target ? " done" : ""}`}>
                  <button type="button" className="link" onClick={() => setOpen(open === q.id ? null : q.id)}>
                    <span className="quest-kind">{KIND_LABEL[q.kind]}</span>
                    <span className="quest-title">{q.title}</span>
                    <span className="quest-target">
                      {q.actual} / {q.target}
                      {q.unit}
                    </span>
                  </button>
                  {open === q.id && (
                    <p className="quest-reason">
                      {q.reason}
                      {q.memo && <span className="quest-memo">メモ：{q.memo}</span>}
                    </p>
                  )}
                </li>
              ))}
            </ul>
            {day.source === "fallback" && <p className="system-line muted">AIに接続できなかったため、標準のクエストです。</p>}
            {day.quests.length === 0 && <p className="system-line warn">クエストが1つもありません。</p>}
            {which === "today" && (day.quests.length === 0 || (day.source === "fallback" && day.quests.every((q) => q.actual === 0))) && (
              <button type="button" className="redo" onClick={redo} disabled={busy}>
                {busy ? "生成中…" : "クエストを作り直す"}
              </button>
            )}
          </>
        )}
      </Window>
      {day && !day.judged && day.quests.length > 0 && <Report key={day.date} day={day} onSaved={reload} />}
      {day && (
        <button type="button" className="secondary wide" onClick={() => setTalk(!talk)}>
          {talk ? "閉じる" : "クエストが目標とずれている"}
        </button>
      )}
      {talk && <Understanding />}
    </>
  );
}

/** 直近の判定の結果（たいてい昨日） */
function Verdict({ last }: { last: Last }) {
  const xp = last.xpDelta >= 0 ? `+${last.xpDelta}` : String(last.xpDelta);
  return (
    <div className={`verdict ${last.cleared ? "cleared" : "failed"}`}>
      <p className="system-line">
        {last.date.slice(5).replace("-", "/")}の判定：{last.cleared ? "達成" : "未達成"}（{Math.round(last.ratio * 100)}%）　経験値 {xp}
      </p>
      {last.levelAfter > last.levelBefore && <p className="system-line">レベルが{last.levelAfter}に上がりました。</p>}
      {last.levelAfter < last.levelBefore && <p className="system-line warn">レベルが{last.levelAfter}に下がりました。</p>}
    </div>
  );
}

interface Draft {
  quest_id: number;
  actual: string;
  memo: string;
}

/**
 * 報告：話した文（iPhone のキーボードのマイクで音声入力できる）を AI が数とメモに分け、
 * 利用者が確認・修正してから確定する。AI が使えないときは、数を手で入れられる。
 */
function Report({ day, onSaved }: { day: Day; onSaved: () => Promise<void> }) {
  const [text, setText] = useState("");
  const [drafts, setDrafts] = useState<Draft[] | null>(null);
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState("");

  function blank(): Draft[] {
    return day.quests.map((q) => ({ quest_id: q.id, actual: "", memo: "" }));
  }

  async function extract() {
    setBusy(true);
    setNote("");
    try {
      const r = await api<{ entries: { quest_id: number; actual: number; memo: string }[]; ai?: boolean }>(
        "/reports/extract",
        { body: { date: day.date, text } },
      );
      const byId = new Map(r.entries.map((e) => [e.quest_id, e]));
      setDrafts(
        blank().map((d) => {
          const e = byId.get(d.quest_id);
          return e ? { ...d, actual: String(e.actual), memo: e.memo } : d;
        }),
      );
      if (r.ai === false) setNote("AIで読み取れなかったので、数を手で入れてください。");
      else if (r.entries.length === 0) setNote("報告に当てはまるクエストが見つかりませんでした。");
    } catch (err) {
      setNote(err instanceof ApiError && err.code === "closed" ? "この日の報告は締め切られました。" : "読み取りに失敗しました。");
    } finally {
      setBusy(false);
    }
  }

  async function save() {
    if (!drafts) return;
    const entries = drafts
      .filter((d) => d.actual.trim() !== "" && Number.isFinite(Number(d.actual)) && Number(d.actual) >= 0)
      .map((d) => ({ quest_id: d.quest_id, actual: Number(d.actual), memo: d.memo }));
    if (entries.length === 0) {
      setNote("数が1つも入っていません。");
      return;
    }
    setBusy(true);
    try {
      await api("/reports", { body: { date: day.date, text, entries } });
      setDrafts(null);
      setText("");
      setNote(`${entries.length}件を記録しました。`);
      await onSaved();
    } catch (err) {
      setNote(err instanceof ApiError && err.code === "closed" ? "この日の報告は締め切られました。" : "記録に失敗しました。");
    } finally {
      setBusy(false);
    }
  }

  function update(i: number, patch: Partial<Draft>) {
    setDrafts((ds) => ds && ds.map((d, j) => (j === i ? { ...d, ...patch } : d)));
  }

  return (
    <Window title="報告">
      {drafts === null ? (
        <div className="form">
          <p className="system-line muted">やったことを話すか書いてください。キーボードのマイクで音声入力できます。</p>
          <textarea
            className="report-text"
            rows={4}
            value={text}
            onChange={(e) => setText(e.target.value)}
            placeholder="例：小説を2枚書いた。英語は30分やった。"
          />
          <div className="row">
            <button type="button" onClick={extract} disabled={busy || text.trim() === ""}>
              {busy ? "解析中…" : "解析する"}
            </button>
            <button type="button" className="secondary" onClick={() => setDrafts(blank())} disabled={busy}>
              手で入れる
            </button>
          </div>
        </div>
      ) : (
        <div className="form">
          <p className="system-line">内容を確かめて、確定してください。空欄のクエストは記録しません。</p>
          <ul className="report-list">
            {drafts.map((d, i) => {
              const q = day.quests.find((x) => x.id === d.quest_id)!;
              return (
                <li key={d.quest_id}>
                  <span className="quest-title">{q.title}</span>
                  <label className="report-number">
                    <input
                      type="number"
                      inputMode="decimal"
                      min={0}
                      step="any"
                      value={d.actual}
                      onChange={(e) => update(i, { actual: e.target.value })}
                      aria-label={`${q.title}の実績`}
                    />
                    <span>
                      / {q.target}
                      {q.unit}
                    </span>
                  </label>
                  <input
                    type="text"
                    value={d.memo}
                    onChange={(e) => update(i, { memo: e.target.value })}
                    placeholder="メモ"
                    aria-label={`${q.title}のメモ`}
                  />
                </li>
              );
            })}
          </ul>
          <div className="row">
            <button type="button" onClick={save} disabled={busy}>
              {busy ? "記録中…" : "確定する"}
            </button>
            <button type="button" className="secondary" onClick={() => setDrafts(null)} disabled={busy}>
              戻る
            </button>
          </div>
        </div>
      )}
      {note && <p className="system-line">{note}</p>}
    </Window>
  );
}
