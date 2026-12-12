import { useEffect, useState } from "react";
import { api } from "../api";
import { axisColor } from "../axis";
import { Window } from "../Window";

interface CalendarData {
  month: string;
  today: string;
  days: { date: string; axis: string | null }[];
  quotas: { axis: string; count: number }[];
  /** monthly = その月の目標 JSON の回数、default = ロードマップの基本の回数 */
  quotaSource: "monthly" | "default";
  /** 作業する曜日（0 = 日曜 … 6 = 土曜） */
  weekdays: number[];
  /** クエスト以外にやったこと。その日は作業した日として見せる */
  logs: { date: string; axis: string }[];
}

const WEEK = ["日", "月", "火", "水", "木", "金", "土"];

/**
 * 作業日のカレンダー。上の曜日で選んだ日が自動で作業日になる（既定は月〜金）。
 * 日付をタップすると、その日だけ付けたり外したりできる（任意）。
 * 作業日には、月の回数の配分に沿って軸が割り振られる（null は予備日）。昨日までの日は変えられない。
 */
export function Calendar() {
  const [month, setMonth] = useState<string | null>(null);
  const [data, setData] = useState<CalendarData | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    api<CalendarData>(month ? `/calendar?month=${month}` : "/calendar").then((d) => {
      setData(d);
      if (!month) setMonth(d.month);
    });
  }, [month]);

  if (!data) return null;

  const byDate = new Map(data.days.map((d) => [d.date, d.axis]));
  const [y, m] = data.month.split("-").map(Number) as [number, number];
  const firstWeekday = new Date(y, m - 1, 1).getDay();
  const daysInMonth = new Date(y, m, 0).getDate();
  const cells: (string | null)[] = [
    ...Array<null>(firstWeekday).fill(null),
    ...Array.from({ length: daysInMonth }, (_, i) => `${data.month}-${String(i + 1).padStart(2, "0")}`),
  ];

  async function toggle(date: string) {
    if (busy || date < data!.today) return;
    setBusy(true);
    try {
      setData(await api<CalendarData>(`/calendar/${date}`, { method: "PUT", body: { work: !byDate.has(date) } }));
    } finally {
      setBusy(false);
    }
  }

  /** 作業する曜日を切り替える。明日以降の今月の作業日が入れ直される */
  async function togglePattern(weekday: number) {
    if (busy) return;
    const next = data!.weekdays.includes(weekday) ? data!.weekdays.filter((w) => w !== weekday) : [...data!.weekdays, weekday];
    setBusy(true);
    try {
      await api("/calendar/pattern", { method: "PUT", body: { weekdays: next } });
      setData(await api<CalendarData>(`/calendar?month=${data!.month}`));
    } finally {
      setBusy(false);
    }
  }

  const spare = data.days.filter((d) => d.axis === null).length;

  return (
    <>
      <Window title="作業日">
        <div className="weekday-pick" aria-label="作業する曜日">
          {WEEK.map((w, i) => (
            <button
              key={w}
              type="button"
              className={data.weekdays.includes(i) ? "active" : ""}
              onClick={() => togglePattern(i)}
              aria-pressed={data.weekdays.includes(i)}
              disabled={busy}
            >
              {w}
            </button>
          ))}
        </div>
        <div className="month-nav">
          <button type="button" onClick={() => setMonth(shiftMonth(data.month, -1))} aria-label="前の月">
            ◀
          </button>
          <span>{data.month}</span>
          <button type="button" onClick={() => setMonth(shiftMonth(data.month, 1))} aria-label="次の月">
            ▶
          </button>
        </div>
        <div className="quota-row">
          {data.quotas.map((q) => (
            <span key={q.axis}>
              {shortAxis(q.axis)} <b>{data.days.filter((d) => d.axis === q.axis).length}</b>/{q.count}
            </span>
          ))}
          <span>
            予備 <b>{spare}</b>
          </span>
        </div>
        {data.quotas.length === 0 && <p className="system-line muted">この月の作業回数が未登録です。</p>}
        {data.quotas.length > 0 && data.quotaSource === "default" && (
          <p className="system-line muted">月の目標が未登録のため、基本の回数で割り振っています。</p>
        )}
        <div className="calendar">
          {WEEK.map((w) => (
            <div key={w} className="weekday">
              {w}
            </div>
          ))}
          {cells.map((date, i) => {
            if (!date) return <div key={`blank-${i}`} />;
            const isWork = byDate.has(date);
            const axis = byDate.get(date);
            const logged = data.logs.filter((l) => l.date === date);
            const classes = ["day", (isWork || logged.length > 0) && "work", date < data.today && "past", date === data.today && "today"]
              .filter(Boolean)
              .join(" ");
            return (
              <button key={date} type="button" className={classes} onClick={() => toggle(date)}>
                <span className="num">{Number(date.slice(8))}</span>
                {isWork && (
                  <span className="axis-tag" style={axis ? { color: axisColor(axis) } : undefined}>
                    {axis ? shortAxis(axis) : "予備"}
                  </span>
                )}
                {logged.length > 0 && (
                  <span className="log-dots" aria-label={`記録：${logged.map((l) => shortAxis(l.axis)).join("・")}`}>
                    {logged.map((l) => (
                      <i key={l.axis} style={{ "--axis": axisColor(l.axis) } as React.CSSProperties} />
                    ))}
                  </span>
                )}
              </button>
            );
          })}
        </div>
      </Window>
    </>
  );
}

function shiftMonth(month: string, delta: number) {
  const [y, m] = month.split("-").map(Number) as [number, number];
  const d = new Date(y, m - 1 + delta, 1);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
}

/** マスに収まるよう、軸の名前を2文字にする */
function shortAxis(axis: string) {
  return ({ 作家: "小説", 個人開発: "開発", 本業: "資格" } as Record<string, string>)[axis] ?? axis.slice(0, 2);
}
