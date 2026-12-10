-- 試運転の日。本格開始の日（users.start_date）より前の日は、判定しても
-- 経験値・能力値・罰クエスト・軸の進み具合に何も残さない（quest_days.trial = 1）。
ALTER TABLE users ADD COLUMN start_date TEXT;
ALTER TABLE quest_days ADD COLUMN trial INTEGER NOT NULL DEFAULT 0;

-- 2026-12-10 は動作確認の日だったため、本格開始は 2026-12-11 の朝から（本人の希望）
UPDATE users SET start_date = '2026-12-11' WHERE start_date IS NULL;
