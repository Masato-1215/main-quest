-- 毎朝の通知（Web Push）。

-- 通知を送るためのサーバーの鍵（VAPID）。最初に必要になったときに1組だけ作る。
-- 秘密鍵はここにだけ置き、ブラウザには公開鍵しか渡さない。
CREATE TABLE push_keys (
  id           INTEGER PRIMARY KEY CHECK (id = 1),
  public_key   TEXT NOT NULL,   -- base64url（65バイトの生の形）
  private_jwk  TEXT NOT NULL,   -- JWK
  created_at   TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
);

-- 通知を受け取る端末。1人が複数の端末を登録できる。
CREATE TABLE push_subscriptions (
  endpoint     TEXT PRIMARY KEY,
  user_id      TEXT NOT NULL REFERENCES users(id),
  p256dh       TEXT NOT NULL,
  auth         TEXT NOT NULL,
  created_at   TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
);
CREATE INDEX push_subscriptions_user ON push_subscriptions(user_id);

-- 毎朝の処理の時刻（利用者の地域で "07:00"）と、最後に走った日。
ALTER TABLE users ADD COLUMN notify_time TEXT NOT NULL DEFAULT '07:00';
ALTER TABLE users ADD COLUMN last_morning TEXT;
