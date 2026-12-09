import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import "@fontsource/dotgothic16/400.css";
import "./index.css";
import App from "./App.tsx";
import { createIndexedDbRepository } from "./storage/indexedDbRepository";
import { startMirror } from "./storage/mirror";
import { RepositoryProvider } from "./storage/RepositoryContext";

// どこに保存するかを決めるのはここだけ。クラウド保存にするときは、この1行を差し替える。
const repo = createIndexedDbRepository();

// ブラウザに「このサイトのデータを勝手に消さないで」と頼む（対応していない環境では何もしない）。
navigator.storage?.persist?.();

async function boot() {
  // 保存の二重化。本体が消えていたら控えから戻してから画面を出す。
  let restored = false;
  try {
    restored = (await startMirror(repo)).restored;
  } catch {
    // 控えの仕組みが動かなくても、アプリは使えるようにする。
  }
  createRoot(document.getElementById("root")!).render(
    <StrictMode>
      <RepositoryProvider repo={repo}>
        <App restored={restored} />
      </RepositoryProvider>
    </StrictMode>,
  );
}

void boot();
