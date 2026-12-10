-- 月の切り替え。月が変わった朝に、AI が今月の目標を決め、先月を振り返る。
-- 1か月に1行。先に行を入れてから AI を呼ぶので、同じ月に2回作られない。
CREATE TABLE month_plans (
  user_id      TEXT NOT NULL REFERENCES users(id),
  month        TEXT NOT NULL,            -- 今月 '2027-01'
  status       TEXT NOT NULL,            -- 'pending'（作っている途中）/ 'done' / 'skipped'（材料がない）
  source       TEXT,                     -- 'ai' / 'fallback' / 'imported'（月の目標を自分で取り込んでいた）
  message      TEXT,                     -- 月初に告げる一言
  review_json  TEXT,                     -- 先月の振り返り（数字と AI の文章）。先月の記録がなければ NULL
  created_at   TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  PRIMARY KEY (user_id, month)
);
