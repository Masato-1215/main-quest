import { useEffect, useState } from "react";
import type { ScreenKey } from "../App";
import { addMonths, daysLeftInMonth, formatDay, formatMonth, monthOf, today } from "../domain/dates";
import { createEntity } from "../domain/entity";
import { axisExp, EXP, heroExp, levelOf, statsOf } from "../domain/progress";
import { sortAxes } from "../domain/sort";
import type { Axis, MonthPlan, WorkLog } from "../domain/types";
import { useCollection, useRepository } from "../storage/RepositoryContext";
import { useFeedback } from "../ui/Feedback";
import { Gauge } from "../ui/Gauge";
import { HeroSprite, heroTitle, useHeroClass } from "../ui/Hero";
import { ClassPicker } from "./ClassPicker";
import { PixelIcon } from "../ui/PixelIcon";
import { W } from "../ui/words";
import { AxesEditor } from "./AxesEditor";
import { Guide } from "./Guide";
import { IdentityField, ShadowEndingField } from "./ProfileFields";
import { TargetsEditor } from "./TargetsEditor";
import { TemplatePicker } from "./TemplatePicker";
import { useProfile } from "../ui/profile";
import { HabitsToday } from "./HabitsToday";
import { TrainingToday } from "./TrainingToday";

// 拠点（ホーム）。毎日開く画面なので「記録が数秒で終わる」ことを最優先にする。
// 上に主人公のレベル、その下にルートごとの出撃ボタン、デイリー、修練を並べる。

