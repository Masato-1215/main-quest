/** 軸の色。クエスト・目標・予定で同じ色を使い、どの軸かを一目で分かるようにする */
const COLORS: Record<string, string> = {
  作家: "#c7a2ff",
  個人開発: "#6fe3a6",
  本業: "#ffc76b",
  英語: "#7fd4ff",
  罰: "#ff7a7a",
};

export function axisColor(axis: string): string {
  return COLORS[axis] ?? "#9fb3c8";
}
