import type { CollectionName, Collections } from "../domain/types";

// 「保存の窓口」。
// 画面やロジックはこの形だけを知っていて、実際にどこへ保存するか（端末の中か、クラウドか）は知らない。
// クラウドに移るときは、この形を満たす別の実装を作って差し替える。

export interface Collection<T> {
  list(): Promise<T[]>;
  get(id: string): Promise<T | undefined>;
  put(item: T): Promise<void>;
  putMany(items: T[]): Promise<void>;
  remove(id: string): Promise<void>;
  removeMany(ids: string[]): Promise<void>;
}

export type Repository = {
  [K in CollectionName]: Collection<Collections[K]>;
} & {
  /** 全データを消して、渡されたデータで置き換える（バックアップの読み込み用）。 */
  replaceAll(data: { [K in CollectionName]: Collections[K][] }): Promise<void>;
  /** データが変わったときに呼ばれる関数を登録する。戻り値を呼ぶと登録解除。 */
  subscribe(listener: () => void): () => void;
};
