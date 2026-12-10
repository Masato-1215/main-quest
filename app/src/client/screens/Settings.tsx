import { useEffect, useState } from "react";
import { api, ApiError } from "../api";
import { Window } from "../Window";
import { Habits } from "./Habits";
import { Notify } from "./Notify";
import { Rules } from "./Rules";

/**
 * 設定。毎朝の通知、習慣の登録、データの取り込み、ログアウト。
 *
 * 取り込みは、ロードマップ JSON と月の目標 JSON のどちらも同じ欄に入れられる。
 * "month" という項目があれば月の目標、なければロードマップとして扱う。
 */
export function Settings({ onLogout }: { onLogout: () => void }) {
  const [text, setText] = useState("");
  const [lines, setLines] = useState<{ text: string; warn?: boolean }[]>([]);
  const [busy, setBusy] = useState(false);
  const [showRules, setShowRules] = useState(false);
  const [usage, setUsage] = useState<{ costJpy: number; calls: number; limitJpy: number; month: string } | null>(null);

  useEffect(() => {
    api<{ costJpy: number; calls: number; limitJpy: number; month: string }>("/usage").then(setUsage).catch(() => {});
  }, []);

  async function readFile(file: File | undefined) {
    if (file) setText(await file.text());
  }

  async function submit() {
    setBusy(true);
    setLines([]);
    let json: unknown;
    try {
      json = JSON.parse(text);
    } catch {
      setLines([{ text: "JSON として読めません。", warn: true }]);
      setBusy(false);
      return;
    }
    const isMonthly = typeof json === "object" && json !== null && "month" in json;
    if (!window.confirm(isMonthly ? "その月の目標を上書きします。" : "ロードマップを上書きします。")) {
      setBusy(false);
      return;
    }
    try {
      if (isMonthly) {
        const r = await api<{ month: string; goals: number }>("/import/monthly", { body: json });
        setLines([{ text: `${r.month} の目標を取り込みました。目標 ${r.goals}。` }]);
      } else {
        const r = await api<{
          final: number;
          yearly: number;
          quarterly: number;
          habits: string[];
          monthlySessions: { axis: string; count: number }[];
        }>(
          "/import/roadmap",
          { body: json },
        );
        setLines([
          { text: `ロードマップを取り込みました。最終 ${r.final} / 年 ${r.yearly} / 四半期 ${r.quarterly}。` },
          ...(r.habits.length > 0 ? [{ text: `習慣：${r.habits.join("、")}` }] : []),
          ...(r.monthlySessions.length > 0
            ? [{ text: `月の基本の作業回数：${r.monthlySessions.map((s) => `${s.axis} ${s.count}`).join(" / ")}` }]
            : []),
        ]);
      }
      setText("");
    } catch (err) {
      const details = err instanceof ApiError ? err.details : [];
      setLines([
        { text: "取り込みに失敗しました。", warn: true },
        ...details.map((d) => ({ text: d, warn: true })),
      ]);
    } finally {
      setBusy(false);
    }
  }

  async function logout() {
    await api("/auth/logout", { method: "POST" }).catch(() => {});
    onLogout();
  }

  if (showRules) return <Rules onClose={() => setShowRules(false)} />;

  return (
    <>
      <button type="button" className="secondary wide" onClick={() => setShowRules(true)}>
        説明とルール
      </button>
      <Notify />
      <Habits />
      <Window title="データ取り込み">
        <div className="form">
          <label className="file-button">
            ファイルを選ぶ
            <input type="file" accept="application/json,.json" onChange={(e) => readFile(e.target.files?.[0])} />
          </label>
          <textarea
            rows={6}
            value={text}
            onChange={(e) => setText(e.target.value)}
            placeholder="またはJSONを貼り付け"
            aria-label="取り込むJSON"
          />
          <button type="button" onClick={submit} disabled={busy || text.trim() === ""}>
            取り込む
          </button>
        </div>
        {lines.map((l, i) => (
          <p key={i} className={`system-line${l.warn ? " warn" : ""}`}>
            {l.text}
          </p>
        ))}
      </Window>
      <Window title="アカウント">
        <button type="button" onClick={logout}>
          ログアウト
        </button>
      </Window>
      {usage && (
        // ふだんは見えないように畳んでおく。タップで開く
        <details className="hidden-info">
          <summary>AIの利用状況</summary>
          <p className="system-line">
            {usage.month}：推定 <b className="num">{usage.costJpy}</b> 円 / {usage.limitJpy} 円（{usage.calls} 回）
          </p>
          <p className="system-line muted">1ドル＝155円で計算した目安です。</p>
        </details>
      )}
    </>
  );
}
