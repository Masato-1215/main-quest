import { useState } from "react";
import { AXIS_COLORS } from "../domain/axisColors";
import { createEntity, touch } from "../domain/entity";
import type { Axis } from "../domain/types";
import { sortAxes } from "../domain/sort";
import { useCollection, useRepository } from "../storage/RepositoryContext";
import { useFeedback } from "../ui/Feedback";
import { W } from "../ui/words";

// 軸の管理。軸の名前・色・数・並び順は、すべてユーザーが決める。

export function AxesEditor({ showRules = true, showAdd = true }: { showRules?: boolean; showAdd?: boolean }) {
  const repo = useRepository();
  const { confirm } = useFeedback();
  const axes = sortAxes(useCollection("axes"));
  const [name, setName] = useState("");

  async function add() {
    const trimmed = name.trim();
    if (!trimmed) return;
    // 保存を待つ間に次の入力が始まっても消さないよう、先に入力欄を空にする。
    setName("");
    await repo.axes.put(
      createEntity({
        name: trimmed,
        color: AXIS_COLORS[axes.length % AXIS_COLORS.length],
        order: axes.length === 0 ? 0 : axes[axes.length - 1].order + 1,
      }),
    );
  }

  async function move(index: number, delta: -1 | 1) {
    const other = axes[index + delta];
    const self = axes[index];
    if (!other) return;
    // 並び順の値を入れ替える。
    await repo.axes.putMany([touch(self, { order: other.order }), touch(other, { order: self.order })]);
  }

  async function remove(axis: Axis) {
    // ルートを消すと、そのルートの目標は地図にもクエストにも出なくなるので、一緒に消す（件数を先に伝える）。
    const logs = (await repo.workLogs.list()).filter((l) => l.axisId === axis.id);
    const goals = (await repo.goals.list()).filter((g) => g.axisId === axis.id);
    const parts = [goals.length > 0 && `地図の目標 ${goals.length} 件`, logs.length > 0 && `出撃記録 ${logs.length} 件`].filter(Boolean);
    const warning = parts.length > 0 ? `\nこのルートの${parts.join("と")}も消えます。` : "";
    const ok = await confirm(`ルート「${axis.name}」を削除しますか？${warning}\n心配なら、先にメニューの「書き出す」で保存できます。`, {
      okLabel: "削除する",
      danger: true,
    });
    if (!ok) return;
    await repo.goals.removeMany(goals.map((g) => g.id));
    await repo.workLogs.removeMany(logs.map((l) => l.id));
    await repo.axes.remove(axis.id);
  }

  return (
    <div>
      <ul className="list">
        {axes.map((axis, i) => (
          <li key={axis.id} className="axis-edit">
            <div className="list-item">
              <input
                type="color"
                value={axis.color}
                aria-label={`${axis.name}の色`}
                onChange={(e) => repo.axes.put(touch(axis, { color: e.target.value }))}
              />
              <input
                className="grow"
                defaultValue={axis.name}
                aria-label="ルートの名前"
                onBlur={(e) => {
                  const v = e.target.value.trim();
                  if (v && v !== axis.name) repo.axes.put(touch(axis, { name: v }));
                }}
              />
              <button className="small" disabled={i === 0} onClick={() => move(i, -1)} aria-label="上へ">
                ↑
              </button>
              <button className="small" disabled={i === axes.length - 1} onClick={() => move(i, 1)} aria-label="下へ">
                ↓
              </button>
              <button className="small danger" onClick={() => remove(axis)} aria-label="削除">
                ×
              </button>
            </div>
            {showRules && (
              <input
                className="rule-input"
                defaultValue={axis.rule ?? ""}
                maxLength={40}
                aria-label={`${axis.name}の${W.rule}`}
                placeholder={`${W.rule}（任意）例：夜22時以降はやらない`}
                onBlur={(e) => {
                  const v = e.target.value.trim();
                  if (v !== (axis.rule ?? "")) repo.axes.put(touch(axis, { rule: v || undefined }));
                }}
              />
            )}
          </li>
        ))}
      </ul>
      {showAdd && (
        <form
          className="row"
          onSubmit={(e) => {
            e.preventDefault();
            add();
          }}
        >
          <input
            className="grow"
            placeholder="新しいルート（例：個人開発）"
            value={name}
            onChange={(e) => setName(e.target.value)}
          />
          <button type="submit">追加</button>
        </form>
      )}
    </div>
  );
}
