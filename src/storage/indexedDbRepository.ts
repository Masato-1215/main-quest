import Dexie, { type Table } from "dexie";
import { COLLECTION_NAMES, type CollectionName, type Collections } from "../domain/types";
import type { Collection, Repository } from "./repository";

// 端末の中（ブラウザの IndexedDB）に保存する実装。
// Dexie は IndexedDB を扱いやすくするライブラリ。

class MainQuestDb extends Dexie {
  constructor() {
    super("main-quest");
    // "id" が主キー、それ以外は検索に使う項目。形を変えるときは version を上げて追記する。
    // version 1：最初の形（目標を段階ごとに別の表で持っていた）。
    this.version(1).stores({
      axes: "id, order",
      finalGoals: "id, axisId",
      yearlyMilestones: "id, axisId, year",
      quarterlyGoals: "id, axisId, quarter",
      monthPlans: "id, &month",
      monthlyGoals: "id, axisId, month",
      workLogs: "id, axisId, date",
      habits: "id, order",
      habitChecks: "id, habitId, date",
    });
    // version 2：目標を1つの木（goals）にまとめ、修練を足した。
    // 古い目標の表は JSON 取り込み用だったので、作り直しにあわせて消す。
    this.version(2).stores({
      finalGoals: null,
      yearlyMilestones: null,
      quarterlyGoals: null,
      monthlyGoals: null,
      goals: "id, axisId, level, parentId, period",
      trainings: "id, order",
      trainingLogs: "id, trainingId, date",
    });
    // version 3：主人公の見た目。
    this.version(3).stores({ heroLooks: "id" });
    // version 4：見た目の細かい選択をやめ、職業選択（profiles）にした。
    this.version(4).stores({ heroLooks: null, profiles: "id" });
    // version 5：月の振り返り（reviews）を足した。
    // ルートのルール・アイデンティティ文・影のエンディングは任意の項目なので、表の作りは変えずに済む。
    this.version(5).stores({ reviews: "id, month" });
  }
}

export function createIndexedDbRepository(): Repository {
  const db = new MainQuestDb();
  const listeners = new Set<() => void>();
  const notify = () => listeners.forEach((l) => l());

  function collection<K extends CollectionName>(name: K): Collection<Collections[K]> {
    const table = () => db.table(name) as Table<Collections[K], string>;
    return {
      list: () => table().toArray(),
      get: (id) => table().get(id),
      put: async (item) => {
        await table().put(item);
        notify();
      },
      putMany: async (items) => {
        await table().bulkPut(items);
        notify();
      },
      remove: async (id) => {
        await table().delete(id);
        notify();
      },
      removeMany: async (ids) => {
        await table().bulkDelete(ids);
        notify();
      },
    };
  }

  return {
    axes: collection("axes"),
    goals: collection("goals"),
    monthPlans: collection("monthPlans"),
    workLogs: collection("workLogs"),
    habits: collection("habits"),
    habitChecks: collection("habitChecks"),
    trainings: collection("trainings"),
    trainingLogs: collection("trainingLogs"),
    profiles: collection("profiles"),
    reviews: collection("reviews"),
    async replaceAll(data) {
      // 途中で失敗したときに半端な状態にならないよう、1つのトランザクションで行う。
      // Dexie の transaction は型が複雑すぎて TypeScript が解けないため、使う形だけに絞って呼ぶ。
      const transaction = db.transaction.bind(db) as unknown as (
        mode: "rw",
        tables: string[],
        scope: () => Promise<void>,
      ) => Promise<void>;
      await transaction("rw", [...COLLECTION_NAMES], async () => {
        for (const name of COLLECTION_NAMES) {
          const table: Table<unknown, string> = db.table(name);
          await table.clear();
          await table.bulkPut(data[name] as unknown[]);
        }
      });
      notify();
    },
    subscribe(listener) {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
  };
}