export function HomeScreen({ onOpen }: { onOpen: (screen: ScreenKey) => void }) {
  const repo = useRepository();
  const rawAxes = useCollection("axes");
  const axes = sortAxes(rawAxes);
  // 最初に開いたときルートが0なら「冒険の準備」を出し、ルートを作り終えて出発を押すまで続ける。
  const [onboarding, setOnboarding] = useState<boolean>();
  useEffect(() => {
    if (rawAxes && onboarding === undefined) setOnboarding(rawAxes.length === 0);
  }, [rawAxes, onboarding]);
  const logs = useCollection("workLogs") ?? [];
  const plans = useCollection("monthPlans") ?? [];
  const goals = useCollection("goals") ?? [];
  const habitChecks = useCollection("habitChecks") ?? [];
  const trainings = useCollection("trainings") ?? [];
  const trainingLogs = useCollection("trainingLogs") ?? [];
  const [date, setDate] = useState(today());
  const [editingTargets, setEditingTargets] = useState(false);
  const [showGuide, setShowGuide] = useState(false);
  const [showShadow, setShowShadow] = useState(false);
  const profile = useProfile();
  const reviews = useCollection("reviews") ?? [];
  const { toast, confirm } = useFeedback();
  const heroClass = useHeroClass();

  const month = monthOf(date);
  const plan = plans.find((p) => p.month === month);
  const monthLogs = logs.filter((l) => monthOf(l.date) === month);

  async function toggle(axis: Axis) {
    const existing = logs.filter((l) => l.axisId === axis.id && l.date === date);
    if (existing.length > 0) {
      // 出撃済をタップしたら、確認してから取り消す。
      const day = date === today() ? "今日" : formatDay(date);
      const ok = await confirm(`${day}の「${axis.name}」の${W.session}を取り消しますか？\n（+${EXP.session} EXP も戻ります）`, {
        okLabel: "取り消す",
        danger: true,
      });
      if (!ok) return;
      await repo.workLogs.removeMany(existing.map((l) => l.id));
      toast({ text: `${axis.name}の${W.session}を取り消しました` }, 2500);
      return;
    }
    const before = levelOf(axisExp({ workLogs: logs, goals }, axis.id)).level;
    const log = createEntity({ axisId: axis.id, date });
    await repo.workLogs.put(log);
    const after = levelOf(axisExp({ workLogs: [...logs, log], goals }, axis.id)).level;
    // 押し間違えてもすぐ戻せるよう、数秒間「取り消し」を出す。
    toast(
      {
        text: after > before ? `${axis.name} が Lv${after} に上がった！` : `${axis.name}：${W.session}！ +${EXP.session} EXP`,
        actionLabel: "取り消し",
        onAction: () => void repo.workLogs.remove(log.id),
      },
      5000,
    );
  }

  if (rawAxes === undefined) return null;
  if (onboarding || axes.length === 0) {
    // はじめての起動：冒険の準備。
    return (
      <section>
        <h2>
          <PixelIcon name="flag" color="var(--gold)" size={24} /> 冒険の準備
        </h2>
        <div className="window">
          <div className="hero-row">
            <HeroSprite level={1} />
            <p className="speech pixel">人生を1本のRPGにしよう。まず職業を選んでくれ！</p>
          </div>
          <ClassPicker />
          <p className="class-note">職業は見た目と称号が変わるだけで、効果は同じ。あとから{W.menu}で変えられる。</p>
          <IdentityField />
          <p className="hint">
            <button className="link" onClick={() => setShowShadow(!showShadow)}>
              {showShadow ? "▼" : "▶"} {W.shadow}も書く（任意・あとで{W.menu}から書ける）
            </button>
          </p>
          {showShadow && <ShadowEndingField />}
          <p className="pixel onboard-step">進む{W.axis}を作ろう</p>
          <p className="hint">テンプレートから選ぶか、自分で書く。いくつでも作れます。</p>
          <TemplatePicker />
          <AxesEditor showRules={false} showAdd={false} />
          {axes.length === 0 && (
            <p className="disabled-reason" role="note">
              ▲ {W.axis}を1つ以上追加すると出発できます
            </p>
          )}
          <button className="primary" disabled={axes.length === 0} onClick={() => setOnboarding(false)}>
            冒険に出る ▶
          </button>
          <p className="hint">
            <button className="link" onClick={() => setShowGuide(!showGuide)}>
              {showGuide ? "▼" : "▶"} あそびかた（ことばの意味）
            </button>
          </p>
        </div>
        {showGuide && <Guide />}
      </section>
    );
  }

  const quests = goals.filter((g) => g.level === "quest" && g.period === month && g.status !== "dropped");
  // 前の月の振り返りで決めた「修正1つ」を、今月のあいだ小さく出しておく。
  const lastFix = reviews.find((r) => r.month === addMonths(month, -1))?.fix;
  // 月末の5日間は今月の、月初めの5日間は先月の振り返りへの入口を出す。
  const reviewMonth = date !== today() ? undefined : reviewMonthOf(today());
  const hero = levelOf(heroExp({ workLogs: logs, goals, habitChecks, trainingLogs }));
  const stats = statsOf({ trainings, trainingLogs });
  const line = heroLine({
    sessionsToday: logs.filter((l) => l.date === today()).length,
    questsLeft: quests.filter((q) => q.status === "open").length,
    hasQuests: quests.length > 0,
  });

  return (
    <section>
      <div className="window hero">
        <div className="hero-row">
          <HeroSprite level={hero.level} />
          <div className="grow">
            <div className="pixel hero-title">{heroTitle(heroClass, hero.level)}</div>
            <div className="hero-head">
              <span className="pixel hero-lv">Lv {hero.level}</span>
              <span className="hint">あと {hero.next - hero.current} EXP</span>
            </div>
            <Gauge value={hero.current} max={hero.next} color="var(--exp)" label="EXP" />
          </div>
        </div>
        {profile?.identity && <p className="identity">「{profile.identity}」</p>}
        <p className="speech pixel">{line}</p>
        {stats.length > 0 && (
          <div className="stats">
            {stats.map((s) => (
              <span key={s.stat} className="stat pixel">
                {s.stat} {s.count}
              </span>
            ))}
          </div>
        )}
      </div>

      <h2>
        <PixelIcon name="flag" color="var(--gold)" size={24} />
        {date === today() ? W.home : formatDay(date)}
        <input
          type="date"
          className="date-picker"
          value={date}
          max={today()}
          aria-label="記録する日"
          onChange={(e) => e.target.value && setDate(e.target.value)}
        />
      </h2>
      {date !== today() && (
        <p className="hint">
          <button className="link" onClick={() => setDate(today())}>
            今日に戻る
          </button>
        </p>
      )}

      <ul className="list">
        {axes.map((axis) => {
          const done = monthLogs.filter((l) => l.axisId === axis.id).length;
          const target = plan?.targets.find((t) => t.axisId === axis.id)?.sessions;
          const doneToday = logs.some((l) => l.axisId === axis.id && l.date === date);
          const lv = levelOf(axisExp({ workLogs: logs, goals }, axis.id));
          return (
            <li key={axis.id} className="axis-card" style={{ borderLeftColor: axis.color }}>
              <div className="grow">
                <div className="axis-name">
                  <PixelIcon name="sword" color={axis.color} /> {axis.name}
                  <span className="target">Lv{lv.level}</span>
                </div>
                <div className="count">
                  {done}
                  <span className="target">
                    {target !== undefined ? ` / ${target}回` : "回"} {W.session}
                  </span>
                </div>
                {target !== undefined && target > 0 && <Gauge value={done} max={target} color={axis.color} />}
              </div>
              <button className={doneToday ? "check on" : "check"} onClick={() => toggle(axis)} aria-pressed={doneToday}>
                {doneToday ? `✓ ${W.sessionDone}` : W.session}
              </button>
            </li>
          );
        })}
      </ul>

      <p className="hint">
        押し間違えたら「{W.sessionDone}」をタップで取り消せます
      </p>
      <p className="hint">
        {formatMonth(month)}・残り{daysLeftInMonth(date)}日{plan && `・目標まであと${remaining(plan, axes, monthLogs)}回`}
      </p>
      {lastFix && (
        <p className="fix-note">
          <PixelIcon name="flag" color="var(--gold)" size={12} /> 今月の修正：{lastFix}
        </p>
      )}
      {reviewMonth && (
        <button className="goal-link review-link" onClick={() => onOpen("review")}>
          <PixelIcon name="book" color="var(--gold)" /> {formatMonth(reviewMonth)}の振り返り（{W.review}） ▶
        </button>
      )}

      <button className="goal-link" onClick={() => onOpen("quests")}>
        <PixelIcon name="scroll" color="var(--gold)" /> 今月の{W.level.quest}{" "}
        {quests.length > 0 ? `${W.clear} ${quests.filter((q) => q.status === "done").length} / ${quests.length}` : "を決める"} ▶
      </button>

      <HabitsToday date={date} />
      <TrainingToday date={date} />

      <h3>{W.session}の目標回数</h3>
      {editingTargets ? (
        <TargetsEditor month={month} axes={axes} plan={plan} plans={plans} onDone={() => setEditingTargets(false)} />
      ) : (
        <button onClick={() => setEditingTargets(true)}>
          {formatMonth(month)}の回数を{plan ? "変える" : "決める"}
        </button>
      )}
    </section>
  );
}

