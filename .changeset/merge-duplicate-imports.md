---
"@shrinktofit/eslint-config": patch
---

The recommended config now enables `@typescript-eslint/consistent-type-imports`
and `@typescript-eslint/no-import-type-side-effects`. Running `eslint --fix`
adds inline `type` modifiers to mixed imports and uses `import type` for
type-only declarations. Replace `import()` type annotations with type imports.

`no-duplicate-imports` reports duplicate imports from the same module. Merge
those declarations manually.
