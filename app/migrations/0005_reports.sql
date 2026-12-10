-- クエストの報告。1つのクエストに何回でも報告でき、できた数は足し合わせる（途中までの報告もできる）。
CREATE TABLE reports (
  id          INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id     TEXT NOT NULL REFERENCES users(id),
  quest_id    INTEGER NOT NULL REFERENCES quests(id),
  date        TEXT NOT NULL,             -- クエストの日付
  actual      REAL NOT NULL CHECK (actual >= 0),
  memo        TEXT,
  raw_text    TEXT,                      -- 話した・書いた報告の元の文
  created_at  TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
);
CREATE INDEX reports_user_date ON reports(user_id, date);
CREATE INDEX reports_quest ON reports(quest_id);
