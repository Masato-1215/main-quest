import { useState, type ReactNode } from "react";
import { addMonths, formatMonth, formatPeriod, monthOf, quarterOf, today } from "../domain/dates";
import { createEntity, touch } from "../domain/entity";
import { bossHp } from "../domain/progress";
import { sortAxes, sortHabits } from "../domain/sort";
import { useCollection, useRepository } from "../storage/RepositoryContext";
import { BossGauge } from "../ui/BossGauge";
import { useFeedback } from "../ui/Feedback";
import { PixelIcon } from "../ui/PixelIcon";
import { useProfile } from "../ui/profile";
import { W } from "../ui/words";
import { reviewMonthOf } from "./HomeScreen";
import { TargetsEditor } from "./TargetsEditor";

// 冒険の記録（月の振り返り）。
// 目標 → 行動 → 現在地 → 見比べる → 修正 の順に、1画面で上から下へ読む。
// 書くのは「来月の修正1つ」だけ。数字は事実として並べ、良い悪いの言葉は付けない。

export function ReviewScreen({ onBack }: { onBack: () => void }) {
  const repo = useRepository();
  const { toast } = useFeedback();
  const thisMonth = monthOf(today());
  const [month, setMonth] = useState(() => reviewMonthOf(today()) ?? thisMonth);
  const next = addMonths(month, 1);

  const axes = sortAxes(useCollection("axes"));
  const plans = useCollection("monthPlans") ?? [];
  const workLogs = useCollection("workLogs") ?? [];
  const habits = sortHabits(useCollection("habits"));
  const habitChecks = useCollection("habitChecks") ?? [];
  const goals = useCollection("goals") ?? [];
  const reviews = useCollection("reviews");
  const profile = useProfile();
  const [showShadow, setShowShadow] = useState(false);
  const [editingTargets, setEditingTargets] = useState(false);

  const plan = plans.find((p) => p.month === month);
  const nextPlan = plans.find((p) => p.month === next);
  const review = reviews?.find((r) => r.month === month);
  const logs = workLogs.filter((l) => monthOf(l.date) === month);
  const cleared = goals.filter((g) => g.level === "quest" && g.period === month && g.status === "done");
  const quarter = quarterOf(month);
  const bosses = goals.filter((g) => g.level === "boss" && g.period === quarter && g.status !== "dropped");

  async function saveFix(text: string) {
    const fix = text.trim() || undefined;
    if (fix === review?.fix) return;
    await repo.reviews.put(review ? touch(review, { fix }) : createEntity({ month, fix }));
    if (fix) toast({ text: `${formatMonth(next)}の修正を記録しました` }, 2500);
  }

  return (
    <section className="review">
      <h2>
        <PixelIcon name="book" color="var(--gold)" size={24} /> {W.review}
      </h2>
      <button className="link" onClick={onBack}>
        ◀ 戻る
      </button>
      <div className="month-nav">
        <button className="small" onClick={() => setMonth(addMonths(month, -1))} aria-label="前の月">
          ◀
        </button>
        <span className="pixel month-nav-label">{formatMonth(month)}の振り返り</span>
        <button className="small" disabled={month >= thisMonth} onClick={() => setMonth(next)} aria-label="次の月">
          ▶
        </button>
      </div>

      <Step n={1} title="目標">
        {axes.map((a) => {
          const t = plan?.targets.find((x) => x.axisId === a.id)?.sessions;
          return (
            <Row key={a.id} color={a.color} label={a.name} value={t !== undefined ? `${W.session} ${t}回` : "回数は決めていない"} />
          );
        })}
        {habits
          .filter((h) => h.active)
          .map((h) => (
            <Row key={h.id} label={`${W.habit}：${h.name}`} value={h.minutesPerDay ? `毎日 ${h.minutesPerDay}分` : "毎日"} />
          ))}
      </Step>

      <Step n={2} title="やったこと">
        {axes.map((a) => {
          const done = logs.filter((l) => l.axisId === a.id).length;
          return <Row key={a.id} color={a.color} label={a.name} value={`${W.session} ${done}回`} />;
        })}
        {habits.map((h) => {
          const days = new Set(habitChecks.filter((c) => c.habitId === h.id && monthOf(c.date) === month).map((c) => c.date)).size;
          return <Row key={h.id} label={`${W.habit}：${h.name}`} value={`${days}日`} />;
        })}
        <div className="review-sub pixel">
          {W.clear}した{W.level.quest} {cleared.length}件
        </div>
        {cleared.length > 0 && (
          <ul className="review-list">
            {cleared.map((q) => (
              <li key={q.id}>
                ✓ {q.title}
                <span className="hint"> {axes.find((a) => a.id === q.axisId)?.name}</span>
              </li>
            ))}
          </ul>
        )}
      </Step>

      <Step n={3} title={`現在地（${formatPeriod(quarter)}の${W.level.boss}）`}>
        {bosses.length === 0 && <p className="hint">この四半期の{W.level.boss}はまだ決めていません。地図で決められます。</p>}
        {bosses.map((b) => (
          <div key={b.id} className="review-boss">
            <div className="boss-label">
              <PixelIcon name="skull" color="var(--hp)" /> {b.title}
              <span className="hint">{axes.find((a) => a.id === b.axisId)?.name}</span>
              {b.status === "done" && <span className="tag defeated">撃破</span>}
            </div>
            <BossGauge hp={bossHp(b, { goals, workLogs, monthPlans: plans })} />
          </div>
        ))}
      </Step>

      <Step n={4} title={`${W.shadow}と見比べる（任意）`}>
        {profile?.shadowEnding ? (
          <>
            <button className="link" onClick={() => setShowShadow(!showShadow)}>
              {showShadow ? "▼ 閉じる" : "▶ 見返す"}
            </button>
            {showShadow && <p className="shadow-text static">{profile.shadowEnding}</p>}
          </>
        ) : (
          <p className="hint">書いていなければ飛ばしてOK。{W.menu}か地図のいちばん下で書けます。</p>
        )}
      </Step>

      <Step n={5} title="次の一手">
        <label className="profile-field">
          <span className="pixel field-label">{formatMonth(next)}の修正は1つだけ（任意）</span>
          <input
            key={`${month}:${review?.fix ?? ""}`}
            defaultValue={review?.fix ?? ""}
            maxLength={60}
            placeholder="例：出撃は平日の夜に固定する"
            onBlur={(e) => void saveFix(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter") e.currentTarget.blur();
            }}
          />
          <span className="hint">書いた修正は、{formatMonth(next)}のあいだ拠点に小さく出ます。</span>
        </label>
        <div className="review-sub pixel">{formatMonth(next)}の出撃の目標回数</div>
        {editingTargets ? (
          <TargetsEditor month={next} axes={axes} plan={nextPlan} plans={plans} onDone={() => setEditingTargets(false)} />
        ) : (
          <>
            {nextPlan ? (
              axes.map((a) => {
                const t = nextPlan.targets.find((x) => x.axisId === a.id)?.sessions;
                return <Row key={a.id} color={a.color} label={a.name} value={t !== undefined ? `${t}回` : "—"} />;
              })
            ) : (
              <p className="hint">まだ決めていません。</p>
            )}
            <button onClick={() => setEditingTargets(true)}>{nextPlan ? "確認・変更する" : "決める"}</button>
          </>
        )}
      </Step>
    </section>
  );
}

function Step({ n, title, children }: { n: number; title: string; children: ReactNode }) {
  return (
    <div className="window review-step">
      <h3>
        <span className="step-num pixel">{"①②③④⑤"[n - 1]}</span> {title}
      </h3>
      {children}
    </div>
  );
}

function Row({ label, value, color }: { label: string; value: string; color?: string }) {
  return (
    <div className="review-row" style={color ? { borderLeftColor: color } : undefined}>
      <span className="grow">{label}</span>
      <span className="pixel">{value}</span>
    </div>
  );
}
