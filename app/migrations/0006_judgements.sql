-- 毎朝の判定の結果。1日ぶんの結果を quest_days の行に持たせる。
-- プレイヤーの今の状態（経験値・能力値）は、最後に判定した日の xp_after / stats_after_json。
-- 別の表に「今の状態」を持たないので、判定を2回走らせても同じ結果になり、二重に数えない。
ALTER TABLE quest_days ADD COLUMN judged_at TEXT;          -- 判定した時刻。NULL なら未判定（まだ報告できる）
ALTER TABLE quest_days ADD COLUMN cleared INTEGER;         -- 1：全部達成 / 0：未達成
ALTER TABLE quest_days ADD COLUMN ratio REAL;              -- その日の達成度（0〜1）
ALTER TABLE quest_days ADD COLUMN goal_ratio REAL;         -- 目標クエストだけの達成度。目標クエストがなければ NULL
ALTER TABLE quest_days ADD COLUMN xp_delta INTEGER;        -- 経験値の増減
ALTER TABLE quest_days ADD COLUMN xp_after INTEGER;        -- 判定後の経験値
ALTER TABLE quest_days ADD COLUMN stats_after_json TEXT;   -- 判定後の能力値
ALTER TABLE quest_days ADD COLUMN penalty_next INTEGER;    -- 翌日に積む罰クエストの数
ALTER TABLE quest_days ADD COLUMN result_json TEXT;        -- 細かい内訳（もらった・減った経験値、能力値の伸び、レベル）

CREATE INDEX quest_days_judged ON quest_days(user_id, judged_at, date);
