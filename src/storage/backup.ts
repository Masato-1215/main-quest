import { COLLECTION_NAMES, type CollectionName, type Collections } from "../domain/types";
import type { Repository } from "./repository";

// 全データの書き出しと読み込み。バックアップと、将来クラウドへ引っ越すときの手段を兼ねる。

/** 書き出しファイルの形の版。データの形を変えたら上げ、古い版を読めるよう変換を足す。 */
export const SCHEMA_VERSION = 2;

export type BackupFile = {
  app: "main-quest";
  schemaVersion: number;
  exportedAt: string;
  data: { [K in CollectionName]: Collections[K][] };
};

export async function exportBackup(repo: Repository): Promise<BackupFile> {
  const entries = await Promise.all(
    COLLECTION_NAMES.map(async (name) => [name, await repo[name].list()] as const),
  );
  return {
    app: "main-quest",
    schemaVersion: SCHEMA_VERSION,
    exportedAt: new Date().toISOString(),
    data: Object.fromEntries(entries) as BackupFile["data"],
  };
}

/** 書き出しファイルを読み込む。形が合わなければ、何も変えずにエラーを投げる。 */
export async function importBackup(repo: Repository, text: string): Promise<void> {
  const file = parseBackup(text);
  await repo.replaceAll(file.data);
}

export function parseBackup(text: string): BackupFile {
  let raw: unknown;
  try {
    raw = JSON.parse(text);
  } catch {
    throw new Error("JSON として読めませんでした。");
  }
  if (!isObject(raw) || raw.app !== "main-quest") {
    throw new Error("このアプリの書き出しファイルではありません。");
  }
  if (raw.schemaVersion === 1) {
    throw new Error("作り直す前の版のセーブデータです。この版では読み込めません。");
  }
  if (typeof raw.schemaVersion !== "number" || raw.schemaVersion > SCHEMA_VERSION) {
    throw new Error("このアプリより新しい版で書き出されたファイルです。アプリを更新してください。");
  }
  if (!isObject(raw.data)) {
    throw new Error("データが見つかりません。");
  }
  const data = {} as Record<string, unknown[]>;
  for (const name of COLLECTION_NAMES) {
    const value = raw.data[name];
    if (value !== undefined && !Array.isArray(value)) {
      throw new Error(`${name} の形が正しくありません。`);
    }
    data[name] = value ?? [];
  }
  return { ...(raw as BackupFile), data: data as BackupFile["data"] };
}

function isObject(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}
