-- 習慣の数字のゴールと、作業日のカレンダー。

-- 数字で測れるゴール。例：ベンチプレス 60 kg（今 40）、読書 24 冊（今 3）。
-- 英語のCEFRのように数字にしにくいものは goal_text だけでよい。
ALTER TABLE habits ADD COLUMN goal_value REAL;
ALTER TABLE habits ADD COLUMN goal_unit TEXT;
ALTER TABLE habits ADD COLUMN current_value REAL;

-- 作業日（夜に目標の作業をする日）。ユーザーがカレンダーで付ける。
-- axis はその日にやる軸。null は予備日。
CREATE TABLE work_days (
  user_id  TEXT NOT NULL REFERENCES users(id),
  date     TEXT NOT NULL,                -- '2026-12-21'（利用者の地域の日付）
  axis     TEXT,
  PRIMARY KEY (user_id, date)
);
