import { useState } from "react";
import { formatPeriod } from "../domain/dates";
import { touch } from "../domain/entity";
import type { Goal, GoalStatus } from "../domain/types";
import { useRepository } from "../storage/RepositoryContext";
import { useFeedback } from "./Feedback";
import { W } from "./words";

// 目標1件の表示と編集。タイトルをタップすると、その場で直せる。
// 状態ボタンは 挑戦中 → CLEAR → 撤退 → 挑戦中 と順に切り替わる。

const NEXT: Record<GoalStatus, GoalStatus> = { open: "done", done: "dropped", dropped: "open" };
const LABEL: Record<GoalStatus, string> = { open: "挑戦中", done: `✓ ${W.clear}`, dropped: W.drop };
const STATUS_TOAST: Record<GoalStatus, string> = { open: "挑戦中に戻した", done: `${W.clear}！`, dropped: W.drop };

export function GoalItem({
  goal,
  showPeriod,
  compact,
  children,
}: {
  goal: Goal;
  showPeriod?: boolean;
  /** 地図用の小さい表示 */
  compact?: boolean;
  children?: React.ReactNode;
}) {
  const repo = useRepository();
  const { toast } = useFeedback();
  const [editing, setEditing] = useState(false);

  async function cycle() {
    const before = goal;
    const status = NEXT[goal.status];
    await repo.goals.put(touch(goal, { status, doneAt: status === "done" ? new Date().toISOString() : undefined }));
    // 誤タップでもすぐ戻せるよう、数秒間「取り消し」を出す。
    toast(
      {
        text: `${STATUS_TOAST[status]}：${goal.title}`,
        actionLabel: "取り消し",
        onAction: () => void repo.goals.put(touch(before, { status: before.status, doneAt: before.doneAt })),
      },
      5000,
    );
  }

  if (editing) return <GoalEditor goal={goal} onClose={() => setEditing(false)} />;

  return (
    <div className={`goal ${goal.status} level-${goal.level}${compact ? " compact" : ""}`}>
      <button className="goal-body" onClick={() => setEditing(true)} aria-label={`${goal.title}を編集`}>
        <div className="goal-title">
          {showPeriod && (
            <span className="tag">
              {compact && `${W.level[goal.level]} `}
              {formatPeriod(goal.period)}
            </span>
          )}
          {goal.title}
        </div>
        {goal.doneWhen && (
          <div className="hint">
            {W.doneWhen}：{goal.doneWhen}
          </div>
        )}
        {children}
      </button>
      <button className={goal.status === "done" ? "check on" : "check"} onClick={cycle}>
        {LABEL[goal.status]}
      </button>
    </div>
  );
}

function GoalEditor({ goal, onClose }: { goal: Goal; onClose: () => void }) {
  const repo = useRepository();
  const { confirm } = useFeedback();
  const [title, setTitle] = useState(goal.title);
  const [doneWhen, setDoneWhen] = useState(goal.doneWhen ?? "");
  const [period, setPeriod] = useState(goal.period);

  async function save() {
    if (!title.trim()) return;
    await repo.goals.put(touch(goal, { title: title.trim(), doneWhen: doneWhen.trim() || undefined, period: period.trim() || goal.period }));
    onClose();
  }

  async function remove() {
    if (!(await confirm(`「${goal.title}」を消しますか？\n下につながる目標は消えず、つながりだけが外れます。`, { okLabel: "消す", danger: true }))) return;
    const children = (await repo.goals.list()).filter((g) => g.parentId === goal.id);
    await repo.goals.putMany(children.map((c) => touch(c, { parentId: undefined })));
    await repo.goals.remove(goal.id);
  }

  return (
    <form
      className="panel goal-editor"
      onSubmit={(e) => {
        e.preventDefault();
        save();
      }}
    >
      <label>
        <span className="pixel">{W.level[goal.level]}</span>
        <input value={title} maxLength={60} onChange={(e) => setTitle(e.target.value)} autoFocus />
      </label>
      <label>
        <span className="hint">{W.doneWhen}（任意）</span>
        <input value={doneWhen} maxLength={60} placeholder="例：原稿用紙30枚" onChange={(e) => setDoneWhen(e.target.value)} />
      </label>
      <label>
        <span className="hint">時期（{periodHint(goal.level)}）</span>
        <input value={period} onChange={(e) => setPeriod(e.target.value)} />
      </label>
      <div className="row">
        <button type="submit" className="primary">
          決定
        </button>
        <button type="button" onClick={onClose}>
          やめる
        </button>
        <button type="button" className="danger" onClick={remove}>
          消す
        </button>
      </div>
    </form>
  );
}

function periodHint(level: Goal["level"]): string {
  return { ending: "例：2036", chapter: "例：2027", boss: "例：2027-Q1", quest: "例：2027-01" }[level];
}
