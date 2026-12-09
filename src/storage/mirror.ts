import { COLLECTION_NAMES } from "../domain/types";
import { exportBackup, parseBackup } from "./backup";
import type { Repository } from "./repository";

// 保存の二重化。
// 本体は IndexedDB に保存し、変わるたびに同じ内容を localStorage にも写しておく（ミラー）。
// 起動したとき IndexedDB が空でミラーが残っていれば、ミラーから戻す。
// どちらか片方が消えても、もう片方から復元できる。

const MIRROR_KEY = "main-quest:mirror";
const MIRROR_AT_KEY = "main-quest:mirror-at";
const LAST_EXPORT_KEY = "main-quest:last-export";

/** 起動時に呼ぶ。必要ならミラーから復元し、そのあと変更のたびにミラーを更新する。 */
export async function startMirror(repo: Repository): Promise<{ restored: boolean }> {
  let restored = false;
  const empty = await isEmpty(repo);
  const saved = localStorage.getItem(MIRROR_KEY);
  if (empty && saved) {
    try {
      await repo.replaceAll(parseBackup(saved).data);
      restored = true;
    } catch {
      // ミラーが壊れていたら使わない（本体の空の状態のまま進む）。
    }
  }
  if (!empty) await writeMirror(repo);

  let timer: number | undefined;
  repo.subscribe(() => {
    window.clearTimeout(timer);
    timer = window.setTimeout(() => void writeMirror(repo), 300);
  });
  return { restored };
}

async function isEmpty(repo: Repository): Promise<boolean> {
  for (const name of COLLECTION_NAMES) {
    if ((await repo[name].list()).length > 0) return false;
  }
  return true;
}

async function writeMirror(repo: Repository): Promise<void> {
  try {
    const backup = await exportBackup(repo);
    localStorage.setItem(MIRROR_KEY, JSON.stringify(backup));
    localStorage.setItem(MIRROR_AT_KEY, backup.exportedAt);
  } catch {
    // 容量オーバーなどで書けなくても、本体の保存は続ける。
  }
}

/** 最後に自動で二重保存した日時。 */
export function lastMirrorAt(): string | null {
  return localStorage.getItem(MIRROR_AT_KEY);
}

/** 最後にファイルへ書き出した日時。 */
export function lastExportAt(): string | null {
  return localStorage.getItem(LAST_EXPORT_KEY);
}

export function markExported(at: string): void {
  localStorage.setItem(LAST_EXPORT_KEY, at);
}
