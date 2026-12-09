import type { BossHp } from "../domain/progress";
import { Gauge } from "./Gauge";
import { W } from "./words";

// ボスの HP バーと、何で削れたかの内訳。数字は事実だけを並べ、良い悪いは書かない。

export function BossGauge({ hp }: { hp: BossHp }) {
  const parts: string[] = [];
  if (hp.quests.total > 0) parts.push(`${W.level.quest} ${hp.quests.done}/${hp.quests.total}`);
  if (hp.sessions.target > 0) parts.push(`${W.session} ${hp.sessions.done}/${hp.sessions.target}回`);
  return (
    <div className="boss-gauge">
      <Gauge value={hp.hp} max={1} color="var(--hp)" label="HP" />
      <div className="hint boss-breakdown">
        {parts.length > 0 ? `攻撃：${parts.join("・")}` : `${W.level.quest}をつなぐか、出撃の目標回数を決めると攻撃できる`}
      </div>
    </div>
  );
}
