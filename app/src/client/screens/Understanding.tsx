import { useEffect, useRef, useState } from "react";
import { api, ApiError } from "../api";
import { Window } from "../Window";

interface Rule {
  id: number;
  text: string;
}
interface Message {
  id?: number;
  role: "user" | "assistant";
  content: string;
}

/**
 * AI の理解を直す対話。クエストがずれていると感じたら、ここで AI に話す。
 * AI が覚えた「決まり」は、次の朝からのクエスト作成に必ず使われる。決まりは自分で取り消せる。
 */
export function Understanding() {
  const [rules, setRules] = useState<Rule[]>([]);
  const [messages, setMessages] = useState<Message[]>([]);
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState("");
  const end = useRef<HTMLDivElement>(null);

  useEffect(() => {
    api<{ rules: Rule[]; messages: Message[] }>("/understanding").then((r) => {
      setRules(r.rules);
      setMessages(r.messages);
    });
  }, []);

  useEffect(() => {
    end.current?.scrollIntoView({ block: "nearest" });
  }, [messages]);

  async function send() {
    const content = text.trim();
    if (!content) return;
    setBusy(true);
    setNote("");
    setMessages((m) => [...m, { role: "user", content }]);
    setText("");
    try {
      const r = await api<{ reply: string; rules: Rule[] }>("/understanding/chat", { body: { text: content } });
      setMessages((m) => [...m, { role: "assistant", content: r.reply }]);
      setRules(r.rules);
    } catch (err) {
      // 送れなかった発言は、入力欄に戻す
      setMessages((m) => m.slice(0, -1));
      setText(content);
      const code = err instanceof ApiError ? err.code : "";
      setNote(
        code === "budget"
          ? "今月のAI費用が450円を超えたため、対話は止めています。"
          : code === "ai_unavailable"
            ? "AIに接続できません（APIキーが未設定の可能性があります）。"
            : "送信に失敗しました。",
      );
    } finally {
      setBusy(false);
    }
  }

  async function remove(id: number) {
    const r = await api<{ rules: Rule[] }>(`/understanding/${id}`, { method: "DELETE" });
    setRules(r.rules);
  }

  return (
    <Window title="AIの理解">
      <p className="system-line muted">クエストが目標とずれていると感じたら、ここで話してください。覚えた決まりは、次の朝のクエストから使われます。</p>
      {rules.length > 0 && (
        <ul className="rule-list">
          {rules.map((r) => (
            <li key={r.id}>
              <span>{r.text}</span>
              <button type="button" className="secondary small" onClick={() => remove(r.id)} aria-label={`「${r.text}」を取り消す`}>
                取消
              </button>
            </li>
          ))}
        </ul>
      )}
      {messages.length > 0 && (
        <div className="chat">
          {messages.map((m, i) => (
            <p key={m.id ?? `new-${i}`} className={`chat-line ${m.role}`}>
              {m.content}
            </p>
          ))}
          <div ref={end} />
        </div>
      )}
      <div className="form">
        <textarea
          className="report-text"
          rows={3}
          value={text}
          onChange={(e) => setText(e.target.value)}
          placeholder="例：作家の日に原稿ばかり出るが、今月はまだ題材を決める段階。"
          aria-label="AIへの発言"
        />
        <button type="button" onClick={send} disabled={busy || text.trim() === ""}>
          {busy ? "応答待ち…" : "送る"}
        </button>
      </div>
      {note && <p className="system-line warn">{note}</p>}
    </Window>
  );
}
