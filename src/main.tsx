import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import "@fontsource/dotgothic16/400.css";
import "./index.css";
import App from "./App.tsx";
import { createIndexedDbRepository } from "./storage/indexedDbRepository";
import { RepositoryProvider } from "./storage/RepositoryContext";

// どこに保存するかを決めるのはここだけ。クラウド保存にするときは、この1行を差し替える。
const repo = createIndexedDbRepository();

// ブラウザに「このサイトのデータを勝手に消さないで」と頼む（対応していない環境では何もしない）。
navigator.storage?.persist?.();

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <RepositoryProvider repo={repo}>
      <App />
    </RepositoryProvider>
  </StrictMode>,
);
