---
"@shrinktofit/eslint-config": patch
---

The recommended config now reports duplicate imports with `no-duplicate-imports`.
Merge those imports manually. When every imported name has an inline `type`
modifier, `@typescript-eslint/no-import-type-side-effects` can move `type` to the
declaration with `eslint --fix`.
