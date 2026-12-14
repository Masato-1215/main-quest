# Main Quest

現実の自分に「システム」が重なり、今日やることを告げてくる目標達成アプリ（12月版を作成中）。

前の版（キャラクターやボスのある版）は、タグ `v1-final`（コミット `930dbb2`）に残っています。

## 構成

| 役割 | 使っているもの |
|---|---|
| 画面 | React + Vite の PWA（iPhone のホーム画面に追加して使う） |
| サーバー | Cloudflare Workers + Hono |
| DB | Cloudflare D1（SQLite） |
| 定時実行 | Workers の Cron Trigger（15分ごと。毎朝の時刻を過ぎたら、判定・クエスト作成・通知） |
| 通知 | Web Push（暗号化と署名は WebCrypto で自前。鍵は最初の利用時に作って D1 に置く） |
| AI | Claude API（サーバーからだけ呼ぶ）。使うのは月の切り替え（先月の振り返りと今月の目標）だけ |

```
packages/core/   芯の計算（判定・罰クエスト・経験値など）。画面・AI・DB を読み込まない純粋な関数とテスト
app/
  src/worker/    サーバー（API、ログイン、定時実行）
  src/client/    画面（React）
  public/        アイコン、manifest、Service Worker
  migrations/    DB の表の作り方（SQL）。番号の順に当たる
scripts/         デプロイ用の小さなスクリプト
```

## 毎日の使い方

- **クエスト**：毎朝、ルールで届く（AI は使わない）。作業日は今月の目標の軸の作業、毎日は習慣（例：英語を30分やる）、前日が未達成なら罰。色は軸、小さな文字は紐づく今月の目標。
- **完了**：クエストの左の丸をタップすると満額やったことになる。少しだけ・多めにやったときは、右の −／＋ で量を直す。翌朝、この量から自動で判定する。経験値はやった量に比例（最大2倍）し、0 のクエストがある日だけ未達成（罰クエスト）。メモはクエストをタップして残せる（任意）。
- **やったことを記録**：クエスト以外にやったこと（土日に小説を書いた など）は、クエストタブの「やったことを記録」で軸（小説・開発・資格・英語）を押すだけ。時間とメモは任意。今月の進捗の回数に数え、翌朝の判定で経験値も足す（日の達成・罰クエストには関わらない）。作業日でない日でも、予定タブにその日の点が付く。
- **作業日**：予定タブで選んだ曜日（既定は月〜金）から自動で入る。日付ごとの付け外しは任意。予備日は遅れている軸に当てる。
- **目標タブ**：今月の軸ごとの進み具合をバーと％で出す。白い線は今日までに本来できているはずの位置、下の数字は残り日数・あと何回・ペースとの差。習慣は実施率。

## 手元で動かす

```sh
npm install
cp app/.dev.vars.example app/.dev.vars   # 中のパスワードを好きに変える
npm run db:migrate:local -w app          # 手元の DB に表を作る
npm run dev                              # http://localhost:5173
```

テストと型チェック：

```sh
npm test
npm run typecheck
```

## デプロイの準備（最初の1回だけ）

main に入ると GitHub Actions が自動でデプロイします。その前に、GitHub のリポジトリの
**Settings → Secrets and variables → Actions** に次の3つを登録してください。

| 名前 | 中身 | 取り方 |
|---|---|---|
| `CLOUDFLARE_ACCOUNT_ID` | Cloudflare のアカウント ID | Cloudflare のダッシュボードで「Workers & Pages」を開くと右側に出る |
| `CLOUDFLARE_API_TOKEN` | デプロイ用の API トークン | My Profile → API Tokens → Create Token →「Edit Cloudflare Workers」テンプレートを選び、権限に「D1: Edit」を足して作る |
| `APP_PASSWORD` | アプリにログインするパスワード | 自分で決める（長めのものを） |
| `ANTHROPIC_API_KEY` | Claude API のキー | Claude Console でクレジットを買い、API Keys で作る。なくても動くが、AI の代わりに標準のクエストが出る |

D1 のデータベースは、初回のデプロイで自動的に作られます。
デプロイが終わると `https://main-quest.<あなたのサブドメイン>.workers.dev` で開けます。
