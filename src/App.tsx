import { useEffect, useState } from "react";
import { HomeScreen } from "./screens/HomeScreen";
import { MapScreen } from "./screens/MapScreen";
import { QuestScreen } from "./screens/QuestScreen";
import { ReviewScreen } from "./screens/ReviewScreen";
import { SettingsScreen } from "./screens/SettingsScreen";
import { FeedbackProvider, useFeedback } from "./ui/Feedback";
import { PixelIcon, type IconName } from "./ui/PixelIcon";
import { W } from "./ui/words";

// 画面の切り替え。スマホで片手で押せるよう、下にタブを並べる。
// 画面が少ないうちはライブラリを使わず、状態1つで切り替える。

const TABS = [
  { key: "home", label: W.home, icon: "flag" },
  { key: "quests", label: W.level.quest, icon: "scroll" },
  { key: "map", label: "地図", icon: "map" },
  { key: "settings", label: W.menu, icon: "gear" },
] as const satisfies readonly { key: string; label: string; icon: IconName }[];

export type TabKey = (typeof TABS)[number]["key"];
/** タブにない画面も含めた、開ける画面。 */
export type ScreenKey = TabKey | "review";

export default function App({ restored = false }: { restored?: boolean }) {
  return (
    <FeedbackProvider>
      <Shell restored={restored} />
    </FeedbackProvider>
  );
}

function Shell({ restored }: { restored: boolean }) {
  const [tab, setTab] = useState<ScreenKey>("home");
  const [back, setBack] = useState<TabKey>("home");
  const { toast } = useFeedback();

  useEffect(() => {
    if (restored) toast({ text: "保存の控えからデータを復元しました" }, 6000);
  }, [restored, toast]);

  function open(next: ScreenKey) {
    if (next === "review" && tab !== "review") setBack(tab);
    setTab(next);
    window.scrollTo(0, 0);
  }

  return (
    <div className="app">
      <main className="content">
        {tab === "home" && <HomeScreen onOpen={open} />}
        {tab === "quests" && <QuestScreen />}
        {tab === "map" && <MapScreen />}
        {tab === "settings" && <SettingsScreen onOpen={open} />}
        {tab === "review" && <ReviewScreen onBack={() => open(back)} />}
      </main>
      <nav className="tabs">
        {TABS.map((t) => (
          <button key={t.key} className={t.key === tab || (tab === "review" && t.key === back) ? "active" : undefined} onClick={() => open(t.key)}>
            <PixelIcon name={t.icon} size={22} />
            {t.label}
          </button>
        ))}
      </nav>
    </div>
  );
}
