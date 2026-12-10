-- 利用者とログインの表。
-- 12月版の利用者は1人だが、将来の複数ユーザー化に備えて
-- これから作る表はすべて user_id を持たせる。

CREATE TABLE users (
  id          TEXT PRIMARY KEY,
  time_zone   TEXT NOT NULL DEFAULT 'Asia/Tokyo',
  created_at  TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
);

-- ログイン中の端末。Cookie に入れたランダムな合言葉の「ハッシュ」だけを保存する
-- （DB が漏れても、そのまま Cookie として使えないように）。
CREATE TABLE sessions (
  token_hash  TEXT PRIMARY KEY,
  user_id     TEXT NOT NULL REFERENCES users(id),
  expires_at  TEXT NOT NULL,
  created_at  TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
);
CREATE INDEX sessions_user ON sessions(user_id);

-- パスワードの総当たりを防ぐため、失敗したログインを記録する。
CREATE TABLE login_failures (
  id          INTEGER PRIMARY KEY AUTOINCREMENT,
  failed_at   TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
);
CREATE INDEX login_failures_time ON login_failures(failed_at);
