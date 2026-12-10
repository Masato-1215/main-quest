-- 今日のクエストと、AI の利用量の記録。

-- 1日分のクエストのまとまり。その日の作業の軸、罰クエストの数、システムの一言を持つ。
CREATE TABLE quest_days (
  user_id        TEXT NOT NULL REFERENCES users(id),
  date           TEXT NOT NULL,          -- '2026-12-21'
  work_axis      TEXT,                   -- 作業日ならその軸、予備日は '予備'、作業日でなければ NULL
  penalty_count  INTEGER NOT NULL DEFAULT 0,
  message        TEXT NOT NULL,          -- システムの一言（機械的な口調）
  source         TEXT NOT NULL,          -- 'ai' / 'fallback'
  created_at     TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  PRIMARY KEY (user_id, date)
);

-- クエスト1つずつ。
CREATE TABLE quests (
  id          INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id     TEXT NOT NULL REFERENCES users(id),
  date        TEXT NOT NULL,
  kind        TEXT NOT NULL CHECK (kind IN ('goal', 'habit', 'penalty')),
  axis        TEXT NOT NULL,
  title       TEXT NOT NULL,
  target      REAL NOT NULL CHECK (target > 0),
  unit        TEXT NOT NULL,
  reason      TEXT NOT NULL,             -- なぜこのクエストか（ふだんは隠し、タップで見せる）
  stats_json  TEXT NOT NULL,             -- 伸ばす能力値（["creativity"] など）
  sort_order  INTEGER NOT NULL DEFAULT 0
);
CREATE INDEX quests_user_date ON quests(user_id, date);

-- AI を呼ぶたびの利用量。月の推定費用を出すのに使う。
CREATE TABLE ai_usage (
  id                  INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id             TEXT NOT NULL REFERENCES users(id),
  month               TEXT NOT NULL,     -- 利用者の地域での月 '2026-12'
  purpose             TEXT NOT NULL,     -- 'quest' / 'extract' など
  model               TEXT NOT NULL,
  input_tokens        INTEGER NOT NULL,
  output_tokens       INTEGER NOT NULL,
  cache_read_tokens   INTEGER NOT NULL DEFAULT 0,
  cache_write_tokens  INTEGER NOT NULL DEFAULT 0,
  cost_usd            REAL NOT NULL,
  created_at          TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
);
CREATE INDEX ai_usage_user_month ON ai_usage(user_id, month);
