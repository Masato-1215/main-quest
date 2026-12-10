/** Worker が受け取る設定と、つながっているもの（DB など） */
export interface Env {
  DB: D1Database;
  ASSETS: Fetcher;
  /** ログイン用のパスワード。GitHub の Secrets から、デプロイ時に設定される */
  APP_PASSWORD: string;
  /** Claude API のキー。GitHub の Secrets から、デプロイ時に設定される。ブラウザには出さない */
  ANTHROPIC_API_KEY?: string;
  /** 12月版の唯一の利用者の ID */
  OWNER_USER_ID: string;
  /** 利用者の地域（日付の切り替わりに使う） */
  TIME_ZONE: string;
  /** このアプリの URL。通知の送り主として、通知のサーバーに伝える（VAPID の sub） */
  APP_ORIGIN: string;
}

/** ログインが確認できたあと、各処理で使える値 */
export interface Variables {
  userId: string;
}

export type AppBindings = { Bindings: Env; Variables: Variables };
