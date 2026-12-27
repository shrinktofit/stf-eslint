# @shrinktofit/eslint-config

## 0.0.22

### Patch Changes

- df6a868: Enable `@shrinktofit/prefer-source-extensions` in source conventions with configurable
  resource extensions and exceptions for compiled imports. The package manifest recommended
  preset orders keys and prefers implicit root exports. The tsconfig recommended preset
  orders keys and matches only standard tsconfig filenames. Projects using other preset
  names can add their own file patterns. Private package versions still default to `0.0.0`.

## 0.0.21

### Patch Changes

- 997260f: Allow `typeof import('module')` and `import('module').Type` in type annotations in the recommended preset. Type-only imports still require the `type` modifier.

## 0.0.20

### Patch Changes

- 75c90a4: This release requires Node.js `^22.22.2 || >=24.15.0` for `eslint-plugin-package-json`.

  Add opt-in `/package-json` and `/tsconfig` presets. Their recommended rules
  check redundant type targets in package exports and repeated inherited
  TypeScript options. The package manifest conventions preset checks private
  package versions and validates descriptions when present.

- fc5ce51: The recommended config now enables `@typescript-eslint/consistent-type-imports`
  and `@typescript-eslint/no-import-type-side-effects`. Running `eslint --fix`
  adds inline `type` modifiers to mixed imports and uses `import type` for
  type-only declarations. Replace `import()` type annotations with type imports.

  `no-duplicate-imports` reports duplicate imports from the same module. Merge
  those declarations manually.

## 0.0.19

### Patch Changes

- 19f2b5a: Set curly-newline to minElements: 1 so empty code blocks stay on one line while
  blocks with statements or class members require line breaks.

## 0.0.18

### Patch Changes

- eed14a7: Require complete brace line breaks for multiline named imports and exports while preserving inline lists.

## 0.0.17

### Patch Changes

- e8ff560: Require multiline arrays and objects only at four or more members, while preserving
  inline or multiline layouts below that threshold. Keep multiline member separation
  and named import/export checks.

## 0.0.16

### Patch Changes

- 45d90ca: Check multiline named imports and exports with per-node options enabled in the recommended config.

## 0.0.15

### Patch Changes

- 36ee54f: Require one member per line in multiline objects, arrays and TypeScript containers, and enforce a 100-character line limit with URL, regular expression and template literal exceptions.

## 0.0.14

### Patch Changes

- 9e26ef5: Require multiline enum and interface declarations. Apply the object-literal newline policy to type literals, and explicitly keep destructuring and named imports/exports consistent.

## 0.0.13

### Patch Changes

- d6d0219: Require braces around control-flow bodies and multiline blocks with same-line opening braces, including empty and comment-only blocks.

  Require blank lines before and after function declarations.

  Require multiline array and object literals with three or more items, and consistent line breaks within literals.

## 0.0.12

### Patch Changes

- 708c7dc: Require ESLint 10 and document the Node.js runtime range already required by the bundled ESLint 10 toolchain.

## 0.0.11

### Patch Changes

- 797e801: Add a type-aware rule that removes redundant `void` operators from standalone Promise chains with explicit rejection handlers, supports opt-in structural Thenable checking through `checkThenables`, and enables native Promise checking in the recommended type-aware config.

  Align the existing custom TypeScript rule options with the scope used by the upstream type-aware configs. The options now apply wherever consumers provide TypeScript parser services, including typed JavaScript and Vue SFC script blocks. Consumers may therefore see changed diagnostics outside physical TypeScript files for array style, declared namespaces, and intentionally ignored variables whose names begin with `_`.

## 0.0.10

### Patch Changes

- 934401c: Configure `@typescript-eslint/array-type` to use the `array-simple` style in the recommended config.
