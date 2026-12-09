# React + TypeScript + Vite

This template provides a minimal setup to get React working in Vite with HMR and some Oxlint rules.

Currently, two official plugins are available:

- [@vitejs/plugin-react](https://github.com/vitejs/vite-plugin-react/blob/main/packages/plugin-react) uses [Oxc](https://oxc.rs)
- [@vitejs/plugin-react-swc](https://github.com/vitejs/vite-plugin-react/blob/main/packages/plugin-react-swc) uses [SWC](https://swc.rs/)

## React Compiler

The React Compiler is not enabled on this template because of its impact on dev & build performances. To add it, see [this documentation](https://react.dev/learn/react-compiler/installation).

## Expanding the Oxlint configuration

If you are developing a production application, we recommend enabling type-aware lint rules by installing `tsrs` and editing `.oxlintrc.json`:

```json
{
  "$schema": "./node_modules/oxlint/configuration_schema.json",
  "plugins": ["react", "typescript", "oxc"],
  "options": {
    "typeAware": true
  },
  "rules": {
    "react/rules-of-hooks": "error",
    "react/only-export-components": ["warn", { "allowConstantExport": true }]
  }
}
```

See the [Oxlint rules documentation](https://oxc.rs/docs/guide/usage/linter/rules) for the full list of rules and categories.

## 取り込める JSON

### ロードマップ

```json
{
  "final_goals": [{ "axis": "作家", "year": 2036, "goal": "..." }],
  "yearly": [{ "axis": "作家", "year": 2027, "milestone": "...", "measure": "..." }],
  "quarterly": [{ "axis": "作家", "quarter": "2027-Q1", "goal": "...", "done_when": "..." }]
}
```

取り込むとロードマップ全体が置き換わる。

### 月の目標

```json
{
  "month": "2027-01",
  "sessions": [{ "axis": "作家", "count": 8 }],
  "goals": [{ "axis": "作家", "goal": "...", "done_when": "..." }]
}
```

同じ月を取り込み直すと、その月の回数と目標が置き換わる（作業記録は消えない）。
月の目標は、同じ軸の「その月が属する四半期」の目標に自動でつながる。

- `axis` は軸の名前。同じ名前の軸がなければ新しく作る。
- AI の返答をそのまま貼っても、` ```json ` の囲みや前後の文章は無視して読む。
