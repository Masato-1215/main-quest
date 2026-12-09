import { useState } from "react";
import { AXIS_COLORS } from "../domain/axisColors";
import { currentPeriod, monthOf, today } from "../domain/dates";
import { createEntity } from "../domain/entity";
import { sortAxes } from "../domain/sort";
import { ROUTE_TEMPLATES } from "../domain/templates";
import { useCollection, useRepository } from "../storage/RepositoryContext";
import { useFeedback } from "../ui/Feedback";
import { W } from "../ui/words";

// 初期設定でルートを作る欄。テンプレートを選ぶと、ルート名・エンディング・章の例が下書きとして入る。
// 「自分で書く」は空の下書き。エンディングと章は任意で、空なら作らない。

type Draft = { route: string; ending: string; chapter: string };

export function TemplatePicker() {
  const repo = useRepository();
  const { toast } = useFeedback();
  const axes = sortAxes(useCollection("axes"));
  const [selected, setSelected] = useState<string>();
  const [draft, setDraft] = useState<Draft>({ route: "", ending: "", chapter: "" });

  // 章の時期：今年。ただし11・12月に始めるなら来年にする（あとで地図で直せる）。
  const month = monthOf(today());
  const year = Number(currentPeriod("chapter"));
  const chapterYear = Number(month.slice(5)) >= 11 ? year + 1 : year;
  const endingYear = year + 10;

  function choose(key: string) {
    const t = ROUTE_TEMPLATES.find((x) => x.key === key);
    setSelected(key);
    setDraft(t ? { route: t.route, ending: t.ending, chapter: t.chapter } : { route: "", ending: "", chapter: "" });
  }

  async function add() {
    const route = draft.route.trim();
    if (!route) return;
    const axis = createEntity({
      name: route,
      color: AXIS_COLORS[axes.length % AXIS_COLORS.length],
      order: axes.length === 0 ? 0 : axes[axes.length - 1].order + 1,
    });
    const ending = draft.ending.trim()
      ? createEntity({
          axisId: axis.id,
          level: "ending" as const,
          title: draft.ending.trim(),
          period: String(endingYear),
          status: "open" as const,
        })
      : undefined;
    const chapter = draft.chapter.trim()
      ? createEntity({
          axisId: axis.id,
          level: "chapter" as const,
          parentId: ending?.id,
          title: draft.chapter.trim(),
          period: String(chapterYear),
          status: "open" as const,
        })
      : undefined;
    setSelected(undefined);
    await repo.axes.put(axis);
    const goals = [ending, chapter].filter((g) => g !== undefined);
    if (goals.length > 0) await repo.goals.putMany(goals);
    toast({ text: `${W.axis}「${route}」を追加しました` }, 2500);
  }

  const set = (k: keyof Draft) => (e: React.ChangeEvent<HTMLInputElement>) => setDraft({ ...draft, [k]: e.target.value });

  return (
    <div className="template-picker">
      <div className="template-list" role="group" aria-label="テンプレート">
        {ROUTE_TEMPLATES.map((t) => (
          <button key={t.key} className={selected === t.key ? "template on" : "template"} onClick={() => choose(t.key)}>
            {t.label}
          </button>
        ))}
        <button className={selected === "custom" ? "template on" : "template"} onClick={() => choose("custom")}>
          ✎ 自分で書く
        </button>
      </div>
      {selected && (
        <form
          className="panel template-form"
          onSubmit={(e) => {
            e.preventDefault();
            void add();
          }}
        >
          {selected !== "custom" && <p className="hint">例が入っています。自分の言葉に書き換えて使ってください。</p>}
          <label className="profile-field">
            <span className="pixel field-label">{W.axis}の名前</span>
            <input value={draft.route} maxLength={20} onChange={set("route")} placeholder="例：作家・個人開発・本業" />
          </label>
          <label className="profile-field">
            <span className="pixel field-label">
              {W.level.ending}（{endingYear}年ごろ・任意）
            </span>
            <span className="hint">{W.levelMeaning.ending}</span>
            <input value={draft.ending} maxLength={60} onChange={set("ending")} placeholder={W.example.ending} />
          </label>
          <label className="profile-field">
            <span className="pixel field-label">
              {W.level.chapter}（{chapterYear}年・任意）
            </span>
            <span className="hint">{W.levelMeaning.chapter}</span>
            <input value={draft.chapter} maxLength={60} onChange={set("chapter")} placeholder={W.example.chapter} />
          </label>
          <div className="row">
            <button type="submit" className="primary" disabled={!draft.route.trim()}>
              この{W.axis}を追加
            </button>
            <button type="button" onClick={() => setSelected(undefined)}>
              やめる
            </button>
          </div>
          <p className="hint">時期や内容は、あとで地図からいつでも直せます。</p>
        </form>
      )}
    </div>
  );
}
