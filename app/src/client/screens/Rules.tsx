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
          <li>やったことを「報告」に話すか書く。AIが数とメモに分け、確認してから記録する。</li>
          <li>報告の締め切りは翌朝の判定。それまでは昨日の分も報告できる。</li>
        </ol>
      </Window>
      <Window title="クエストの種類">
        <dl className="rules">
          <dt>目標</dt>
          <dd>作業日だけに出る。その日の軸（作家・個人開発・本業）の作業。経験値 {RULES.questXp.goal}。</dd>
          <dt>習慣</dt>
          <dd>毎日出る。登録した習慣ごとに1つ。経験値 {RULES.questXp.habit}。忍耐力が必ず伸びる。</dd>
          <dt>罰</dt>
          <dd>前日が未達成のときに出る。経験値 {RULES.questXp.penalty}。</dd>
        </dl>
        <p className="system-line muted">クエストをタップすると、どの目標のためのクエストかが出る。</p>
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
          <li>作業日は、今月の作業回数（例：作家8・個人開発8・本業4）に合わせて、軸が自動で割り振られる。</li>
          <li>月が変わった朝に、AIが一人で今月の目標を決めて告げる。先月の振り返り（どの軸が進んだか、ずれた理由）もまとめる。</li>
          <li>取り返せなかった分は、翌月に持ち越さない。</li>
          <li>月の目標を自分で取り込んでいれば、そちらを使う。</li>
        </ul>
      </Window>
      <Window title="AI">
        <ul className="rules">
          <li>クエスト作り・対話・月の目標は Sonnet、報告の読み取りは Haiku が担当する。</li>
          <li>AIの理解がずれていたら、クエスト画面の「クエストが目標とずれている」から直せる。直した内容は翌朝から使われる。</li>
          <li>月のAI費用が450円を超えたら対話を止め、500円で全部のAIを止める（決まった形のクエストに切り替わる）。費用は設定の一番下の「AIの利用状況」で見られる。</li>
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
