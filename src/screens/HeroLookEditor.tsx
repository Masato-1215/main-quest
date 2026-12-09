import { createEntity, touch } from "../domain/entity";
import type { HeroLook } from "../domain/types";
import { useCollection, useRepository } from "../storage/RepositoryContext";
import { DEFAULT_LOOK, HAIR_COLORS, HAIR_STYLES, HeroSprite, OUTFIT_COLORS, SKIN_COLORS } from "../ui/Hero";

// 主人公の見た目を選ぶ。タップするとすぐに反映される。

type Look = Omit<HeroLook, "id" | "createdAt" | "updatedAt">;

export function HeroLookEditor() {
  const repo = useRepository();
  const saved = useCollection("heroLooks")?.find((l) => l.id === "hero");
  const look: Look = saved ?? DEFAULT_LOOK;

  function set(changes: Partial<Look>) {
    repo.heroLooks.put(saved ? touch(saved, changes) : { ...createEntity({ ...DEFAULT_LOOK, ...changes }), id: "hero" });
  }

  return (
    <div className="look-editor">
      <HeroSprite level={1} size={96} look={look} />
      <div className="grow">
        <div className="row">
          {HAIR_STYLES.map((s) => (
            <button key={s.value} className={look.hairStyle === s.value ? "small on" : "small"} onClick={() => set({ hairStyle: s.value })}>
              {s.label}
            </button>
          ))}
        </div>
        <Swatches label="髪" colors={HAIR_COLORS} value={look.hairColor} onPick={(c) => set({ hairColor: c })} />
        <Swatches label="服" colors={OUTFIT_COLORS} value={look.outfitColor} onPick={(c) => set({ outfitColor: c })} />
        <Swatches label="肌" colors={SKIN_COLORS} value={look.skinColor} onPick={(c) => set({ skinColor: c })} />
      </div>
    </div>
  );
}

function Swatches({ label, colors, value, onPick }: { label: string; colors: string[]; value: string; onPick: (c: string) => void }) {
  return (
    <div className="swatches">
      <span className="pixel">{label}</span>
      {colors.map((c) => (
        <button
          key={c}
          className={c === value ? "swatch on" : "swatch"}
          style={{ background: c }}
          onClick={() => onPick(c)}
          aria-label={`${label}の色 ${c}`}
        />
      ))}
    </div>
  );
}
