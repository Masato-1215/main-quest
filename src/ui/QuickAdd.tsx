import { useState } from "react";

// 1行で追加する入力欄。長い文章ではなく、短く書いて Enter で決められることを大事にする。
export function QuickAdd({
  placeholder,
  onAdd,
  buttonLabel = "追加",
  autoFocus,
}: {
  placeholder: string;
  onAdd: (text: string) => void | Promise<void>;
  buttonLabel?: string;
  autoFocus?: boolean;
}) {
  const [text, setText] = useState("");
  return (
    <form
      className="row quick-add"
      onSubmit={(e) => {
        e.preventDefault();
        const t = text.trim();
        if (!t) return;
        // 保存を待つ間に次の入力が始まっても消さないよう、先に空にする。
        setText("");
        onAdd(t);
      }}
    >
      <input
        className="grow"
        placeholder={placeholder}
        value={text}
        maxLength={60}
        autoFocus={autoFocus}
        onChange={(e) => setText(e.target.value)}
      />
      <button type="submit" disabled={!text.trim()}>
        {buttonLabel}
      </button>
    </form>
  );
}
