# prefer-source-extensions

Use source extensions in relative imports from TypeScript and Vue files. This rule
is enabled by `stf.configs.conventions`. With TypeScript's
`rewriteRelativeImportExtensions` option, an import of `./model.ts` can become
`./model.js` in the emitted JavaScript.

The rule checks static imports, re-exports, dynamic imports with a literal path,
TypeScript import types, `import = require()` and the first argument of `vi.mock()`.
It skips bare and package-private specifiers and computed paths. Query strings and
fragments do not affect the extension check.

The built-in extensions are `.ts`, `.tsx`, `.mts`, `.cts` and `.json`. Set
`additionalExtensions` to accept resources. Use `allow` for POSIX glob patterns
that match the relative specifier in source code. Scope exceptions to the files
that use them.

```js
{
  files: ['test/**/*.ts'],
  rules: {
    '@shrinktofit/prefer-source-extensions': ['error', {
      additionalExtensions: ['.svg'],
      allow: ['../lib/**/*.js'],
    }],
  },
}
```

This reports `./model.js` and `./model` while allowing `./model.ts`,
`./logo.svg?raw` and `../lib/model.js`. The rule does not guess the source
extension or modify imports.
