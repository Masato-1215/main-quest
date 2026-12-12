import { RULES, STAT_KEYS, STATS, xpForLevel } from "@main-quest/core";
import { Window } from "../Window";

/**
 * 説明とルールのページ。数字は core の RULES から読むので、ルールを変えればここも変わる。
 */
export function Rules({ onClose }: { onClose: () => void }) {
  const penaltyCap = Number.isFinite(RULES.maxPenaltyQuests) ? `${RULES.maxPenaltyQuests}つまで` : "上限なし";
  return (
    <>
      <button type="button" className="secondary wide" onClick={onClose}>
        設定に戻る
      </button>
      <Window title="SYSTEM RULES">
        <p className="system-line">
          このシステムは、あなたの長期目標から逆算して、毎日のクエストを告げる。クエストは断れない。
        </p>
      </Window>
      <Window title="1日の流れ">
        <ol className="rules">
          <li>毎朝、決めた時刻に前日を判定し、今日のクエストを告げる（設定の「毎朝の通知」で時刻を変えられる）。</li>
          <li>終えたクエストは、左の丸をタップして完了にする。途中までの数やメモは、クエストをタップして残せる（任意）。</li>
          <li>翌朝、完了の記録から自動で判定する。それまでは昨日の分も記録できる。</li>
          <li>
            クエスト以外にやったことは「やったことを記録」で軸を押す。今月の回数に数え、経験値も入る（作業 {RULES.extraXp.work}・英語{" "}
            {RULES.extraXp.habit}）。日の達成・罰には関わらない。
          </li>
        </ol>
      </Window>
      <Window title="クエストの種類">
        <dl className="rules">
          <dt>目標</dt>
          <dd>作業日だけに出る。その日の軸（作家・個人開発・本業）の作業を {RULES.goalMinutes} 分。経験値 {RULES.questXp.goal}。</dd>
          <dt>習慣</dt>
          <dd>毎日出る。登録した習慣どおり（例：英語を30分やる）。経験値 {RULES.questXp.habit}。忍耐力が必ず伸びる。</dd>
          <dt>罰</dt>
          <dd>前日が未達成のときに出る。経験値 {RULES.questXp.penalty}。</dd>
        </dl>
        <p className="system-line muted">色は軸、小さな文字は紐づく今月の目標。</p>
      </Window>
      <Window title="判定とペナルティ">
        <ul className="rules">
          <li>クエストごとの達成度 ＝ できた数 ÷ 目標の数（多くできても 100%）。</li>
          <li>経験値は、達成度の分だけもらえる（半分なら半分）。</li>
          <li>全部のクエストが 100% ならその日は達成。1つでも欠けたら未達成。</li>
          <li>
            未達成の日は、経験値が最大 {RULES.failPenaltyXp} 減る（その日の達成度が高いほど軽い）。経験値が減れば、レベルも下がる。
          </li>
          <li>未達成の翌日は、罰クエストが1つ増える。続けば雪だるま式に重なる（{penaltyCap}）。達成すれば 0 に戻る。</li>
          <li>月が変わったら、罰クエストは 0 に戻る。</li>
        </ul>
      </Window>
      <Window title="レベル">
        <p className="system-line">レベル n から n+1 に上がるには、経験値が {RULES.levelStep} × n 必要。</p>
        <ul className="rules">
          {[2, 3, 5, 10, 20].map((lv) => (
            <li key={lv}>
              レベル {lv}：経験値 {xpForLevel(lv)}
            </li>
          ))}
        </ul>
        <p className="system-line muted">
          現実の節目（資格の合格、作品の完成など）には、大きな節目で {RULES.milestoneXp.major}、小さな節目で{" "}
          {RULES.milestoneXp.minor} の経験値を予定している。
        </p>
      </Window>
      <Window title="能力値">
        <p className="system-line">クエストでもらった経験値が、そのクエストが伸ばす能力値に分けて入る。能力値は下がらない。</p>
        <dl className="rules">
          {STAT_KEYS.map((k) => (
            <div key={k}>
              <dt>{STATS[k]}</dt>
              <dd>{STAT_NOTE[k]}</dd>
            </div>
          ))}
        </dl>
      </Window>
      <Window title="月の切り替え">
        <ul className="rules">
          <li>作業日は、予定タブで選んだ曜日（既定は月〜金）から自動で入り、今月の作業回数（例：作家8・個人開発8・本業4）に合わせて軸が割り振られる。予備日は遅れている軸に当てる。</li>
          <li>月が変わった朝に、AIが一人で今月の目標を決めて告げる。先月の振り返り（どの軸が進んだか、ずれた理由）もまとめる。</li>
          <li>取り返せなかった分は、翌月に持ち越さない。</li>
          <li>月の目標を自分で取り込んでいれば、そちらを使う。</li>
        </ul>
      </Window>
      <Window title="AI">
        <ul className="rules">
          <li>AIが使われるのは、月の切り替え（先月の振り返りと今月の目標）だけ。毎日のクエストはルールで作る。</li>
          <li>月のAI費用が500円に達したらAIを止める（今月の目標は四半期の目標から作る）。費用は設定の一番下の「AIの利用状況」で見られる。</li>
        </ul>
      </Window>
    </>
  );
}

const STAT_NOTE: Record<(typeof STAT_KEYS)[number], string> = {
  creativity: "開発・執筆など、ないものを作って形にする",
  intellect: "資格の勉強、読書、語学などの学び",
  vitality: "筋トレなど体を鍛える",
  endurance: "習慣クエストを毎日こなす",
  charm: "人と関わる・伝える・発信する",
};
