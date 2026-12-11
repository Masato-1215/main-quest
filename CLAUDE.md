# CLAUDE.md

Main Quest で作業する Claude（メインエージェントと `.claude/agents/` のサブエージェント）向けの決まりごと。人向けの説明は `README.md`、芯の計算の説明は `packages/core/README.md` にある。

## プロジェクト概要

- 現実の自分に「システム」が重なり、今日やることを告げてくる目標達成アプリ（12月版を作成中）。
- 毎朝、AI（Claude API）がその日のクエストを作り、翌朝に達成を判定して経験値・能力値・罰クエストを計算する。習慣・目標・軸（作家・個人開発・本業）の偏りも見せる。
- iPhone のホーム画面に追加して使う PWA。利用者は作者1人（パスワード1つでログイン）。複数ユーザー化・公開は大きな作り直しになる。
- 前の版（キャラクターやボスのある版）はタグ `v1-final` に残っている。

## 技術構成

| 役割 | 使っているもの | 場所 |
|---|---|---|
| 芯の計算 | TypeScript の純粋な関数 + vitest | `packages/core/` |
| サーバー | Cloudflare Workers + Hono（API、ログイン、定時実行） | `app/src/worker/` |
| AI | Claude API（サーバーからだけ呼ぶ。入口は `ai/client.ts` の `callStructured`） | `app/src/worker/ai/` |
| 画面 | React + Vite の PWA（API 呼び出しは `api.ts`、画面は `screens/`） | `app/src/client/` |
| 静的ファイル | アイコン、manifest、Service Worker（`sw.js`） | `app/public/` |
| DB | Cloudflare D1（SQLite）。表の作り方は番号順の SQL | `app/migrations/` |
| 定時実行 | Cron Trigger（15分ごと。毎朝の時刻を過ぎたら判定・クエスト作成・通知） | `app/wrangler.jsonc` |
| 通知 | Web Push（暗号化と署名は WebCrypto で自前） | `app/src/worker/push/` |
| CI / デプロイ | GitHub Actions（PR で `ci.yml`、`main` で `deploy.yml`） | `.github/workflows/` |

npm workspaces のモノレポ。確認コマンドは CI と同じ3つ：

```sh
npm run typecheck
npm test
npm run build
```

手元の DB は `npm run db:migrate:local -w app`（`--local`）。本番 D1 には触れない。

## 規約

- コメント・README・コミットメッセージ・テストの説明（`describe` / `it`）は平易な日本語。コメントは「何のためか」を短く書く。
- コミットメッセージは既存に合わせて「何をしたか：補足」の形。
- テストは vitest。対象ファイルの隣に `*.test.ts`。`app/` のテストは Node 上で動かし、D1・Claude API・Web Push の実物には繋がない。
- 機能を変えたら `README.md` の該当箇所を、`packages/core` の関数を足したら `packages/core/README.md` の表を更新する。
- 作業はブランチで行い、PR → CI → `main` へのマージで本番に出る。

## プロジェクト固有の注意点

