import { useMemo } from "react";
import type { HeroLook } from "../domain/types";
import { useCollection } from "../storage/RepositoryContext";
import { LAYERS } from "./heroLayers";

// 主人公のドット絵（32×32）。部品（体・髪型・剣・マント・王冠）を重ねて描く。
// 髪・服・肌の色はユーザーが選べる。影の色は選んだ色から自動で作る。
// レベルが上がると装備が増える：Lv5 でマント、Lv10 で王冠、Lv20 で光をまとう。

export const HAIR_STYLES: { value: HeroLook["hairStyle"]; label: string }[] = [
  { value: "short", label: "ショート" },
  { value: "long", label: "ロング" },
  { value: "pony", label: "ポニー" },
];
export const HAIR_COLORS = ["#6b3f2a", "#2a2433", "#e8c15a", "#d9576b", "#5a8de0", "#e8e8f0"];
export const OUTFIT_COLORS = ["#3b6fd8", "#2f9e44", "#9c36b5", "#e8590c", "#2b2f55", "#c2255c"];
export const SKIN_COLORS = ["#f6cfa8", "#e0ac7e", "#a8704a"];

export const DEFAULT_LOOK: Omit<HeroLook, "id" | "createdAt" | "updatedAt"> = {
  hairStyle: "short",
  hairColor: HAIR_COLORS[0],
  outfitColor: OUTFIT_COLORS[0],
  skinColor: SKIN_COLORS[0],
};

/** 保存されている見た目（なければ最初の見た目）。 */
export function useHeroLook(): Omit<HeroLook, "id" | "createdAt" | "updatedAt"> {
  const looks = useCollection("heroLooks");
  return looks?.find((l) => l.id === "hero") ?? DEFAULT_LOOK;
}

export function heroTitle(level: number): string {
  if (level >= 30) return "伝説の冒険者";
  if (level >= 20) return "英雄";
  if (level >= 10) return "勇者";
  if (level >= 5) return "冒険者";
  return "見習い冒険者";
}

const N = 32;

export function HeroSprite({
  level,
  size = 72,
  look: lookProp,
}: {
  level: number;
  size?: number;
  look?: Omit<HeroLook, "id" | "createdAt" | "updatedAt">;
}) {
  const saved = useHeroLook();
  const look = lookProp ?? saved;
  const grid = useMemo(() => compose(look.hairStyle, level), [look.hairStyle, level]);
  const palette = useMemo(() => paletteOf(look), [look]);

  return (
    <svg
      className={`hero-sprite${level >= 20 ? " aura" : ""}`}
      width={size}
      height={size}
      viewBox={`0 0 ${N} ${N}`}
      shapeRendering="crispEdges"
      aria-label={`主人公 Lv${level}`}
    >
      {grid.flatMap((row, y) =>
        row.map((c, x) => (c === "." ? null : <rect key={`${x}-${y}`} x={x} y={y} width={1} height={1} fill={palette[c]} />)),
      )}
    </svg>
  );
}

/** 部品を重ね、最後に外側へ1マスの輪郭線を付ける。 */
function compose(hairStyle: HeroLook["hairStyle"], level: number): string[][] {
  const order: (keyof typeof LAYERS)[] = [];
  if (level >= 5) order.push("cape");
  order.push("body", hairStyle, "sword");
  if (level >= 10) order.push("crown");

  const grid = Array.from({ length: N }, () => Array<string>(N).fill("."));
  for (const name of order) {
    LAYERS[name].forEach((row, y) => [...row].forEach((c, x) => c !== "." && (grid[y][x] = c)));
  }
  return grid.map((row, y) =>
    row.map((c, x) => {
      if (c !== ".") return c;
      const near = [grid[y][x + 1], grid[y][x - 1], grid[y + 1]?.[x], grid[y - 1]?.[x]];
      return near.some((n) => n !== undefined && n !== ".") ? "o" : ".";
    }),
  );
}

function paletteOf(look: Omit<HeroLook, "id" | "createdAt" | "updatedAt">): Record<string, string> {
  return {
    o: "#141428",
    s: look.skinColor,
    S: shade(look.skinColor, -0.12),
    e: "#2a2140",
    E: "#ffffff",
    i: "#5b7fe0",
    r: "#f08a9a",
    m: "#b0485a",
    h: look.hairColor,
    H: shade(look.hairColor, -0.25),
    L: shade(look.hairColor, 0.2),
    b: look.outfitColor,
    B: shade(look.outfitColor, -0.25),
    g: "#ffd54a",
    y: "#fff3b0",
    l: "#2b2f55",
    k: "#6b4226",
    w: "#e6eaf2",
    W: "#9aa3b8",
    c: "#d8344f",
    C: "#a3223a",
  };
}

/** 色を明るく（amount > 0）または暗く（amount < 0）する。 */
function shade(hex: string, amount: number): string {
  const n = parseInt(hex.slice(1), 16);
  const ch = [(n >> 16) & 255, (n >> 8) & 255, n & 255].map((v) =>
    Math.round(amount < 0 ? v * (1 + amount) : v + (255 - v) * amount),
  );
  return `#${ch.map((v) => v.toString(16).padStart(2, "0")).join("")}`;
}
