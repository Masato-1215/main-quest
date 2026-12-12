-- クエスト以外にやったことの記録（土日に小説を書いた、クエスト以外の勉強をした など）。
-- 1日・1軸に1件。今月の進捗の回数に数え、翌朝の判定で経験値を足す（達成・罰には関わらない）。
CREATE TABLE extra_logs (
  id          INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id     TEXT NOT NULL REFERENCES users(id),
  date        TEXT NOT NULL,                -- やった日（利用者の地域の日付）
  axis        TEXT NOT NULL,                -- 作家・個人開発・本業・英語
  minutes     REAL,                         -- かけた時間（任意）
  memo        TEXT,                         -- メモ（任意）
  created_at  TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  UNIQUE (user_id, date, axis)
);
CREATE INDEX extra_logs_user_date ON extra_logs(user_id, date);
