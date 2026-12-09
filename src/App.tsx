import { useState } from "react";
import { HomeScreen } from "./screens/HomeScreen";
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

type TabKey = (typeof TABS)[number]["key"];

export default function App() {
  const [tab, setTab] = useState<TabKey>("home");

  return (
    <div className="app">
      <main className="content">
        {tab === "home" ? (
          <HomeScreen onOpenSettings={() => setTab("settings")} />
        ) : tab === "settings" ? (
          <SettingsScreen />
        ) : (
          <section>
            <h2>{TABS.find((t) => t.key === tab)?.label}</h2>
            <p className="hint">この画面はこれから作ります。</p>
          </section>
        )}
      </main>
      <nav className="tabs">
        {TABS.map((t) => (
          <button
            key={t.key}
            className={t.key === tab ? "active" : undefined}
            onClick={() => setTab(t.key)}
          >
            {t.label}
          </button>
        ))}
      </nav>
    </div>
  );
}
