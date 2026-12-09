import { useRef, useState } from "react";
import { exportBackup, importBackup } from "../storage/backup";
import { useRepository } from "../storage/RepositoryContext";
import { AxesEditor } from "./AxesEditor";
import { HabitsEditor } from "./HabitsEditor";
import { TrainingsEditor } from "./TrainingsEditor";
import { PixelIcon } from "../ui/PixelIcon";
import { W } from "../ui/words";

// 設定画面：軸と毎日の習慣の管理、全データの書き出し／読み込み。

export function SettingsScreen() {
  const repo = useRepository();
  const fileInput = useRef<HTMLInputElement>(null);
  const [message, setMessage] = useState<string>();

  async function handleExport() {
    const backup = await exportBackup(repo);
    const blob = new Blob([JSON.stringify(backup, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `main-quest-backup-${backup.exportedAt.slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
    setMessage("セーブデータを書き出しました。");
  }

  async function handleImport(file: File) {
    if (!confirm("今のデータをすべて消して、このファイルの内容に置き換えます。よろしいですか？")) return;
    try {
      await importBackup(repo, await file.text());
      setMessage("読み込みました。");
    } catch (e) {
      setMessage(e instanceof Error ? e.message : "読み込みに失敗しました。");
    }
  }

  return (
    <section>
      <h2>
        <PixelIcon name="gear" color="var(--gold)" size={24} /> {W.menu}
      </h2>
      <h3>
        <PixelIcon name="sword" /> {W.axis}
      </h3>
      <p className="hint">並行して進める分野です（例：作家・個人開発・本業）。{W.home}で、{W.axis}ごとに{W.session}した日を記録します。</p>
      <AxesEditor />
      <h3>
        <PixelIcon name="star" /> {W.habit}
      </h3>
      <p className="hint">{W.axis}とは別に、毎日こなす任務です（例：英語 30分）。</p>
      <HabitsEditor />
      <h3>
        <PixelIcon name="dumbbell" /> {W.training}
      </h3>
      <p className="hint">目標には直接つながらないけれど、自分を強くするもの。積むと{W.stat}が上がります。</p>
      <TrainingsEditor />
      <h3>{W.save}</h3>
      <p className="hint">
        データはこの端末の中だけに保存されています。機種変更に備えて、ときどき書き出してください。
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
