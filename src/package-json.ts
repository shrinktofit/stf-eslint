import { defineConfig } from 'eslint/config';
import jsonc from 'eslint-plugin-jsonc';
import packageJson from 'eslint-plugin-package-json';
import noRedundantExportTypes from './rules/no-redundant-export-types.ts';
import privatePackageVersion from './rules/private-package-version.ts';

const manifest = {
  files: ['**/package.json'],
  language: 'jsonc/jsonc',
  plugins: {
    jsonc,
    'package-json': packageJson,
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
        rules: {
          '@shrinktofit/no-redundant-export-types': 'error',
          'package-json/exports-subpaths-style': ['error', { prefer: 'implicit' }],
          // Order keys only. The order of inclusion and exclusion patterns in files matters.
          'jsonc/sort-keys': [
            'error',
            {
              pathPattern: '^$',
              order: [
                'name',
                'displayName',
                'type',
                'version',
                'private',
                'packageManager',
                'description',
                'author',
                'contributors',
                'license',
                'funding',
                'homepage',
                'repository',
                'bugs',
                'keywords',
                'sideEffects',
                'imports',
                'exports',
                'main',
                'module',
                'types',
                'typesVersions',
                'bin',
                'files',
                'engines',
                'scripts',
                'peerDependencies',
                'peerDependenciesMeta',
                'dependencies',
                'optionalDependencies',
                'devDependencies',
                'pnpm',
                'overrides',
                'lint-staged',
              ],
            },
          ],
        },
      },
    ]),
    conventions: defineConfig([
      {
        ...manifest,
        name: '@shrinktofit/package-json/conventions',
        rules: {
          '@shrinktofit/private-package-version': 'error',
          'package-json/valid-description': 'error',
        },
      },
    ]),
  },
};
