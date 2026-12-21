import { createRequire } from 'node:module';
import type { ESLint } from 'eslint';
import { defineConfig } from 'eslint/config';
import jsonc from 'eslint-plugin-jsonc';
import noRedundantExportTypes from './rules/no-redundant-export-types.js';
import privatePackageVersion from './rules/private-package-version.js';

// The Node 20 compatible plugin bundles JSON AST declarations incompatible with ESLint 10.
const packageJson: ESLint.Plugin = createRequire(import.meta.url)('eslint-plugin-package-json')
  .default;

const manifest = {
  files: ['**/package.json'],
  language: 'jsonc/jsonc',
  plugins: {
    jsonc,
    '@shrinktofit': {
      rules: {
        'no-redundant-export-types': noRedundantExportTypes,
        'private-package-version': privatePackageVersion,
      },
    },
  },
};

export default {
  configs: {
    recommended: defineConfig([
      {
        ...manifest,
        name: '@shrinktofit/package-json/recommended',
        rules: { '@shrinktofit/no-redundant-export-types': 'error' },
      },
    ]),
    conventions: defineConfig([
      {
        ...manifest,
        name: '@shrinktofit/package-json/conventions',
        plugins: { ...manifest.plugins, 'package-json': packageJson },
        rules: {
          '@shrinktofit/private-package-version': 'error',
          'package-json/valid-description': 'error',
        },
      },
    ]),
  },
};
