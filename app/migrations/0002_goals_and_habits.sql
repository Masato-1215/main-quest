-- 目標・月の作業回数・習慣の表。

-- 目標。最終ゴール・年・四半期・月を1つの表にまとめ、level で見分ける。
-- 1つにしたのは、「目標の進み具合の画面」で全部を同じ形で並べたいから。
CREATE TABLE goals (
  id          INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id     TEXT NOT NULL REFERENCES users(id),
  level       TEXT NOT NULL CHECK (level IN ('final', 'yearly', 'quarterly', 'monthly')),
  axis        TEXT NOT NULL,             -- 本業・個人開発・作家・英語 など
  period      TEXT NOT NULL,             -- '2036' / '2027' / '2027-Q1' / '2026-12'
  title       TEXT NOT NULL,             -- 目標そのもの
  measure     TEXT,                      -- 達成の基準（最終ゴールにはない）
  status      TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'done')),
  sort_order  INTEGER NOT NULL DEFAULT 0,
  created_at  TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
);
CREATE INDEX goals_user_level_period ON goals(user_id, level, period);

-- 月ごとの、軸別の作業回数の配分（例：2026-12 は作家5・個人開発5・本業2）。
CREATE TABLE monthly_sessions (
  user_id  TEXT NOT NULL REFERENCES users(id),
  month    TEXT NOT NULL,                -- '2026-12'
  axis     TEXT NOT NULL,
  count    INTEGER NOT NULL CHECK (count >= 0),
  PRIMARY KEY (user_id, month, axis)
);

-- 習慣（毎日届く習慣クエストのもと）。数字で測れるゴールは次の PR で登録できるようにする。
CREATE TABLE habits (
  id             INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id        TEXT NOT NULL REFERENCES users(id),
  name           TEXT NOT NULL,          -- 英語・筋トレ・読書 など
  goal_text      TEXT,                   -- 例：「CEFR C1」「ベンチプレス60kg」
  supports_axis  TEXT,                   -- どの目標のための習慣か（英語 → 本業）
  active         INTEGER NOT NULL DEFAULT 1,
  created_at     TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  UNIQUE (user_id, name)
);
