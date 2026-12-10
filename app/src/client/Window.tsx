import type { ReactNode } from "react";

/** 青白く光る半透明のウィンドウ。画面の部品はすべてこの中に置く */
export function Window({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="window">
      <header className="window-title">{title}</header>
      <div className="window-body">{children}</div>
    </section>
  );
}
