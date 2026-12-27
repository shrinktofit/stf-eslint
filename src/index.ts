import { defineConfig } from 'eslint/config';
import eslint from '@eslint/js';
import tsEslint from 'typescript-eslint';
import stylistic from '@stylistic/eslint-plugin';
import unicorn from 'eslint-plugin-unicorn';
import multilineContainerMemberNewline from './rules/multiline-container-member-newline.ts';
import noRedundantVoidOnHandledPromise from './rules/no-redundant-void-on-handled-promise.ts';
import preferSourceExtensions from './rules/prefer-source-extensions.ts';

const rules = {
  'prefer-source-extensions': preferSourceExtensions,
  'multiline-container-member-newline': multilineContainerMemberNewline,
  'no-redundant-void-on-handled-promise': noRedundantVoidOnHandledPromise,
};

const plugin: typeof tsEslint.plugin = {
  meta: {
    name: '@shrinktofit/eslint-config',
  },
  ...{ rules },
};

const recommended = defineConfig([
  eslint.configs.recommended,
  tsEslint.configs.recommendedTypeChecked,
  tsEslint.configs.stylisticTypeChecked,
  stylistic.configs.customize({
    indent: 2,
    semi: true,
    commaDangle: 'always-multiline',
    arrowParens: true,
  }),
  {
    rules: {
      '@typescript-eslint/no-unsafe-argument': 'off',
      '@typescript-eslint/no-unsafe-assignment': 'off',
      '@typescript-eslint/no-unsafe-call': 'off',
      '@typescript-eslint/no-unsafe-enum-comparison': 'off',
      '@typescript-eslint/no-unsafe-member-access': 'off',
      '@typescript-eslint/no-unsafe-return': 'off',
      '@typescript-eslint/no-unsafe-unary-minus': 'off',
      'eqeqeq': ['error', 'always'],
      'curly': ['error', 'all'],
      'no-duplicate-imports': 'error',
    },
  },
  {
    plugins: {
      unicorn,
    },
    rules: {
      'unicorn/no-typeof-undefined': 'error',
    },
  },
  {
    plugins: {
      '@stylistic': stylistic,
    },
    rules: {
      '@stylistic/object-curly-newline': [
        'error',
        {
          TSInterfaceBody: 'always',
          TSEnumBody: 'always',
          ObjectPattern: { consistent: true, minProperties: 4 },
          ImportDeclaration: { consistent: true, multiline: true },
          ExportDeclaration: { consistent: true, multiline: true },
          TSTypeLiteral: {
            consistent: true,
            minProperties: 4,
          },
          ObjectExpression: {
            consistent: true,
            minProperties: 4,
          },
        },
      ],
      '@stylistic/brace-style': [
        'error',
        '1tbs',
        {
          allowSingleLine: false,
        },
      ],
      '@stylistic/max-len': [
        'error',
        {
          code: 100,
          tabWidth: 2,
          ignoreUrls: true,
          ignoreRegExpLiterals: true,
          ignoreTemplateLiterals: true,
        },
      ],
      '@stylistic/curly-newline': ['error', { minElements: 1 }],
      '@stylistic/function-call-argument-newline': ['error', 'consistent'],
      '@stylistic/padding-line-between-statements': [
        'error',
        {
          blankLine: 'always',
          prev: '*',
          next: 'function',
        },
        {
          blankLine: 'always',
          prev: 'function',
          next: '*',
        },
      ],
      '@stylistic/indent': [
        'error',
        2,
        {
          SwitchCase: 0,
        },
      ],
    },
  },
  {
    plugins: {
      '@shrinktofit': plugin,
    },
    rules: {
      '@shrinktofit/multiline-container-member-newline': [
        'error',
        {
          ImportDeclaration: true,
          ExportDeclaration: true,
          minItems: 4,
        },
      ],
      '@shrinktofit/no-redundant-void-on-handled-promise': 'error',
      '@typescript-eslint/array-type': [
        'error',
        {
          default: 'array-simple',
        },
      ],
      '@typescript-eslint/consistent-type-imports': [
        'error',
        {
          prefer: 'type-imports',
          fixStyle: 'inline-type-imports',
          disallowTypeAnnotations: false,
        },
      ],
      '@typescript-eslint/no-floating-promises': 'error',
      '@typescript-eslint/no-import-type-side-effects': 'error',
      '@typescript-eslint/no-namespace': [
        'error',
        {
          allowDeclarations: true,
        },
      ],
      '@typescript-eslint/no-unused-vars': [
        'error',
        {
          args: 'all',
          argsIgnorePattern: '^_',
          caughtErrors: 'all',
          caughtErrorsIgnorePattern: '^_',
          destructuredArrayIgnorePattern: '^_',
          varsIgnorePattern: '^_',
          ignoreRestSiblings: true,
        },
      ],
    },
  },
]);

const classMemberOrder = [
  'public-static-field',
  [
    'public-static-accessor',
    'public-static-get',
    'public-static-set',
  ],
  'public-static-method',

  'public-constructor',

  [
    'signature',
    'public-instance-field',
    'public-abstract-field',
  ],
  [
    'public-instance-accessor',
    'public-instance-get',
    'public-instance-set',
    'public-abstract-accessor',
    'public-abstract-get',
    'public-abstract-set',
  ],
  [
    'public-instance-method',
    'public-abstract-method',
  ],

  'protected-static-field',
  [
    'protected-static-accessor',
    'protected-static-get',
    'protected-static-set',
  ],
  'protected-static-method',

  'protected-constructor',

  [
    'protected-instance-field',
    'protected-abstract-field',
  ],
  [
    'protected-instance-accessor',
    'protected-instance-get',
    'protected-instance-set',
    'protected-abstract-accessor',
    'protected-abstract-get',
    'protected-abstract-set',
  ],
  [
    'protected-instance-method',
    'protected-abstract-method',
  ],

  [
    'private-static-field',
    '#private-static-field',
  ],
  [
    'private-static-accessor',
    'private-static-get',
    'private-static-set',
    '#private-static-accessor',
    '#private-static-get',
    '#private-static-set',
  ],
  [
    'private-static-method',
    '#private-static-method',
  ],

  'private-constructor',

  [
    'private-instance-field',
    '#private-instance-field',
  ],
  [
    'private-instance-accessor',
    'private-instance-get',
    'private-instance-set',
    '#private-instance-accessor',
    '#private-instance-get',
    '#private-instance-set',
  ],
  [
    'private-instance-method',
    '#private-instance-method',
  ],

  'static-initialization',
];

const conventions = defineConfig([
  {
    files: ['**/*.{ts,tsx,mts,cts,vue}'],
    plugins: { '@shrinktofit': plugin },
    rules: { '@shrinktofit/prefer-source-extensions': 'error' },
  },
  {
    rules: {
      '@typescript-eslint/explicit-member-accessibility': [
        'error',
        {
          accessibility: 'no-public',
        },
      ],
      '@typescript-eslint/member-ordering': [
        'error',
        {
          default: 'never',
          classes: classMemberOrder,
          classExpressions: classMemberOrder,
        },
      ],
      '@typescript-eslint/naming-convention': [
        'error',
        {
          selector: 'enum',
          format: ['PascalCase'],
        },
        {
          selector: 'enumMember',
          format: ['camelCase'],
        },
        {
          selector: 'memberLike',
          modifiers: ['private'],
          format: ['camelCase'],
          leadingUnderscore: 'require',
        },
      ],
    },
  },
]);

export default {
  meta: plugin.meta,
  rules,
  configs: {
    recommended,
    conventions,
  },
};
