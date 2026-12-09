import { useState } from "react";
import { GoalsScreen } from "./screens/GoalsScreen";
import { HomeScreen } from "./screens/HomeScreen";
import { ImportScreen } from "./screens/ImportScreen";
import { RoadmapScreen } from "./screens/RoadmapScreen";
import { SettingsScreen } from "./screens/SettingsScreen";

// 画面の切り替え。スマホで片手で押せるよう、下にタブを並べる。
// 画面が少ないうちはライブラリを使わず、状態1つで切り替える。

const TABS = [
  { key: "home", label: "今日" },
  { key: "goals", label: "今月の目標" },
  { key: "roadmap", label: "ロードマップ" },
  { key: "import", label: "取り込み" },
  { key: "settings", label: "設定" },
] as const;

export type TabKey = (typeof TABS)[number]["key"];

export default function App() {
  const [tab, setTab] = useState<TabKey>("home");

  function open(next: TabKey) {
    setTab(next);
    window.scrollTo(0, 0);
  }

  return (
    <div className="app">
      <main className="content">
        {tab === "home" && <HomeScreen onOpen={open} />}
        {tab === "goals" && <GoalsScreen onOpenImport={() => open("import")} />}
        {tab === "roadmap" && <RoadmapScreen onOpenImport={() => open("import")} />}
        {tab === "import" && <ImportScreen onDone={(kind) => open(kind === "roadmap" ? "roadmap" : "goals")} />}
        {tab === "settings" && <SettingsScreen />}
      </main>
      <nav className="tabs">
        {TABS.map((t) => (
          <button key={t.key} className={t.key === tab ? "active" : undefined} onClick={() => open(t.key)}>
            {t.label}
          </button>
        ))}
      </nav>
    </div>
  );
}
