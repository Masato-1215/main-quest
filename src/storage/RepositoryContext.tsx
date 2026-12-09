import { createContext, useContext, useEffect, useState, type ReactNode } from "react";
import type { CollectionName, Collections } from "../domain/types";
import type { Repository } from "./repository";

// 画面から「保存の窓口」を使うための仕組み。
// どの実装を使うかは main.tsx で1回だけ決め、画面は useRepository() で受け取るだけにする。

const RepositoryContext = createContext<Repository | null>(null);

export function RepositoryProvider({ repo, children }: { repo: Repository; children: ReactNode }) {
  return <RepositoryContext.Provider value={repo}>{children}</RepositoryContext.Provider>;
}

export function useRepository(): Repository {
  const repo = useContext(RepositoryContext);
  if (!repo) throw new Error("RepositoryProvider の中で使ってください。");
  return repo;
}

/** ある種類のデータの一覧を読み、データが変わったら読み直す。 */
export function useCollection<K extends CollectionName>(name: K): Collections[K][] | undefined {
  const repo = useRepository();
  const [items, setItems] = useState<Collections[K][]>();
  useEffect(() => {
    let alive = true;
    const load = () => {
      repo[name].list().then((list) => {
        if (alive) setItems(list as Collections[K][]);
      });
    };
    load();
    const unsubscribe = repo.subscribe(load);
    return () => {
      alive = false;
      unsubscribe();
    };
  }, [repo, name]);
  return items;
}
