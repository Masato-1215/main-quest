import { useState } from "react";

// 開いている／閉じている状態を、端末に覚えておく（次に開いたときも同じ状態にする）。
// これは画面の状態で、ユーザーのデータではないので、セーブデータには入れない。

const PREFIX = "main-quest:open:";

export function useOpen(key: string, initial: boolean): [boolean, () => void] {
  const [open, setOpen] = useState<boolean>(() => {
    const saved = localStorage.getItem(PREFIX + key);
    return saved === null ? initial : saved === "1";
  });
  function toggle() {
    setOpen((v) => {
      localStorage.setItem(PREFIX + key, v ? "0" : "1");
      return !v;
    });
  }
  return [open, toggle];
}
