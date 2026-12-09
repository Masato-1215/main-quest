import { createEntity, touch } from "../domain/entity";
import type { Profile } from "../domain/types";
import type { Repository } from "../storage/repository";
import { useCollection } from "../storage/RepositoryContext";

// 主人公の設定（1人分、id は "hero"）を読む・書く。

export function useProfile(): Profile | undefined {
  return useCollection("profiles")?.find((p) => p.id === "hero");
}

export async function saveProfile(repo: Repository, patch: Partial<Omit<Profile, "id" | "createdAt" | "updatedAt">>) {
  const saved = await repo.profiles.get("hero");
  await repo.profiles.put(saved ? touch(saved, patch) : { ...createEntity({ heroClass: "knight" as const, ...patch }), id: "hero" });
}
