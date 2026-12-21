import { defineConfig } from 'eslint/config';
import jsonc from 'eslint-plugin-jsonc';
import noUnnecessaryOptions from './rules/no-unnecessary-options.js';

export default {
  configs: {
    recommended: defineConfig([
      {
        name: '@shrinktofit/tsconfig/recommended',
        files: [
          '**/tsconfig.json',
          '**/tsconfig.*.json',
          '**/*.tsconfig.json',
          '**/tsconfigs/**/*.json',
        ],
        ignores: ['**/package.json'],
        language: 'jsonc/jsonc',
        plugins: {
          jsonc,
          '@shrinktofit': {
            rules: { 'no-unnecessary-options': noUnnecessaryOptions },
          },
        },
        rules: { '@shrinktofit/no-unnecessary-options': 'error' },
      },
    ]),
  },
};
