import { useState } from "react";
import { currentPeriod, formatPeriod } from "../domain/dates";
import { createEntity } from "../domain/entity";
import { bossHp } from "../domain/progress";
import { sortAxes } from "../domain/sort";
import type { Axis, Goal, GoalLevel } from "../domain/types";
import { useCollection, useRepository } from "../storage/RepositoryContext";
import { BossGauge } from "../ui/BossGauge";
import { GoalItem } from "../ui/GoalItem";
import { PixelIcon, type IconName } from "../ui/PixelIcon";
import { QuickAdd } from "../ui/QuickAdd";
import { useOpen } from "../ui/useOpen";
import { useProfile } from "../ui/profile";
import { ShadowEndingField } from "./ProfileFields";
import type { MonthPlan, WorkLog } from "../domain/types";
import { LEVELS, W } from "../ui/words";

// 冒険の地図：エンディング → 章 → ボス → クエスト を、ルートごとに木の形で見せる。
// ルートごと、目標ごとに ▶／▼ で開いたり閉じたりできる。開閉の状態は端末に覚えておく。
// 段階は枠の色で見分ける（金：エンディング、青：章、赤：ボス、灰：クエスト）。

const ICON: Record<GoalLevel, IconName> = { ending: "crown", chapter: "book", boss: "skull", quest: "scroll" };
const COLOR: Record<GoalLevel, string> = { ending: "var(--gold)", chapter: "var(--mp)", boss: "var(--hp)", quest: "var(--muted)" };

export function MapScreen() {
  const axes = sortAxes(useCollection("axes"));
  const goals = useCollection("goals") ?? [];
  const workLogs = useCollection("workLogs") ?? [];
  const monthPlans = useCollection("monthPlans") ?? [];
  return (
    <section>
      <h2>
        <PixelIcon name="map" color="var(--gold)" size={24} /> {W.roadmap}
      </h2>
      <MapLegend />
      {axes.length === 0 && <p className="hint">{W.menu}で{W.axis}を作ろう</p>}
      {axes.map((axis) => (
        <AxisTree
          key={axis.id}
          axis={axis}
          goals={goals.filter((g) => g.axisId === axis.id)}
          attack={{ workLogs, monthPlans }}
        />
      ))}
      <ShadowEnding />
    </section>
  );
}

/** 時間の向きの凡例。上ほど未来（エンディング）、下ほど今（クエスト）。 */
function MapLegend() {
  return (
    <div className="map-legend" aria-label="地図の見かた">
      <span className="legend-arrow pixel">▲未来</span>
      {LEVELS.map((level, i) => (
        <span key={level} className="legend-item">
          {i > 0 && <span className="legend-sep">›</span>}
          <PixelIcon name={ICON[level]} color={COLOR[level]} size={12} />
          {W.level[level]}
          <span className="legend-span">{SPAN[level]}</span>
        </span>
      ))}
      <span className="legend-arrow pixel">今▼</span>
      <span className="legend-item legend-shadow">
        <span className="legend-sep">›</span>
        {W.shadow}（変えなかった未来）
      </span>
    </div>
  );
}

const SPAN: Record<GoalLevel, string> = { ending: "数年後", chapter: "年", boss: "3か月", quest: "月" };

type Attack = { workLogs: WorkLog[]; monthPlans: MonthPlan[] };

/**
 * 地図のいちばん下＝「今」の先にある、もう1つの分岐。
 * 何も変えなかった未来を、エンディングと見比べられるように置く。
 */
function ShadowEnding() {
  const profile = useProfile();
  const [editing, setEditing] = useState(false);
  const text = profile?.shadowEnding;
  return (
    <div className="shadow-ending">
      <div className="shadow-branch pixel">┗ 分岐：何も変えなかったら…</div>
      <div className="window shadow-window">
        <div className="shadow-title pixel">
          <PixelIcon name="skull" color="var(--muted)" size={14} /> {W.shadow}
        </div>
        {editing ? (
          <>
            <ShadowEndingField />
            <button onClick={() => setEditing(false)}>閉じる</button>
          </>
        ) : text ? (
          <button className="shadow-text" onClick={() => setEditing(true)} aria-label={`${W.shadow}を直す`}>
            {text}
          </button>
        ) : (
          <button className="add-child" onClick={() => setEditing(true)}>
            ＋{W.shadow}を書く（任意）
          </button>
        )}
      </div>
    </div>
  );
}

