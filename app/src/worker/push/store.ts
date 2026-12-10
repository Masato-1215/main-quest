/** 通知の鍵と、端末の登録の読み書き */
import { generateVapidKeys, sendPush, type PushSubscription, type VapidKeys } from "./webpush";

/** サーバーの鍵。なければ作る（同時に2回作られても、先に入った1組だけが使われる） */
export async function vapidKeys(db: D1Database): Promise<VapidKeys> {
  const read = () =>
    db.prepare("SELECT public_key, private_jwk FROM push_keys WHERE id = 1").first<{ public_key: string; private_jwk: string }>();
  let row = await read();
  if (!row) {
    const keys = await generateVapidKeys();
    await db
      .prepare("INSERT INTO push_keys (id, public_key, private_jwk) VALUES (1, ?, ?) ON CONFLICT(id) DO NOTHING")
      .bind(keys.publicKey, JSON.stringify(keys.privateJwk))
      .run();
    row = await read();
  }
  return { publicKey: row!.public_key, privateJwk: JSON.parse(row!.private_jwk) as JsonWebKey };
}

/** その人の全部の端末に通知を送る。もう使えない登録は消す。届いた数を返す */
export async function notifyUser(
  db: D1Database,
  userId: string,
  payload: { title: string; body: string; url?: string },
  subject: string,
): Promise<number> {
  const { results } = await db
    .prepare("SELECT endpoint, p256dh, auth FROM push_subscriptions WHERE user_id = ?")
    .bind(userId)
    .all<PushSubscription>();
  if (results.length === 0) return 0;
  const keys = await vapidKeys(db);
  let sent = 0;
  for (const sub of results) {
    try {
      const r = await sendPush({ subscription: sub, payload, keys, subject });
      if (r.ok) sent++;
      else if (r.gone) await db.prepare("DELETE FROM push_subscriptions WHERE endpoint = ?").bind(sub.endpoint).run();
      else console.error("push failed:", r.status);
    } catch (err) {
      console.error("push error:", err);
    }
  }
  return sent;
}
