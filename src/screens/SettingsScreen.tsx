import { useRef, useState } from "react";
import { exportBackup, importBackup } from "../storage/backup";
import { lastExportAt, lastMirrorAt, markExported } from "../storage/mirror";
import { useFeedback } from "../ui/Feedback";
import { Guide } from "./Guide";
import { IdentityField, ShadowEndingField } from "./ProfileFields";
import type { ScreenKey } from "../App";
import { useRepository } from "../storage/RepositoryContext";
import { AxesEditor } from "./AxesEditor";
import { HabitsEditor } from "./HabitsEditor";
import { ClassPicker } from "./ClassPicker";
import { TrainingsEditor } from "./TrainingsEditor";
import { PixelIcon } from "../ui/PixelIcon";
import { W } from "../ui/words";

// 設定画面：軸と毎日の習慣の管理、全データの書き出し／読み込み。

export function SettingsScreen({ onOpen }: { onOpen: (screen: ScreenKey) => void }) {
  const repo = useRepository();
  const fileInput = useRef<HTMLInputElement>(null);
  const [message, setMessage] = useState<string>();
  const { confirm } = useFeedback();
  const [guide, setGuide] = useState(false);
  const [exportedAt, setExportedAt] = useState(lastExportAt);

  async function handleExport() {
    const backup = await exportBackup(repo);
    const blob = new Blob([JSON.stringify(backup, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `main-quest-backup-${backup.exportedAt.slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
    markExported(backup.exportedAt);
    setExportedAt(backup.exportedAt);
    setMessage("セーブデータを書き出しました。");
  }

  async function handleImport(file: File) {
    const ok = await confirm(
      `「${file.name}」を読み込みます。\n今のデータはすべて消えて、このファイルの内容に置き換わります。\n心配なら、先に「書き出す」で今のデータを保存してください。`,
      { okLabel: "読み込む", danger: true },
    );
    if (!ok) return;
    try {
      await importBackup(repo, await file.text());
      setMessage("読み込みました。");
    } catch (e) {
      setMessage(e instanceof Error ? e.message : "読み込みに失敗しました。");
    }
  }

  if (guide) {
    return (
      <section>
        <h2>
          <PixelIcon name="book" color="var(--gold)" size={24} /> あそびかた
        </h2>
        <button className="link" onClick={() => setGuide(false)}>
          ◀ {W.menu}に戻る
        </button>
        <Guide />
        <button onClick={() => setGuide(false)}>◀ {W.menu}に戻る</button>
      </section>
    );
  }

  return (
    <section>
      <h2>
        <PixelIcon name="gear" color="var(--gold)" size={24} /> {W.menu}
      </h2>
      <button className="menu-link" onClick={() => setGuide(true)}>
        <span>
          <PixelIcon name="book" color="var(--gold)" /> あそびかた（ことばの意味）
        </span>
        ▶
      </button>
      <button className="menu-link" onClick={() => onOpen("review")}>
        <span>
          <PixelIcon name="book" color="var(--gold)" /> 今月の振り返り（{W.review}）
        </span>
        ▶
      </button>
      <h3>
        <PixelIcon name="heart" /> 主人公
      </h3>
      <ClassPicker />
      <IdentityField />
      <ShadowEndingField />
      <h3>
        <PixelIcon name="sword" /> {W.axis}
      </h3>
      <AxesEditor />
      <h3>
        <PixelIcon name="star" /> {W.habit}
      </h3>
      <HabitsEditor />
      <h3>
        <PixelIcon name="dumbbell" /> {W.training}
      </h3>
      <TrainingsEditor />
      <h3>{W.save}</h3>
      <p className="hint">
        データはこの端末の中だけ（本体と控えの2か所に自動で保存）。機種変更や念のために、ときどき書き出そう。
      </p>
      <p className="save-meta">
        最終バックアップ：{exportedAt ? formatDateTime(exportedAt) : "まだ書き出していません"}
        <br />
        自動の控え：{formatDateTime(lastMirrorAt()) || "—"}
        <br />
        ファイル形式：JSON（.json）。書き出し・読み込みとも同じ形式
      </p>
      <div className="row">
        <button onClick={handleExport}>書き出す</button>
        <button onClick={() => fileInput.current?.click()}>読み込む</button>
        <input
          ref={fileInput}
          type="file"
          accept="application/json,.json"
          hidden
          onChange={(e) => {
            const file = e.target.files?.[0];
            if (file) handleImport(file);
            e.target.value = "";
          }}
        />
      </div>
      {message && <p className="message">{message}</p>}
    </section>
  );
}

function formatDateTime(iso: string | null): string {
  if (!iso) return "";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}/${pad(d.getMonth() + 1)}/${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}`;
}
