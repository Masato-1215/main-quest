import { createContext, useCallback, useContext, useRef, useState, type ReactNode } from "react";

// 画面の上に出す「確認ダイアログ」と「トースト（取り消しボタン付きの知らせ）」。
// ブラウザ標準の confirm() はホーム画面に追加したアプリで見た目がそろわないため、自前で出す。

type Toast = { text: string; actionLabel?: string; onAction?: () => void };
type ConfirmRequest = { message: string; okLabel: string; danger: boolean; resolve: (ok: boolean) => void };

type Feedback = {
  toast: (t: Toast, ms?: number) => void;
  confirm: (message: string, options?: { okLabel?: string; danger?: boolean }) => Promise<boolean>;
};

const FeedbackContext = createContext<Feedback | null>(null);

export function FeedbackProvider({ children }: { children: ReactNode }) {
  const [toast, setToast] = useState<Toast>();
  const [request, setRequest] = useState<ConfirmRequest>();
  const timer = useRef<number>(undefined);

  const showToast = useCallback((t: Toast, ms = 4000) => {
    window.clearTimeout(timer.current);
    setToast(t);
    timer.current = window.setTimeout(() => setToast(undefined), ms);
  }, []);

  const confirm = useCallback(
    (message: string, options?: { okLabel?: string; danger?: boolean }) =>
      new Promise<boolean>((resolve) =>
        setRequest({ message, okLabel: options?.okLabel ?? "OK", danger: options?.danger ?? false, resolve }),
      ),
    [],
  );

  function answer(ok: boolean) {
    request?.resolve(ok);
    setRequest(undefined);
  }

  return (
    <FeedbackContext.Provider value={{ toast: showToast, confirm }}>
      {children}
      {toast && (
        <div className="toast pixel" role="status">
          <span>{toast.text}</span>
          {toast.actionLabel && (
            <button
              className="toast-action"
              onClick={() => {
                toast.onAction?.();
                setToast(undefined);
              }}
            >
              {toast.actionLabel}
            </button>
          )}
        </div>
      )}
      {request && (
        <div className="dialog-backdrop" role="dialog" aria-modal="true">
          <div className="window dialog">
            <p className="dialog-message">{request.message}</p>
            <div className="row dialog-buttons">
              <button onClick={() => answer(false)}>やめる</button>
              <button className={request.danger ? "danger-solid" : "primary"} onClick={() => answer(true)} autoFocus>
                {request.okLabel}
              </button>
            </div>
          </div>
        </div>
      )}
    </FeedbackContext.Provider>
  );
}

export function useFeedback(): Feedback {
  const f = useContext(FeedbackContext);
  if (!f) throw new Error("FeedbackProvider の中で使ってください。");
  return f;
}
