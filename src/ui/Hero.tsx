import { useMemo } from "react";
import type { HeroClass } from "../domain/types";
import { useCollection } from "../storage/RepositoryContext";
import { CAPE, CLASS_SPRITES } from "./heroLayers";

// 主人公のアバター（32×32 のドット絵）。職業ごとに絵が違う。
// レベルが上がると装備が変わる：Lv5 でマント、Lv10 で黄金の装備、Lv20 で光をまとう。

export const HERO_CLASSES: { value: HeroClass; name: string; titles: [string, string, string, string] }[] = [
  { value: "knight", name: "騎士", titles: ["見習い騎士", "騎士", "騎士団長", "伝説の騎士"] },
  { value: "mage", name: "魔導士", titles: ["見習い魔導士", "魔導士", "大魔導士", "伝説の賢者"] },
  { value: "paladin", name: "聖騎士", titles: ["見習い聖騎士", "聖騎士", "聖騎士長", "伝説の聖騎士"] },
  { value: "healer", name: "ヒーラー", titles: ["見習いヒーラー", "ヒーラー", "ハイヒーラー", "伝説のヒーラー"] },
];

/** 職業ごとの服の色（明るい色・影の色）と髪の色。 */
const CLASS_COLOR: Record<HeroClass, { b: string; B: string; h: string }> = {
  knight: { b: "#3b5bdb", B: "#28409e", h: "#6b3f2a" },
  mage: { b: "#7b3fc4", B: "#552a8c", h: "#f08ab4" },
  paladin: { b: "#e6eaf2", B: "#b8bfcc", h: "#e8c15a" },
  healer: { b: "#5cc8c0", B: "#3a9a93", h: "#c98a52" },
};

/** 選ばれている職業（まだなら騎士）。 */
export function useHeroClass(): HeroClass {
  const profiles = useCollection("profiles");
  const saved = profiles?.find((p) => p.id === "hero")?.heroClass;
  // 以前の版にあった職業（今はない）が保存されていたら、騎士にする。
  return HERO_CLASSES.some((c) => c.value === saved) ? saved! : "knight";
}

export function heroTitle(heroClass: HeroClass, level: number): string {
  const t = HERO_CLASSES.find((c) => c.value === heroClass)!.titles;
  if (level >= 20) return t[3];
  if (level >= 10) return t[2];
  if (level >= 5) return t[1];
  return t[0];
}

const N = 32;

export function HeroSprite({ level, size = 72, heroClass: classProp }: { level: number; size?: number; heroClass?: HeroClass }) {
  const saved = useHeroClass();
  const heroClass = classProp ?? saved;
  const grid = useMemo(() => compose(heroClass, level), [heroClass, level]);
  const palette = useMemo(() => paletteOf(heroClass, level), [heroClass, level]);

  return (
    <svg
      className={`hero-sprite${level >= 20 ? " aura" : ""}`}
      width={size}
      height={size}
      viewBox={`0 0 ${N} ${N}`}
      shapeRendering="crispEdges"
      aria-label={`${heroTitle(heroClass, level)} Lv${level}`}
    >
      {grid.flatMap((row, y) =>
        row.map((c, x) => (c === "." ? null : <rect key={`${x}-${y}`} x={x} y={y} width={1} height={1} fill={palette[c]} />)),
      )}
    </svg>
  );
}

/** マントと本体を重ね、最後に外側へ1マスの輪郭線を付ける。 */
function compose(heroClass: HeroClass, level: number): string[][] {
  const layers: readonly (readonly string[])[] = level >= 5 ? [CAPE, CLASS_SPRITES[heroClass]] : [CLASS_SPRITES[heroClass]];
  const grid = Array.from({ length: N }, () => Array<string>(N).fill("."));
  for (const layer of layers) {
    layer.forEach((row, y) => [...row].forEach((c, x) => c !== "." && (grid[y][x] = c)));
  }
  return grid.map((row, y) =>
    row.map((c, x) => {
      if (c !== ".") return c;
      const near = [grid[y][x + 1], grid[y][x - 1], grid[y + 1]?.[x], grid[y - 1]?.[x]];
      return near.some((n) => n !== undefined && n !== ".") ? "o" : ".";
    }),
  );
}

function paletteOf(heroClass: HeroClass, level: number): Record<string, string> {
  const golden = level >= 10;
  const { b, B, h } = CLASS_COLOR[heroClass];
  return {
    o: "#101020",
    s: "#f2c49b",
    S: "#d79f78",
    e: "#1a1a2e",
    E: "#ffffff",
    d: "#22203a",
    p: "#7cf0ff",
    n: "#b0485a",
    r: "#f08a9a",
    i: "#5b7fe0",
    h,
    m: golden ? "#e9d27a" : "#b8bfcc",
    M: golden ? "#b0913a" : "#7d8597",
    b,
    B,
    y: "#ffd54a",
    g: "#ffd54a",
    t: "#7a4b2a",
    l: "#2b2f55",
    k: "#4a2f1e",
    w: golden ? "#fff1b8" : "#e6eaf2",
    W: golden ? "#d9b850" : "#9aa3b8",
    c: "#d8344f",
    C: "#8f1f33",
    v: "#8a5a35",
    V: "#6a4226",
  };
}