- **`packages/core` の方針**：画面（React）・AI（Claude API）・DB（D1）を一切 import しない純粋な関数にする。関数ごとに `*.test.ts` を置く。作者が後で自分で書き直す予定なので読みやすさを優先する。調整する数字は `rules.ts` にまとめる。
- **migration の扱い**：既存の migration は書き換えない。変更は次の番号のファイルを足す（例：`0011_xxx.sql`）。`main` に入ると本番 D1 に自動で当たるので、既存データを壊さない書き方にする（NOT NULL 列の追加には初期値、既存データの移行を考える）。
- **Cron の冪等性**：定時実行は15分ごとに何度も走る。毎朝の判定・クエスト作成・通知は、二度走っても結果が同じになるように書く。
- **日付**：利用者の地域（`TIME_ZONE`）で扱う。`packages/core/src/date.ts` の関数を使い、`new Date()` の地域に頼らない。テストでは「今」に依存させず、日付・時刻・地域を引数で固定する。
- **AI が使えないとき**：APIキーなし・失敗のときは `AiUnavailableError` などで標準のクエストに切り替わる作りを保つ。SDK を直接呼ばず `callStructured`（zod で出力を検証し、`ai_usage` 表に利用量を記録する）を使う。
- **秘密情報の管理**：APIキー・パスワードはコード・ログ・コメント・テストデータに書かない。サーバーでは `Env`（`app/src/worker/env.ts`）経由で受け取る。本番は GitHub Secrets → deploy.yml の `wrangler secret put`、手元は `app/.dev.vars`（git に入らない）。新しい秘密情報が要る場合は `env.ts`・`.dev.vars.example`（値はダミー）・`deploy.yml`・README の Secrets の表を揃えて更新する。Claude API のキーはブラウザ（`client/`）に絶対に出さない。
- **セキュリティ**：ログイン必須の API は認証ミドルウェア（`auth.ts`）を通す。入力は zod などで検証する。SQL は必ず `.bind()` のプレースホルダを使う。
- **運用コスト**：Cloudflare の無料枠（Workers のリクエスト数、D1 の読み書き、Cron）と Claude API の従量課金。AI の呼び出し回数・入力の長さを不必要に増やさない。
- **本番に直接当たる操作はしない**：`wrangler deploy`、`wrangler d1 ... --remote`、`wrangler secret` の変更、`main` への直接 push。本番への反映は deploy.yml だけが行う。`.claude/settings.json` の `permissions.deny` でも拒否している（ただし抜け道のない仕組みではないので、ルールとして守る）。

## 開発パイプライン

`.claude/agents/` の5つの担当に分けて、次の順に進める。各担当は1回の呼び出しで完結し、**途中で利用者に質問できない**。迷ったときは変更を加えずに報告して終えるので、判断が要る点はメインエージェントが利用者に確かめてから次の呼び出しをする。

| 段階 | 担当 | 成果物 | 保存先・受け渡し |
|---|---|---|---|
| 1. 調査（research） | market-researcher | 調査メモ | 全文を返答で返す → メインエージェントが `docs/research/YYYY-MM-DD-テーマ.md` に保存 |
| 2. 要件定義（requirements） | product-planner | 案の評価／要件定義書 | `docs/requirements/YYYY-MM-DD-機能名.md` に本人が保存。案が絞られていなければファイルは作らず評価だけ返す |
| 3. 実装 | implementer | コード変更・README 更新・既存テストの維持 | 作業ブランチ上の変更（コミットは依頼されたときだけ）。報告に「tester への引き継ぎ」を付ける |
| 4. テスト | tester | 新しいテストケース（`*.test.ts`）とテスト結果 | テストは対象ファイルの隣に保存。バグは `it.fails` で残し、報告で B-n として返す |
| 5. レビュー | reviewer | 重大度付きの指摘 | 返答で返す（ファイルは編集しない）。必要ならメインエージェントが PR コメントや `docs/` に転記 |

### 引き継ぎの仕方

- メインエージェントは、次の担当を呼ぶときに**前の段階の成果物のパス**（`docs/research/...`、`docs/requirements/...`）と**前の担当の報告の要点**を依頼文に入れる。サブエージェントは前の会話を見られない。
- 要件定義書の「未決事項」と、product-planner の案の選択は、実装に渡す前にメインエージェントが利用者に確かめて決める。
- 実装 → テスト：implementer の「tester への引き継ぎ」（テストのない関数・分岐、確かめてほしい AC-n）を tester に渡す。
- テストでバグが見つかったら：tester の B-n の報告を implementer に渡して直させる。implementer は直したバグの `it.fails` を `it` に戻す。
- レビューで高・中の指摘が出たら：implementer に直させ、必要に応じて tester と reviewer をもう一度呼ぶ。高・中が0件になってから PR を作る（PR の作成・マージは利用者の指示があるときだけ）。

### 役割の分担（重なりの解消）

- 新しいテストケースを書くのは tester。implementer は既存テストの実行と維持（壊したら直す、仕様変更に合わせて更新する、直したバグの `.fails` を外す）だけを受け持つ。
- プロダクションコードを直すのは implementer だけ。tester と reviewer は報告するだけ。
- 仕様を決めるのは product-planner（最終決定は利用者）。implementer は要件定義書と違う実装をした場合、その点と理由を報告する。
