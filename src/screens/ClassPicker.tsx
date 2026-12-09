import { createEntity, touch } from "../domain/entity";
import type { HeroClass } from "../domain/types";
import { useCollection, useRepository } from "../storage/RepositoryContext";
import { HERO_CLASSES, HeroSprite } from "../ui/Hero";

// 職業選択。4人の中から1人を選ぶ。いつでも変えられ、レベルや記録はそのまま。

export function ClassPicker() {
  const repo = useRepository();
  const saved = useCollection("profiles")?.find((p) => p.id === "hero");
  const current: HeroClass = saved?.heroClass ?? "knight";

  function pick(heroClass: HeroClass) {
    repo.profiles.put(saved ? touch(saved, { heroClass }) : { ...createEntity({ heroClass }), id: "hero" });
  }

  return (
    <div className="class-picker">
      {HERO_CLASSES.map((c) => (
        <button key={c.value} className={c.value === current ? "class-card on" : "class-card"} onClick={() => pick(c.value)}>
          <HeroSprite level={1} size={64} heroClass={c.value} />
          <span>{c.name}</span>
        </button>
      ))}
    </div>
  );
}
