import { useState } from "react";
import { currentPeriod } from "../domain/dates";
import { createEntity } from "../domain/entity";
import { bossHp } from "../domain/progress";
import { sortAxes } from "../domain/sort";
import type { Axis, Goal, GoalLevel } from "../domain/types";
import { useCollection, useRepository } from "../storage/RepositoryContext";
import { Gauge } from "../ui/Gauge";
import { GoalItem } from "../ui/GoalItem";
import { PixelIcon, type IconName } from "../ui/PixelIcon";
import { QuickAdd } from "../ui/QuickAdd";
import { LEVELS, W } from "../ui/words";

// 冒険の地図：エンディング → 章 → ボス → クエスト を、ジョブごとに木の形で見せる。
// どの目標の下にも「＋」で1つ下の段階を1行で足せる。どの段階から書き始めてもいい
// （エンディングが決まっていなくても、ボスやクエストだけで遊べる）。

const ICON: Record<GoalLevel, IconName> = { ending: "crown", chapter: "book", boss: "skull", quest: "scroll" };
const COLOR: Record<GoalLevel, string> = { ending: "var(--gold)", chapter: "var(--mp)", boss: "var(--hp)", quest: "var(--text)" };

export function MapScreen() {
  const axes = sortAxes(useCollection("axes"));
  const goals = useCollection("goals") ?? [];
  return (
    <section>
      <h2>
        <PixelIcon name="map" color="var(--gold)" size={24} /> {W.roadmap}
      </h2>
      <p className="hint">
        大きな目標から小さな目標へ。{W.level.ending} → {W.level.chapter} → {W.level.boss} → {W.level.quest} の順につながります。どれも1行で書けます。
      </p>
      {axes.length === 0 && <p className="hint">まず{W.menu}で{W.axis}を作ってください。</p>}
      {axes.map((axis) => (
        <AxisTree key={axis.id} axis={axis} goals={goals.filter((g) => g.axisId === axis.id)} />
      ))}
    </section>
  );
}

function AxisTree({ axis, goals }: { axis: Axis; goals: Goal[] }) {
  const ids = new Set(goals.map((g) => g.id));
  // 親がない（または消えた）目標が木の根になる。
  const roots = sortGoals(goals.filter((g) => !g.parentId || !ids.has(g.parentId)));
  return (
    <div className="axis-block" style={{ borderLeftColor: axis.color }}>
      <h3>
        <PixelIcon name="sword" color={axis.color} /> {axis.name}
      </h3>
      {roots.map((g) => (
        <Node key={g.id} goal={g} all={goals} />
      ))}
      <AddChild axisId={axis.id} level="ending" label={`${W.level.ending}を決める`} />
    </div>
  );
}

function Node({ goal, all }: { goal: Goal; all: Goal[] }) {
  const children = sortGoals(all.filter((g) => g.parentId === goal.id));
  const childLevel = LEVELS[LEVELS.indexOf(goal.level) + 1] as GoalLevel | undefined;
  const hp = goal.level === "boss" ? bossHp(goal, all) : undefined;
  return (
    <div className={`node level-${goal.level}`}>
      <div className="node-head">
        <span className="node-icon">
          <PixelIcon name={ICON[goal.level]} color={COLOR[goal.level]} />
        </span>
        <div className="grow">
          <GoalItem goal={goal} showPeriod>
            {hp !== undefined && <Gauge value={hp} max={1} color="var(--hp)" label="HP" />}
          </GoalItem>
        </div>
      </div>
      <div className="node-children">
        {children.map((c) => (
          <Node key={c.id} goal={c} all={all} />
        ))}
        {childLevel && goal.status !== "dropped" && (
          <AddChild axisId={goal.axisId} level={childLevel} parentId={goal.id} label={`＋${W.level[childLevel]}`} />
        )}
      </div>
    </div>
  );
}

/** 「＋」を押すと1行の入力欄が開く。期間は今の年・四半期・月が自動で入る（あとで直せる）。 */
function AddChild({ axisId, level, parentId, label }: { axisId: string; level: GoalLevel; parentId?: string; label: string }) {
  const repo = useRepository();
  const [open, setOpen] = useState(false);
  if (!open) {
    return (
      <button className="add-child" onClick={() => setOpen(true)}>
        {label}
      </button>
    );
  }
  return (
    <div className="add-form">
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
              period: level === "ending" ? String(Number(currentPeriod("chapter")) + 10) : currentPeriod(level),
              status: "open" as const,
            }),
          );
          setOpen(false);
        }}
      />
      <button className="link" onClick={() => setOpen(false)}>
        やめる
      </button>
    </div>
  );
}

function sortGoals(goals: Goal[]): Goal[] {
  return [...goals].sort((a, b) => LEVELS.indexOf(a.level) - LEVELS.indexOf(b.level) || a.period.localeCompare(b.period));
}
