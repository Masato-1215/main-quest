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
| AI | Claude API（サーバーからだけ呼ぶ） |

```
packages/core/   芯の計算（判定・罰クエスト・経験値など）。画面・AI・DB を読み込まない純粋な関数とテスト
app/
  src/worker/    サーバー（API、ログイン、定時実行）
  src/client/    画面（React）
  public/        アイコン、manifest、Service Worker
  migrations/    DB の表の作り方（SQL）。番号の順に当たる
scripts/         デプロイ用の小さなスクリプト
```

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
