-- AI の理解を直す対話。

-- 利用者が直した「AI の理解」。毎朝のクエスト作成に、必ず従う決まりとして渡す。
CREATE TABLE understandings (
  id          INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id     TEXT NOT NULL REFERENCES users(id),
  text        TEXT NOT NULL,
  active      INTEGER NOT NULL DEFAULT 1,   -- 0 なら取り消した（消さずに残す）
  created_at  TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
);
CREATE INDEX understandings_user ON understandings(user_id, active);

-- 対話の記録。AI に直近の流れを渡すのと、画面に出すのに使う。
CREATE TABLE chat_messages (
  id          INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id     TEXT NOT NULL REFERENCES users(id),
  topic       TEXT NOT NULL,                -- 'understanding'（後で初期設定の対話も入る）
  role        TEXT NOT NULL CHECK (role IN ('user', 'assistant')),
  content     TEXT NOT NULL,
  created_at  TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
);
CREATE INDEX chat_messages_user ON chat_messages(user_id, topic, id);
