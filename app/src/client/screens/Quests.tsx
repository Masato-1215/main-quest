import { LOG_AXES } from "@main-quest/core";
import { useEffect, useRef, useState } from "react";
import { api, ApiError } from "../api";
import { Window } from "../Window";
import { axisColor } from "../axis";

interface Quest {
  id: number;
  kind: "goal" | "habit" | "penalty";
  axis: string;
  title: string;
  target: number;
  unit: string;
  reason: string;
  goal_title: string | null;
  actual: number;
  memo: string | null;
}
interface Day {
  date: string;
  work_axis: string | null;
  penalty_count: number;
  message: string;
  source: "ai" | "fallback" | "rule";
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

/**
 * 本日のクエスト。左の丸をタップすると完了（もう一度で取り消し）。翌朝、この記録から自動で判定する。
 * クエストの文をタップすると、途中までの数やメモを残せる（任意）。
 * ふだんは毎朝の時刻（設定の「毎朝の通知」）に自動で届く。届く前でも「受け取る」で先に作れる。
 */
export function Quests() {
  const [today, setToday] = useState<Day | null | undefined>(undefined);
  const [yesterday, setYesterday] = useState<Day | null>(null);
  const [which, setWhich] = useState<"today" | "yesterday">("today");
  const [busy, setBusy] = useState(false);
  const [open, setOpen] = useState<number | null>(null);
  const [last, setLast] = useState<Last | null>(null);
  const [todayDate, setTodayDate] = useState<string | null>(null);
  /** タップしてサーバーの返事を待っている間の、完了・未完了の表示（押した瞬間に変えるため） */
  const [pending, setPending] = useState<Record<number, boolean>>({});
  /** 同じクエストを続けて押したとき、送る順番を守るための列 */
  const queues = useRef(new Map<number, Promise<unknown>>());

  async function reload() {
    const [t, y] = await Promise.all([
      api<{ today: string; day: Day | null; last: Last | null }>("/quests/today"),
      api<{ day: Day | null }>("/quests/yesterday"),
    ]);
    setToday(t.day);
    setTodayDate(t.today);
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

  /**
   * ワンタップの完了・取り消し。押した瞬間に表示を変え、裏でサーバーに送る。
   * 返事が来たら、その日の内容で数字を正しく直す。失敗したら読み直して元に戻す
   */
  function tap(q: Quest, isToday: boolean) {
    const done = !(pending[q.id] ?? q.actual >= q.target);
    setPending((p) => ({ ...p, [q.id]: done }));
    const prev = queues.current.get(q.id) ?? Promise.resolve();
    const next = prev.then(async () => {
      try {
        const r = await api<{ day: Day | null }>(`/quests/${q.id}/done`, { body: { done } });
        if (queues.current.get(q.id) !== next) return; // まだ後の操作が控えている
        if (r.day && isToday) setToday(r.day);
        else if (r.day) setYesterday(r.day);
      } catch {
        if (queues.current.get(q.id) === next) await reload();
      }
      if (queues.current.get(q.id) === next) {
        queues.current.delete(q.id);
        setPending(({ [q.id]: _, ...rest }) => rest);
      }
    });
    queues.current.set(q.id, next);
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
            {yesterday && <p className="system-line warn">受け取ると前日が判定され、昨日の記録は締め切られます。</p>}
            <button type="button" onClick={receive} disabled={busy}>
              {busy ? "生成中…" : "受け取る"}
            </button>
          </div>
        ) : (
          <>
            {which === "today" && last && <Verdict last={last} />}
            <p className="system-line">{day.message}</p>
            <ul className="quest-list">
              {day.quests.map((q) => {
                const done = pending[q.id] ?? q.actual >= q.target;
                // 返事を待つ間の数字：完了なら目標の数、取り消しならタップ前の記録のまま
                const shown = pending[q.id] === true ? Math.max(q.actual, q.target) : q.actual;
                return (
                  <li
                    key={q.id}
                    className={`quest ${q.kind}${done ? " done" : ""}`}
                    style={{ "--axis": axisColor(q.axis) } as React.CSSProperties}
                  >
                    <div className="quest-row">
                      <button
                        type="button"
                        className="check"
                        onClick={() => tap(q, day === today)}
                        disabled={day.judged}
                        aria-label={done ? `${q.title}の完了を取り消す` : `${q.title}を完了`}
                        aria-pressed={done}
                      >
                        {done && (
                          <svg viewBox="0 0 24 24" aria-hidden="true">
                            <path d="M5 12.5l4.5 4.5L19 7.5" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" />
                          </svg>
                        )}
                      </button>
                      <button type="button" className="link quest-body" onClick={() => setOpen(open === q.id ? null : q.id)}>
                        <span className="quest-title">{q.title}</span>
                        <span className="quest-meta">
                          {q.axis}
                          {q.goal_title && <> · {q.goal_title}</>}
                        </span>
                      </button>
                      <span className="quest-target">
                        {shown}/{q.target}
                        {q.unit}
                      </span>
                    </div>
                    {open === q.id && <QuestNote quest={q} day={day} onSaved={reload} />}
                  </li>
                );
              })}
            </ul>
            {day.quests.length === 0 && <p className="system-line warn">クエストが1つもありません。</p>}
            {which === "today" && day.quests.length === 0 && (
              <button type="button" className="redo" onClick={redo} disabled={busy}>
                {busy ? "生成中…" : "クエストを作り直す"}
              </button>
            )}
          </>
        )}
      </Window>
      {(day?.date ?? todayDate) && (
        <ExtraLogs key={day?.date ?? todayDate} date={(day?.date ?? todayDate)!} closed={day?.judged ?? false} />
      )}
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

/** 途中までの数とメモ（任意）。数は今までの記録に足す */
function QuestNote({ quest, day, onSaved }: { quest: Quest; day: Day; onSaved: () => Promise<void> }) {
  const [amount, setAmount] = useState("");
  const [memo, setMemo] = useState("");
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState("");
  const n = Number(amount);
  const valid = (amount.trim() === "" || (Number.isFinite(n) && n >= 0)) && (amount.trim() !== "" || memo.trim() !== "");

  async function save() {
    setBusy(true);
    setNote("");
    try {
      await api("/reports", {
        body: { date: day.date, entries: [{ quest_id: quest.id, actual: amount.trim() === "" ? 0 : n, memo }] },
      });
      setAmount("");
      setMemo("");
      await onSaved();
    } catch (err) {
      setNote(err instanceof ApiError && err.code === "closed" ? "締め切られました。" : "記録に失敗しました。");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="quest-note">
      {quest.reason && <p className="quest-reason">{quest.reason}</p>}
      {quest.memo && <p className="quest-memo">メモ：{quest.memo}</p>}
      {!day.judged && (
        <div className="row">
          <input
            type="number"
            inputMode="decimal"
            min={0}
            step="any"
            value={amount}
            onChange={(e) => setAmount(e.target.value)}
            placeholder={`＋${quest.unit}`}
            aria-label={`${quest.title}の途中までの数`}
          />
          <input type="text" value={memo} onChange={(e) => setMemo(e.target.value)} placeholder="メモ" aria-label={`${quest.title}のメモ`} />
          <button type="button" onClick={save} disabled={busy || !valid}>
            記録
          </button>
        </div>
      )}
      {note && <p className="system-line warn">{note}</p>}
    </div>
  );
}

interface Log {
  id: number;
  date: string;
  axis: string;
  minutes: number | null;
  memo: string | null;
}

const labelOf = (axis: string) => LOG_AXES.find((a) => a.axis === axis)?.label ?? axis;

/**
 * クエスト以外にやったことの記録。軸を1つ押すだけで記録できる（時間とメモは、記録をタップして任意で）。
 * 今月の進捗の回数にすぐ数え、経験値は翌朝の判定で足す
 */
function ExtraLogs({ date, closed }: { date: string; closed: boolean }) {
  const [logs, setLogs] = useState<Log[]>([]);
  const [picking, setPicking] = useState(false);
  const [editing, setEditing] = useState<number | null>(null);

  async function load() {
    const r = await api<{ logs: Log[] }>(`/logs?date=${date}`);
    setLogs(r.logs);
  }
  useEffect(() => {
    load().catch(() => {});
  }, [date]);

  /** 押した瞬間に表示し、裏で保存する */
  async function add(axis: string) {
    setPicking(false);
    setLogs((ls) => [...ls, { id: -Date.now(), date, axis, minutes: null, memo: null }]);
    try {
      setLogs((await api<{ logs: Log[] }>("/logs", { body: { date, axis } })).logs);
    } catch {
      await load().catch(() => {});
    }
  }

  return (
    <>
      {logs.length > 0 && (
        <ul className="log-list">
          {logs.map((l) => (
            <li key={l.id} style={{ "--axis": axisColor(l.axis) } as React.CSSProperties}>
              <button type="button" className="link log-row" onClick={() => !closed && l.id > 0 && setEditing(editing === l.id ? null : l.id)}>
                <span className="log-axis">＋{labelOf(l.axis)}</span>
                {l.minutes !== null && <span>{l.minutes}分</span>}
                {l.memo && <span className="muted log-memo">{l.memo}</span>}
              </button>
              {editing === l.id && (
                <LogEdit
                  log={l}
                  onDone={(next) => {
                    setEditing(null);
                    if (next) setLogs(next);
                  }}
                />
              )}
            </li>
          ))}
        </ul>
      )}
      {!closed &&
        (picking ? (
          <div className="log-pick">
            {LOG_AXES.map((a) => {
              const done = logs.some((l) => l.axis === a.axis);
              return (
                <button
                  key={a.axis}
                  type="button"
                  className={done ? "done" : ""}
                  style={{ "--axis": axisColor(a.axis) } as React.CSSProperties}
                  onClick={() => add(a.axis)}
                  disabled={done}
                >
                  {a.label}
                </button>
              );
            })}
          </div>
        ) : (
          <button type="button" className="secondary wide" onClick={() => setPicking(true)}>
            やったことを記録
          </button>
        ))}
    </>
  );
}

/** 記録の時間とメモ（任意）と、取り消し */
function LogEdit({ log, onDone }: { log: Log; onDone: (logs: Log[] | null) => void }) {
  const [minutes, setMinutes] = useState(log.minutes?.toString() ?? "");
  const [memo, setMemo] = useState(log.memo ?? "");
  const [busy, setBusy] = useState(false);
  const n = Number(minutes);
  const valid = minutes.trim() === "" || (Number.isFinite(n) && n >= 0);

  async function run(call: Promise<{ logs: Log[] }>) {
    setBusy(true);
    try {
      onDone((await call).logs);
    } catch {
      onDone(null);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="row log-edit">
      <input
        type="number"
        inputMode="decimal"
        min={0}
        value={minutes}
        onChange={(e) => setMinutes(e.target.value)}
        placeholder="分"
        aria-label="かけた時間（分）"
      />
      <input type="text" value={memo} onChange={(e) => setMemo(e.target.value)} placeholder="メモ" aria-label="メモ" />
      <button
        type="button"
        disabled={busy || !valid}
        onClick={() =>
          run(api(`/logs/${log.id}`, { method: "PUT", body: { minutes: minutes.trim() === "" ? null : n, memo } }))
        }
      >
        保存
      </button>
      <button type="button" className="secondary" disabled={busy} onClick={() => run(api(`/logs/${log.id}`, { method: "DELETE" }))}>
        取消
      </button>
    </div>
  );
}