function AxisTree({ axis, goals, attack }: { axis: Axis; goals: Goal[]; attack: Attack }) {
  const [open, toggle] = useOpen(`axis:${axis.id}`, true);
  const ids = new Set(goals.map((g) => g.id));
  // 親がない（または消えた）目標が木の根になる。
  const roots = sortGoals(goals.filter((g) => !g.parentId || !ids.has(g.parentId)));
  const bosses = goals.filter((g) => g.level === "boss" && g.status !== "dropped");
  const quests = goals.filter((g) => g.level === "quest" && g.status !== "dropped");

  return (
    <div className="route" style={{ borderColor: axis.color }}>
      <button className="route-head" onClick={toggle} aria-expanded={open}>
        <span className="caret">{open ? "▼" : "▶"}</span>
        <PixelIcon name="sword" color={axis.color} />
        <span className="grow route-name">
          {axis.name}
          {axis.rule && <span className="route-rule">{W.rule}：{axis.rule}</span>}
        </span>
        <span className="route-sum">
          {W.level.boss} {bosses.filter((g) => g.status === "done").length}/{bosses.length}　{W.level.quest}{" "}
          {quests.filter((g) => g.status === "done").length}/{quests.length}
        </span>
      </button>
      {open && (
        <div className="route-body">
          {roots.map((g) => (
            <Node key={g.id} goal={g} all={goals} attack={attack} />
          ))}
          <AddChild axisId={axis.id} level="ending" label={`＋${W.level.ending}（最終ゴール）`} />
        </div>
      )}
    </div>
  );
}

function Node({ goal, all, attack }: { goal: Goal; all: Goal[]; attack: Attack }) {
  const children = sortGoals(all.filter((g) => g.parentId === goal.id));
  const childLevel = LEVELS[LEVELS.indexOf(goal.level) + 1] as GoalLevel | undefined;
  // 最初は、エンディングと章は開き、ボスは今の四半期のものだけ開いておく。
  const initial = goal.level === "ending" || goal.level === "chapter" || goal.period === currentPeriod(goal.level);
  const [open, toggle] = useOpen(`goal:${goal.id}`, initial);
  const hp = goal.level === "boss" ? bossHp(goal, { goals: all, ...attack }) : undefined;

  return (
    <div className={`node level-${goal.level}`}>
      <div className="node-head">
        {childLevel ? (
          <button className="caret-btn" onClick={toggle} aria-expanded={open} aria-label={open ? "閉じる" : "開く"}>
            {open ? "▼" : "▶"}
          </button>
        ) : (
          <span className="caret-space">
            <PixelIcon name={ICON[goal.level]} color={COLOR[goal.level]} size={14} />
          </span>
        )}
        <div className="grow">
          <GoalItem goal={goal} showPeriod compact>
            {hp && <BossGauge hp={hp} />}
          </GoalItem>
        </div>
      </div>
      {childLevel && !open && children.length > 0 && (
        <button className="folded" onClick={toggle}>
          … {W.level[childLevel]} {children.length}件
        </button>
      )}
      {childLevel && open && (
        <div className="node-children" style={{ borderColor: COLOR[childLevel] }}>
          {children.map((c) => (
            <Node key={c.id} goal={c} all={all} attack={attack} />
          ))}
          {goal.status !== "dropped" && (
            <AddChild axisId={goal.axisId} level={childLevel} parentId={goal.id} label={`＋${W.level[childLevel]}（${ADD_SPAN[childLevel]}）`} />
          )}
        </div>
      )}
    </div>
  );
}

const ADD_SPAN: Record<GoalLevel, string> = { ending: "最終ゴール", chapter: "1年の目印", boss: "3か月の目標", quest: "今月やること" };

/** 「＋」を押すと1行の入力欄が開く。期間は今の年・四半期・月が自動で入る（あとで直せる）。 */
function AddChild({ axisId, level, parentId, label }: { axisId: string; level: GoalLevel; parentId?: string; label: string }) {
  const repo = useRepository();
  const [open, setOpen] = useState(false);
  const period = level === "ending" ? String(Number(currentPeriod("chapter")) + 10) : currentPeriod(level);
  if (!open) {
    return (
      <button className="add-child" onClick={() => setOpen(true)}>
        {label}
      </button>
    );
  }
  return (
    <div className="add-form">
      <p className="add-form-head">
        <span className="pixel" style={{ color: COLOR[level] }}>
          <PixelIcon name={ICON[level]} color={COLOR[level]} size={12} /> {W.level[level]}
        </span>
        ：{W.levelMeaning[level]}
      </p>
      <QuickAdd
        autoFocus
        placeholder={W.example[level]}
        onAdd={async (title) => {
          await repo.goals.put(
            createEntity({
              axisId,
              level,
              parentId,
              title,
              period,
              status: "open" as const,
            }),
          );
          setOpen(false);
        }}
      />
      <p className="hint">
        時期は「{formatPeriod(period)}」で入ります（あとでタップして直せる）
        <button className="link" onClick={() => setOpen(false)}>
          やめる
        </button>
      </p>
    </div>
  );
}

function sortGoals(goals: Goal[]): Goal[] {
  return [...goals].sort((a, b) => LEVELS.indexOf(a.level) - LEVELS.indexOf(b.level) || a.period.localeCompare(b.period));
}
