import { EXP } from "../domain/progress";
import { PixelIcon } from "../ui/PixelIcon";
import { W } from "../ui/words";

// あそびかた：用語の意味と1日の流れを1画面で。説明は1項目1〜2行に抑える。

export function Guide() {
  return (
    <div className="window guide">
      <h3>
        <PixelIcon name="book" color="var(--gold)" /> 1日の流れ
      </h3>
      <ol>
        <li>作業を1回やったら、{W.home}でそのルートの「{W.session}」を押す</li>
        <li>{W.habit}・{W.training}をやったらチェック</li>
        <li>月のはじめに今月の{W.level.quest}を決め、終わったら「{W.clear}」</li>
        <li>月末に「{W.review}」で振り返り、来月の修正を1つだけ決める</li>
      </ol>

      <h3>
        <PixelIcon name="scroll" color="var(--gold)" /> ことば
      </h3>
      <dl>
        <dt>{W.axis}</dt>
        <dd>人生で進む道（例：作家・個人開発・本業）。いくつでも作れる。</dd>
        <dt>{W.session}</dt>
        <dd>
          そのルートの作業を1回やった印。1日1回押せて +{EXP.session} EXP。押したあとの「{W.sessionDone}」をタップすると取り消せる。
        </dd>
        <dt>{W.level.ending}</dt>
        <dd>{W.levelMeaning.ending}（+{EXP.goal.ending} EXP）。</dd>
        <dt>{W.level.chapter}</dt>
        <dd>{W.levelMeaning.chapter}（+{EXP.goal.chapter} EXP）。</dd>
        <dt>{W.level.boss}</dt>
        <dd>
          {W.levelMeaning.boss}（+{EXP.goal.boss} EXP）。HPは、つながる{W.level.quest}の{W.clear}と、その3か月の{W.session}回数（目標回数に対して）で半分ずつ減る。
        </dd>
        <dt>{W.level.quest}</dt>
        <dd>{W.levelMeaning.quest}（+{EXP.goal.quest} EXP）。</dd>
        <dt>{W.clear}・{W.drop}</dt>
        <dd>
          目標の右のボタンで「挑戦中 → {W.clear} → {W.drop}」と切り替わる。押した直後に出る「取り消し」で戻せる。{W.drop}は「やめた」印で、責めるものではない。
        </dd>
        <dt>{W.shadow}</dt>
        <dd>
          何も変えなかった未来（任意）。「{W.shadowQuestion}」を書いておき、地図のいちばん下と月の振り返りでだけ見返す。
        </dd>
        <dt>{W.identity}</dt>
        <dd>「私は〜な人間だ」の1文（任意）。拠点の主人公の近くに出る。</dd>
        <dt>{W.rule}</dt>
        <dd>ルートごとに守る制約を1つ（任意）。例：夜22時以降はやらない。地図のルート名の下に出る。</dd>
        <dt>{W.review}</dt>
        <dd>
          月の振り返り。目標 → やったこと → 現在地 → {W.shadow}と見比べる → 来月の修正1つ、の順に見る。{W.menu}と、月末・月初めの{W.home}から開ける。
        </dd>
        <dt>{W.habit}</dt>
        <dd>毎日チェックする習慣（例：英語30分）。+{EXP.habit} EXP。</dd>
        <dt>{W.training}</dt>
        <dd>
          目標に直接は関係ないけど役に立つこと（読書・筋トレ・アイデア出しなど）。やると{W.stat}が上がる。+{EXP.training} EXP。
        </dd>
        <dt>職業</dt>
        <dd>見た目と称号が変わるだけで、効果は同じ。{W.menu}でいつでも変えられる。</dd>
        <dt>{W.roadmap}</dt>
        <dd>
          上が未来、下が今。{W.level.ending} › {W.level.chapter} › {W.level.boss} › {W.level.quest} の順に細かくなる。
        </dd>
        <dt>ホーム画面に追加</dt>
        <dd>
          iPhone：Safariで開き、共有ボタン（□↑）→「ホーム画面に追加」。Android：Chromeのメニュー（︙）→「ホーム画面に追加」または「アプリをインストール」。アプリのように全画面で開ける。
        </dd>
        <dt>{W.save}</dt>
        <dd>データはこの端末の中に2か所（本体と控え）保存される。機種変更や念のための保存には「書き出す」を使う。</dd>
      </dl>
    </div>
  );
}
