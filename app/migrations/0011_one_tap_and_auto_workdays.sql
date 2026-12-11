-- ワンタップの完了、クエストに紐づく目標名、作業日の自動化。
-- 既存の行は消さず、列を足すだけ。判定のもとは今までどおり reports の数。

-- クエストに紐づく目標の名前（画面に小さく出す）。罰クエストや古いクエストは NULL のまま
ALTER TABLE quests ADD COLUMN goal_title TEXT;

-- 記録のしかた。'tap' はワンタップの完了（取り消すと消える）、'manual' は数やメモを入れた記録
ALTER TABLE reports ADD COLUMN source TEXT NOT NULL DEFAULT 'manual';

-- 作業する曜日（0 = 日曜 … 6 = 土曜）。この曜日が自動で作業日になる。既定は月〜金（週5回）
ALTER TABLE users ADD COLUMN work_weekdays TEXT NOT NULL DEFAULT '12345';

-- 今までのクエストにも、その月の同じ軸の目標の名前を付けておく
UPDATE quests SET goal_title = (
  SELECT g.title FROM goals g
  WHERE g.user_id = quests.user_id AND g.level = 'monthly' AND g.period = substr(quests.date, 1, 7) AND g.axis = quests.axis
  ORDER BY g.sort_order LIMIT 1
)
WHERE goal_title IS NULL AND kind IN ('goal', 'habit');
