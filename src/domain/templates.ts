// 初期設定で選べる、ルートの下書き。
// だれでも使える一般的な例だけを入れる（特定の人の計画は入れない）。選んだあと自由に書き換えられる。

export type RouteTemplate = {
  key: string;
  label: string;
  route: string;
  ending: string;
  chapter: string;
};

export const ROUTE_TEMPLATES: RouteTemplate[] = [
  {
    key: "writer",
    label: "作家をめざす",
    route: "作家",
    ending: "自分の小説が本になって、書店に並んでいる",
    chapter: "短編を書き上げ、文学賞に1作応募する",
  },
  {
    key: "engineer",
    label: "エンジニアとして成長する",
    route: "エンジニア",
    ending: "自分で設計したサービスが、多くの人に使われている",
    chapter: "アプリを1本作って公開する",
  },
  {
    key: "study",
    label: "資格・勉強",
    route: "資格・勉強",
    ending: "仕事で頼られる専門分野を持っている",
    chapter: "目標の資格に1つ合格する",
  },
  {
    key: "fitness",
    label: "運動・体づくり",
    route: "運動",
    ending: "何歳になっても身軽に動ける体でいる",
    chapter: "5kmを走り切れる体力をつける",
  },
];
