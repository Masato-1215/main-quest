import type { Entity } from "./types";

/** 新しいデータを作るときに、ID と日時を付ける。 */
export function createEntity<T extends object>(fields: T): T & Entity {
  const now = new Date().toISOString();
  return { ...fields, id: crypto.randomUUID(), createdAt: now, updatedAt: now };
}

/** データを変更するときに、更新日時を新しくする。 */
export function touch<T extends Entity>(entity: T, changes: Partial<Omit<T, keyof Entity>>): T {
  return { ...entity, ...changes, updatedAt: new Date().toISOString() };
}
