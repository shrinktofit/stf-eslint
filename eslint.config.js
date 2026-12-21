// @ts-check

import { defineConfig, globalIgnores } from 'eslint/config';
import stf from './lib/index.js';
import packageJson from './lib/package-json.js';
import tsconfig from './lib/tsconfig.js';

export default defineConfig([
  globalIgnores([
    'lib',
    'node_modules',
    'packages/**/lib',
  ]),
  {
    files: ['**/*.{js,mjs,cjs,jsx,ts,mts,cts,tsx}'],
    languageOptions: {
      parserOptions: {
        tsconfigRootDir: import.meta.dirname,
        projectService: {
          allowDefaultProject: [
            'eslint.config.js',
            'tests/*.test.js',
          ],
        },
      },
    },
    extends: [
      stf.configs.recommended,
      stf.configs.conventions,
    ],
  },
  packageJson.configs.recommended,
  packageJson.configs.conventions,
  tsconfig.configs.recommended,
]);
