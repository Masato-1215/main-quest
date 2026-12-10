import { useEffect, useState } from "react";
import { api, ApiError } from "./api";
import { Window } from "./Window";

type State = { kind: "loading" } | { kind: "login" } | { kind: "ready"; userId: string };

export function App() {
  const [state, setState] = useState<State>({ kind: "loading" });

  useEffect(() => {
    api<{ userId: string }>("/me")
      .then((me) => setState({ kind: "ready", userId: me.userId }))
      .catch(() => setState({ kind: "login" }));
  }, []);

  if (state.kind === "loading") return <main className="screen" />;
  if (state.kind === "login") {
    return <Login onDone={(userId) => setState({ kind: "ready", userId })} />;
  }
  return <Home />;
}

function Login({ onDone }: { onDone: (userId: string) => void }) {
  const [password, setPassword] = useState("");
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setMessage("");
    try {
      const me = await api<{ userId: string }>("/auth/login", { body: { password } });
      onDone(me.userId);
    } catch (err) {
      const code = err instanceof ApiError ? err.code : "";
      setMessage(code === "too_many_attempts" ? "試行回数の上限に達しました。15分後に再試行してください。" : "認証に失敗しました。");
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="screen">
      <Window title="SYSTEM">
        <p className="system-line">プレイヤーの認証が必要です。</p>
        <form onSubmit={submit} className="form">
          <input
            type="password"
            autoComplete="current-password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            placeholder="パスワード"
            aria-label="パスワード"
          />
          <button type="submit" disabled={busy || password === ""}>
            認証
          </button>
        </form>
        {message && <p className="system-line warn">{message}</p>}
      </Window>
    </main>
  );
}

function Home() {
  return (
    <main className="screen">
      <Window title="本日のクエスト">
        <p className="system-line">クエストはまだ届いていません。</p>
      </Window>
    </main>
  );
}
