import { useEffect, useState } from "react";
import { api } from "../api";
import { Window } from "../Window";

interface PushSettings {
  notifyTime: string;
  devices: number;
  publicKey: string;
}

function keyBytes(b64url: string): Uint8Array<ArrayBuffer> {
  const s = atob(b64url.replace(/-/g, "+").replace(/_/g, "/") + "===".slice((b64url.length + 3) % 4));
  return Uint8Array.from(s, (c) => c.charCodeAt(0));
}

/**
 * 毎朝の通知の設定。決めた時刻に、前日の判定と今日のクエストが届く。
 * iPhone では、ホーム画面に追加したアプリから開いたときだけ通知を受け取れる（iOS 16.4 以降）。
 */
export function Notify() {
  const [s, setS] = useState<PushSettings | null>(null);
  const [time, setTime] = useState("07:00");
  const [subscribed, setSubscribed] = useState(false);
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState("");
  const supported = "serviceWorker" in navigator && "PushManager" in window && "Notification" in window;

  useEffect(() => {
    api<PushSettings>("/push/settings").then((r) => {
      setS(r);
      setTime(r.notifyTime);
    });
    if (supported) {
      navigator.serviceWorker.ready
        .then((reg) => reg.pushManager.getSubscription())
        .then((sub) => setSubscribed(sub !== null))
        .catch(() => {});
    }
  }, [supported]);

  async function saveTime() {
    setBusy(true);
    try {
      await api("/push/settings", { method: "PUT", body: { notifyTime: time } });
      setNote(`毎朝 ${time} に、前日の判定と今日のクエストを用意します。`);
    } catch {
      setNote("時刻を保存できませんでした。");
    } finally {
      setBusy(false);
    }
  }

  async function enable() {
    if (!s) return;
    setBusy(true);
    setNote("");
    try {
      const permission = await Notification.requestPermission();
      if (permission !== "granted") {
        setNote("通知が許可されませんでした。iPhone の設定 → 通知 から許可できます。");
        return;
      }
      const reg = await navigator.serviceWorker.ready;
      const sub =
        (await reg.pushManager.getSubscription()) ??
        (await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: keyBytes(s.publicKey) }));
      await api("/push/subscribe", { body: sub.toJSON() });
      setSubscribed(true);
      setS({ ...s, devices: s.devices + 1 });
      setNote("この端末で通知を受け取ります。");
    } catch {
      setNote("通知を登録できませんでした。");
    } finally {
      setBusy(false);
    }
  }

  async function disable() {
    setBusy(true);
    try {
      const reg = await navigator.serviceWorker.ready;
      const sub = await reg.pushManager.getSubscription();
      if (sub) {
        await api("/push/subscribe", { method: "DELETE", body: { endpoint: sub.endpoint } });
        await sub.unsubscribe();
      }
      setSubscribed(false);
      setNote("この端末の通知を止めました。");
    } finally {
      setBusy(false);
    }
  }

  async function test() {
    setBusy(true);
    try {
      const r = await api<{ sent: number }>("/push/test", { method: "POST" });
      setNote(r.sent > 0 ? `${r.sent}台に送りました。` : "送れる端末がありません。");
    } finally {
      setBusy(false);
    }
  }

  if (!s) return null;
  return (
    <Window title="毎朝の通知">
      <div className="form">
        <label className="row">
          <span className="muted">時刻</span>
          <input type="time" value={time} onChange={(e) => setTime(e.target.value)} aria-label="毎朝の時刻" />
          <button type="button" onClick={saveTime} disabled={busy || time === ""}>
            保存
          </button>
        </label>
        {!supported ? (
          <p className="system-line muted">
            この画面では通知を受け取れません。iPhone では、Safari の共有ボタンから「ホーム画面に追加」したアプリで開いてください。
          </p>
        ) : subscribed ? (
          <div className="row">
            <button type="button" onClick={test} disabled={busy}>
              試しに送る
            </button>
            <button type="button" className="secondary" onClick={disable} disabled={busy}>
              止める
            </button>
          </div>
        ) : (
          <button type="button" onClick={enable} disabled={busy}>
            この端末で通知を受け取る
          </button>
        )}
      </div>
      <p className="system-line muted">登録した端末：{s.devices}台</p>
      {note && <p className="system-line">{note}</p>}
    </Window>
  );
}
