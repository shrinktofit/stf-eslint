import assert from 'node:assert/strict';
import { mkdir, mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { test } from 'node:test';
import { ESLint } from 'eslint';
import ts from 'typescript';
import tsconfig from '@shrinktofit/eslint-config/tsconfig';

async function project(t, files) {
  const cwd = await mkdtemp(join(tmpdir(), 'stf-tsconfig-'));
  t.after(async () => {
    assert.equal(dirname(cwd), tmpdir());
    await rm(cwd, { recursive: true, force: true });
  });

  async function write(file, config) {
    const filename = join(cwd, file);
    await mkdir(dirname(filename), { recursive: true });
    await writeFile(filename, JSON.stringify(config));
  }

  for (const [file, config] of Object.entries(files)) {
    await write(file, config);
  }
  const options = {
    cwd,
    overrideConfigFile: true,
    overrideConfig: [
      ...tsconfig.configs.recommended,
      { rules: { 'jsonc/sort-keys': 'off' } },
    ],
  };
  const checker = new ESLint(options);
  const fixer = new ESLint({ ...options, fix: true });

  async function lint(config, { filePath = 'tsconfig.json', fix = false } = {}) {
    const text = typeof config === 'string' ? config : JSON.stringify(config);
    const [result] = await (fix ? fixer : checker).lintText(text, { filePath });
    assert.equal(result.fatalErrorCount, 0, JSON.stringify(result.messages));
    for (const message of result.messages) {
      assert.equal(message.ruleId, '@shrinktofit/no-unnecessary-options');
    }
    return result;
  }

  return { write, lint };
}

void test('tsconfig checks explicit values from the winning parent', async (t) => {
  /// @case
  /// Parents disagree, the child overrides one flag, and strict implies another option.
  /// @expect
  /// Only the explicit repeated value is reported and removed in every supported file layout.
  const { lint } = await project(t, {
    'first.json': { compilerOptions: { noEmit: true, strict: true } },
    'last.json': { compilerOptions: { noEmit: false, target: 'ESNext' } },
  });
  const input = {
    extends: ['./first.json', './last.json'],
    compilerOptions: { noEmit: true, noImplicitAny: true, target: 'esnext' },
  };
  for (const filePath of [
    'tsconfig.json',
    'tsconfig.build.json',
    'app.tsconfig.json',
  ]) {
    const result = await lint(input, { filePath });
    assert.equal(result.messages.length, 1);
    assert.match(result.messages[0].message, /compilerOptions.target.*last\.json/);
    const fixed = await lint(input, { filePath, fix: true });
    assert.deepEqual(fixed.messages, []);
    assert.deepEqual(JSON.parse(fixed.output).compilerOptions, {
      noEmit: true,
      noImplicitAny: true,
    });
  }
});

void test('tsconfig compares paths in the effective project directory', async (t) => {
  /// @case
  /// A parent lives in a subdirectory, uses a configDir template and defines a path alias.
  /// @expect
  /// Relative paths keep their declaring directory. A child baseUrl applies to both mappings.
  const { lint } = await project(t, {
    'config/base.json': {
      compilerOptions: { rootDir: './src', paths: { '@x': ['./src'] } },
      include: ['${configDir}/src'],
    },
  });
  const config = {
    extends: './config/base.json',
    compilerOptions: { rootDir: './src', paths: { '@x': ['./src'] } },
    include: ['./src'],
  };
  const fixed = await lint(config, { fix: true });
  assert.deepEqual(JSON.parse(fixed.output), {
    extends: config.extends,
    compilerOptions: config.compilerOptions,
  });
  const withBase = {
    ...config,
    compilerOptions: { ...config.compilerOptions, rootDir: './config/src', baseUrl: '.' },
  };
  const result = await lint(withBase, { fix: true });
  assert.deepEqual(JSON.parse(result.output).compilerOptions, { baseUrl: '.' });
});

void test('tsconfig preserves ordered lists, explicit resets and project references', async (t) => {
  /// @case
  /// File exclusions and conditions change order alongside type searches and a cleared mapping.
  /// @expect
  /// Only equivalent sets and repeated watch settings are removed.
  const shared = {
    references: [{ path: './pkg' }],
    vueCompilerOptions: { target: 3.5 },
  };
  const watchOptions = { watchFile: 'useFsEvents' };
  const { lint } = await project(t, {
    'base.json': {
      ...shared,
      compilerOptions: {
        types: ['node', 'vitest'],
        paths: { '@x': ['./src'] },
        customConditions: ['node', 'dev'],
      },
      exclude: ['out', 'tmp'],
      watchOptions,
    },
  });
  const config = {
    ...shared,
    extends: './base.json',
    compilerOptions: {
      types: ['vitest', 'node'],
      paths: {},
      customConditions: ['dev', 'node'],
    },
    exclude: ['tmp', 'out'],
    watchOptions,
  };
  const result = await lint(config, { fix: true });
  assert.deepEqual(JSON.parse(result.output), {
    ...shared,
    extends: config.extends,
    compilerOptions: { types: ['vitest', 'node'], paths: {} },
    watchOptions: {},
  });
});

void test('tsconfig reports shared ancestors once without fixing them', async (t) => {
  /// @case
  /// Both branches of a diamond share a parent that repeats the grandparent's option.
  /// @expect
  /// A single report points to the declaring file with no automatic edit.
  const { lint } = await project(t, {
    'root.json': { compilerOptions: { strict: true } },
    'shared.json': { extends: './root.json', compilerOptions: { strict: true } },
    'left.json': { extends: './shared.json' },
    'right.json': { extends: './shared.json' },
  });
  const result = await lint({ extends: ['./left.json', './right.json'] }, { fix: true });
  assert.equal(result.messages.length, 1);
  assert.equal(result.messages[0].messageId, 'unnecessaryAncestor');
  assert.match(result.messages[0].message, /shared\.json:1:\d+.*strict.*root\.json/);
  assert.equal(result.output, undefined);
});

void test('tsconfig follows package exports again after a parent changes', async (t) => {
  /// @case
  /// The same editor session checks unsaved text, then the preset package redirects its export.
  /// @expect
  /// Each check sees the latest package target and current editor contents.
  const pkg = 'node_modules/@fixture/config';
  const manifest = pkg + '/package.json';
  const { lint, write } = await project(t, {
    [manifest]: { name: '@fixture/config', exports: { './base': './first.json' } },
    [pkg + '/first.json']: { compilerOptions: { noEmit: true } },
    [pkg + '/second.json']: { compilerOptions: { noEmit: false } },
  });
  const config = { extends: '@fixture/config/base', compilerOptions: { noEmit: true } };
  assert.equal((await lint(config)).messages[0].messageId, 'unnecessaryOption');
  await write(manifest, { name: '@fixture/config', exports: { './base': './second.json' } });
  assert.deepEqual((await lint(config)).messages, []);
  config.compilerOptions.noEmit = false;
  assert.equal((await lint(config)).messages[0].messageId, 'unnecessaryOption');
});

void test('tsconfig rejects broken inheritance and recovers after repairs', async (t) => {
  /// @case
  /// A missing parent becomes circular, then invalid and finally valid.
  /// @expect
  /// No edit is offered until TypeScript can read the entire chain.
  const { lint, write } = await project(t, {});
  const config = { extends: './base.json', compilerOptions: { strict: true } };
  for (const parent of [
    undefined,
    { extends: './tsconfig.json' },
    { compilerOptions: { strict: 'invalid' } },
  ]) {
    if (parent) {
      await write('base.json', parent);
    }
    const result = await lint(config, { fix: true });
    assert.equal(result.messages[0].messageId, 'invalidConfig');
    assert.equal(result.output, undefined);
  }
  await write('base.json', { compilerOptions: { strict: true } });
  assert.equal((await lint(config)).messages[0].messageId, 'unnecessaryOption');
});

void test('tsconfig keeps JSONC comments, overrides and duplicate keys intact', async (t) => {
  /// @case
  /// A redundant property contains a comment and a duplicate key hides an override.
  /// @expect
  /// Only the safe property disappears and a second fix changes nothing.
  const { lint } = await project(t, {
    'base.json': { compilerOptions: { noEmit: true, strict: true, sourceMap: true } },
  });
  const input = [
    '{ "extends": "./base.json", "compilerOptions": {',
    '  "noEmit": false, "noEmit": true,',
    '  "strict": true,',
    '  "sourceMap": /* keep */ true,',
    '} }',
  ].join('\n');
  const fixed = await lint(input, { fix: true });
  assert.match(fixed.output, /"noEmit": false, "noEmit": true/);
  assert.match(fixed.output, /\/\* keep \*\//);
  const parsed = ts.parseConfigFileTextToJson('tsconfig.json', fixed.output);
  assert.deepEqual(parsed.config.compilerOptions, { noEmit: true, sourceMap: true });
  assert.equal(fixed.messages.length, 1);
  assert.match(fixed.messages[0].message, /sourceMap/);
  const repeated = await lint(fixed.output, { fix: true });
  assert.equal(repeated.output, undefined);
});

void test('tsconfig reports malformed path lists without applying partial fixes', async (t) => {
  /// @case
  /// A repeated flag accompanies an invalid file pattern or alias mapping in the editor.
  /// @expect
  /// The lint run returns a configuration diagnostic with no edit.
  const { lint } = await project(t, {
    'base.json': { compilerOptions: { strict: true, paths: { '@x': ['./src'] } } },
  });
  for (const options of [
    { include: [42] },
    { compilerOptions: { strict: true, paths: { '@x': './src' } } },
  ]) {
    const result = await lint({ extends: './base.json', ...options }, { fix: true });
    assert.equal(result.messages[0].messageId, 'invalidConfig');
    assert.equal(result.output, undefined);
  }
});

void test('recommended orders tsconfig keys only in standard config filenames', async () => {
  /// @case A project keeps arbitrarily named JSON files next to its shared presets.
  /// @expect The standard filename is fixed and only explicitly selected extra files participate.
  const input = {
    compilerOptions: { strict: true, module: 'esnext', target: 'ES2025' },
    include: ['src', 'types'],
  };
  const options = { overrideConfigFile: true, fix: true };
  const recommended = tsconfig.configs.recommended;
  const checker = new ESLint({ ...options, overrideConfig: recommended });
  const [fixed] = await checker.lintText(JSON.stringify(input), { filePath: 'app.tsconfig.json' });
  assert.deepEqual(fixed.messages, []);
  const config = JSON.parse(fixed.output);
  assert.deepEqual(Object.keys(config), ['include', 'compilerOptions']);
  assert.deepEqual(Object.keys(config.compilerOptions), ['target', 'module', 'strict']);
  assert.deepEqual(config.include, input.include);
  const preset = 'packages/tsconfigs/production.json';
  assert.equal(await checker.isPathIgnored(preset), true);
  assert.equal(await checker.isPathIgnored('packages/tsconfigs/package.json'), true);
  const custom = new ESLint({
    ...options,
    overrideConfig: recommended.map((entry) => ({
      ...entry,
      files: [...entry.files, 'packages/tsconfigs/!(package).json'],
    })),
  });
  const [extra] = await custom.lintText(JSON.stringify(input), { filePath: preset });
  assert.equal(extra.output, fixed.output);
  assert.equal(await custom.isPathIgnored('packages/tsconfigs/package.json'), true);
});