/** 振り返りの入口を出す月。月末5日間は今月、月初め5日間は先月、それ以外は出さない。 */
export function reviewMonthOf(day: string): string | undefined {
  if (daysLeftInMonth(day) <= 5) return monthOf(day);
  if (Number(day.slice(8, 10)) <= 5) return addMonths(monthOf(day), -1);
  return undefined;
}

/** 主人公のひとこと。短く、責めない。 */
function heroLine({ sessionsToday, questsLeft, hasQuests }: { sessionsToday: number; questsLeft: number; hasQuests: boolean }): string {
  if (!hasQuests) return "今月のクエストを決めよう！";
  if (questsLeft === 0) return "今月のクエスト、全部クリアだ！";
  if (sessionsToday === 0) return "今日も出撃しよう！";
  return `いい調子！ 残りクエスト ${questsLeft}`;
}

/** 目標回数のうち、まだ届いていない分の合計。目標を超えたルートの分は、他のルートの不足に回さない。 */
function remaining(plan: MonthPlan, axes: Axis[], monthLogs: WorkLog[]): number {
  return axes.reduce((sum, axis) => {
    const target = plan.targets.find((t) => t.axisId === axis.id)?.sessions ?? 0;
    const done = monthLogs.filter((l) => l.axisId === axis.id).length;
    return sum + Math.max(0, target - done);
  }, 0);
}
