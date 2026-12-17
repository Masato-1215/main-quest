-- 2027-01-01 から本格開始にする（本人の希望）。
-- 2026-12-31 までは試運転：判定しても経験値・能力値・罰クエスト・未達成を残さない（0010 の仕組み）。
-- それまでの記録・経験値・判定の履歴は消す。目標・習慣・作業日・設定は残す。
-- 2027-01-01 以降の行には触れないので、年が明けてから当たっても本番の記録は消えない。

UPDATE users SET start_date = '2027-01-01';

-- 記録（reports は quests を参照しているので先に消す）
DELETE FROM reports WHERE date < '2027-01-01';
DELETE FROM extra_logs WHERE date < '2027-01-01';
-- クエストと、日ごとの判定・経験値・罰の履歴
DELETE FROM quests WHERE date < '2027-01-01';
DELETE FROM quest_days WHERE date < '2027-01-01';

-- 今日のクエストも消えるので、次の定時実行で試運転のクエストを作り直せるようにする
UPDATE users SET last_morning = NULL WHERE last_morning < '2027-01-01';
