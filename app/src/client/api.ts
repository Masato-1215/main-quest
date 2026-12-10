/** サーバーの API を呼ぶ小さな道具。Cookie は同じドメインなので自動で送られる */

export class ApiError extends Error {
  constructor(
    public status: number,
    public code: string,
    /** 入力の間違いなど、サーバーが返した詳しい理由 */
    public details: string[] = [],
  ) {
    super(code);
  }
}

export async function api<T>(path: string, init?: { method?: string; body?: unknown }): Promise<T> {
  const res = await fetch(`/api${path}`, {
    method: init?.method ?? (init?.body === undefined ? "GET" : "POST"),
    headers: init?.body === undefined ? undefined : { "Content-Type": "application/json" },
    body: init?.body === undefined ? undefined : JSON.stringify(init.body),
  });
  const data = (await res.json().catch(() => ({}))) as { error?: string; details?: string[] };
  if (!res.ok) throw new ApiError(res.status, data.error ?? "unknown", data.details ?? []);
  return data as T;
}
