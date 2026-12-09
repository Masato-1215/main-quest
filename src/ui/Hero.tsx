// 主人公のドット絵。16×16 のマス目を文字で描き、レベルが上がると装備が増える。
//   Lv5 でマント、Lv10 で王冠、Lv20 で光をまとう。

const PALETTE: Record<string, string> = {
  h: "#5b3a29", // 髪
  s: "#f5c9a0", // 肌
  e: "#1a1a2e", // 目
  b: "#3b6fd8", // 服
  g: "#ffd54a", // 金（ベルト・王冠）
  l: "#2b2f55", // 足
  k: "#6b4226", // 靴
  w: "#d9dde8", // 剣
  c: "#d8344f", // マント
};

const BASE = [
  "................",
  "......hhhh......",
  ".....hhhhhh.....",
  ".....hssssh.....",
  ".....sesses.....",
  ".....ssssss....w",
  "......ssss....w.",
  "....bbbbbbbb.w..",
  "...sbbbbbbbbs...",
  "...s.bbbbbb.s...",
  ".....bggggb.....",
  ".....bbbbbb.....",
  ".....ll..ll.....",
  ".....ll..ll.....",
  "....kkk..kkk....",
  "................",
];

// 装備は「BASE で空いているマス」にだけ重ねる。
const CAPE = [
  "", "", "", "", "", "", "",
  "...c........c...",
  "..cc........cc..",
  "..cc........cc..",
  "..cc........cc..",
  "..ccc......ccc..",
];
const CROWN = ["......g.g.g.....", ".....g....g....."];

export function heroTitle(level: number): string {
  if (level >= 30) return "伝説の冒険者";
  if (level >= 20) return "英雄";
  if (level >= 10) return "勇者";
  if (level >= 5) return "冒険者";
  return "見習い冒険者";
}

export function HeroSprite({ level, size = 64 }: { level: number; size?: number }) {
  const grid = BASE.map((row) => [...row]);
  const overlay = (layer: string[]) =>
    layer.forEach((row, y) => [...row].forEach((c, x) => c !== "." && grid[y][x] === "." && (grid[y][x] = c)));
  if (level >= 5) overlay(CAPE);
  if (level >= 10) overlay(CROWN);

  return (
    <svg
      className={`hero-sprite${level >= 20 ? " aura" : ""}`}
      width={size}
      height={size}
      viewBox="0 0 16 16"
      shapeRendering="crispEdges"
      aria-label={`主人公 Lv${level}`}
    >
      {grid.flatMap((row, y) =>
        row.map((c, x) => (c === "." ? null : <rect key={`${x}-${y}`} x={x} y={y} width={1} height={1} fill={PALETTE[c]} />)),
      )}
    </svg>
  );
}
