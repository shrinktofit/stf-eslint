# stf-eslint

Shared ESLint flat configs for type-checked source files, package manifests and TypeScript projects.

## Requirements

- ESLint 10
- Node.js `^22.22.2 || >=24.15.0`

## Source rules

- [`@shrinktofit/prefer-source-extensions`](docs/rules/prefer-source-extensions.md) checks relative imports in TypeScript and Vue files when `conventions` is enabled.
- [`@shrinktofit/no-redundant-void-on-handled-promise`](docs/rules/no-redundant-void-on-handled-promise.md)

## JSON presets

Import each preset from its own entry point. Each JSON preset includes JSONC support
and selects its own files. Scope the type-checked presets and parser options to your
source files so ESLint can lint JSON without TypeScript parser services.

```js
import { defineConfig } from 'eslint/config';
import stf from '@shrinktofit/eslint-config';
import packageJson from '@shrinktofit/eslint-config/package-json';
import tsconfig from '@shrinktofit/eslint-config/tsconfig';

export default defineConfig([
  {
    files: ['**/*.{js,mjs,cjs,jsx,ts,mts,cts,tsx}'],
    extends: [stf.configs.recommended, stf.configs.conventions],
    languageOptions: { parserOptions: { projectService: true } },
  },
  packageJson.configs.recommended,
  packageJson.configs.conventions,
  tsconfig.configs.recommended,
]);
```

### `package-json`

Both presets match `**/package.json` and work independently.

- `recommended` orders manifest keys while preserving arrays and conditional export order.
  It prefers implicit root exports when there are no other subpaths and enables
  `@shrinktofit/no-redundant-export-types`. In `exports`,
  `{"types":"./lib/index.d.ts","default":"./lib/index.js"}` can usually become
  `"./lib/index.js"`. The rule also handles `.mjs` and `.cjs` targets, nested
  conditions, subpath patterns and fallback arrays. It preserves explicit declarations
  when a TypeScript source could take precedence and skips fixes that would remove comments.
- `conventions` enables `@shrinktofit/private-package-version` and
  `package-json/valid-description`. A package with `"private": true` must declare
  `"version": "0.0.0"`. A description is optional and must be a nonblank string when present.

To use another private version, add an override after `packageJson.configs.conventions`.

```js
{
  files: ['**/package.json'],
  rules: {
    '@shrinktofit/private-package-version': ['error', { version: '0.1.0' }],
  },
}
```

### `tsconfig`

`recommended` orders top-level and compiler option keys and enables
`@shrinktofit/no-unnecessary-options` for `tsconfig.json`, `tsconfig.*.json`
and `*.tsconfig.json`. A directory name alone no longer selects a file.
To opt in to a local preset directory, extend the file list explicitly.

```js
const configs = tsconfig.configs.recommended.map((entry) => ({
  ...entry,
  files: [...entry.files, 'packages/tsconfigs/!(package).json'],
}));
```

The example keeps package.json under the manifest preset.

The inheritance rule follows TypeScript's `extends` chain and reports options that repeat an
explicitly inherited value. It respects parent precedence, relative paths and
`${configDir}`. A child can still override an option or spell out an implied default.
For example, inheriting `strict: true` allows a child to set `noImplicitAny: true`
unless a parent explicitly set it to the same value.

`eslint --fix` edits only the file being linted and preserves comments. Diagnostics
for inherited files identify the declaring file and location. Run ESLint without
`--cache` after changing a parent config or a package's export targets, since those
changes can affect files whose own contents are unchanged.
