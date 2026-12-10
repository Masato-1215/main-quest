// デプロイの前に、本番の D1 データベースがあるかを確かめ、なければ作る。
// そのうえで、wrangler.jsonc の database_id を本番の ID に書き換える（CI の中だけで。コミットはしない）。
// これで、Cloudflare の画面で手作業をしなくてもデプロイできる。
import { execFileSync } from "node:child_process";
import { readFileSync, writeFileSync } from "node:fs";

const NAME = "main-quest";
const CONFIG = new URL("../app/wrangler.jsonc", import.meta.url);
const PLACEHOLDER = "00000000-0000-0000-0000-000000000000";

function wrangler(...args) {
  return execFileSync("npx", ["wrangler", ...args], {
    cwd: new URL("../app", import.meta.url),
    encoding: "utf8",
    stdio: ["ignore", "pipe", "inherit"],
  });
}

function findId() {
  const list = JSON.parse(wrangler("d1", "list", "--json"));
  return list.find((db) => db.name === NAME)?.uuid;
}

let id = findId();
if (!id) {
  console.log(`D1 データベース ${NAME} がないので作ります。`);
  wrangler("d1", "create", NAME);
  id = findId();
}
if (!id) throw new Error("D1 データベースの ID が取れませんでした。");

const config = readFileSync(CONFIG, "utf8");
writeFileSync(CONFIG, config.replace(PLACEHOLDER, id));
console.log(`D1 データベース ${NAME} を使います。`);
