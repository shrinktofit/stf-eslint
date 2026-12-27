import assert from 'node:assert/strict';
import { mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { test } from 'node:test';
import { ESLint } from 'eslint';
import { defineConfig } from 'eslint/config';
import stf from '@shrinktofit/eslint-config';
import packageJson from '@shrinktofit/eslint-config/package-json';
import tsconfig from '@shrinktofit/eslint-config/tsconfig';

const { recommended, conventions } = packageJson.configs;
const options = { overrideConfigFile: true, overrideConfig: recommended };
const checker = new ESLint(options);
const fixer = new ESLint({ ...options, fix: true });
const file = { filePath: 'packages/example/package.json' };
const exportRule = '@shrinktofit/no-redundant-export-types';
const versionRule = '@shrinktofit/private-package-version';

void test('recommended simplifies adjacent declaration targets throughout exports', async () => {
  /// @case
  /// A private package has nested conditions, a wildcard and an array of fallback exports.
  /// @expect
  /// Only redundant pairs are flagged. The fix keeps subpaths and leaves conventions disabled.
  const input = {
    private: true,
    description: '',
    exports: {
      '.': {
        import: { types: './index.d.mts', default: './index.mjs' },
        require: { default: './index.cjs', types: './index.d.cts' },
      },
      './*': [{ types: './lib/*.d.ts', default: './lib/*.js' }, null],
    },
  };
  const [result] = await checker.lintText(JSON.stringify(input), file);
  assert.deepEqual(result.messages.map((m) => m.ruleId), [exportRule, exportRule, exportRule]);
  const [fixed] = await fixer.lintText(JSON.stringify(input), file);
  assert.deepEqual(fixed.messages, []);
  assert.deepEqual(JSON.parse(fixed.output), {
    ...input,
    exports: {
      '.': { import: './index.mjs', require: './index.cjs' },
      './*': ['./lib/*.js', null],
    },
  });
  const [repeated] = await fixer.lintText(fixed.output, file);
  assert.equal(repeated.output, undefined);
});

void test('recommended keeps distinct declarations and unrelated metadata', async () => {
  /// @case
  /// Targets have different paths, suffixes, extra conditions or ambiguous duplicate keys.
  /// @expect
  /// No target changes, including pairs outside the root exports field.
  const pair = { types: './a.d.ts', default: './a.js' };
  for (const input of [
    JSON.stringify({ publishConfig: { exports: pair }, custom: pair }),
    JSON.stringify({ exports: { ...pair, types: './types/a.d.ts' } }),
    JSON.stringify({ exports: { ...pair, default: './a.mjs' } }),
    JSON.stringify({ exports: { ...pair, browser: './browser.js' } }),
    '{"exports":{"types":"./a.d.ts","types":"./a.d.ts","default":"./a.js"}}',
    '{"exports":{"types":"./a.d.ts","default":"./a.js"},"exports":"./b.js"}',
  ]) {
    const [result] = await fixer.lintText(input, file);
    assert.deepEqual(result.messages, []);
    assert.equal(result.output, undefined);
  }
});

void test('recommended preserves comments and the exact runtime string', async () => {
  /// @case
  /// A runtime string has a Unicode escape, with a comment outside or inside the pair.
  /// @expect
  /// Fixes keep the original string and never discard a comment.
  const input = '{"exports":{"types":"./a.d.ts","default":"./\\u0061.js"}}';
  const [fixed] = await fixer.lintText('/* keep */' + input, file);
  assert.equal(fixed.output, '/* keep */{"exports":"./\\u0061.js"}');
  const [result] = await fixer.lintText(input.replace(',', ',/* keep */'), file);
  assert.deepEqual(result.messages.map((m) => m.ruleId), [exportRule]);
  assert.equal(result.output, undefined);
});

void test('recommended preserves declarations shadowed by TypeScript sources', async (t) => {
  /// @case
  /// The directory contains a source file that wins over the adjacent declaration.
  /// @expect
  /// Explicit types survive for each module suffix and wildcard exports.
  const cwd = await mkdtemp(join(tmpdir(), 'stf-exports-'));
  t.after(async () => {
    assert.equal(dirname(cwd), tmpdir());
    await rm(cwd, { recursive: true, force: true });
  });
  const eslint = new ESLint({ ...options, cwd, fix: true });
  for (const [source, runtime, declaration] of [
    ['a.ts', 'a.js', 'a.d.ts'],
    ['b.tsx', 'b.js', 'b.d.ts'],
    ['c.cts', 'c.cjs', 'c.d.cts'],
    ['d.mts', 'd.mjs', 'd.d.mts'],
  ]) {
    await writeFile(join(cwd, source), 'export {};');
    await writeFile(join(cwd, declaration), 'export declare const value: number;');
    const input = JSON.stringify({
      exports: {
        '.': { types: './' + declaration, default: './' + runtime },
        './*': { types: './*.d.ts', default: './*.js' },
      },
    });
    const [result] = await eslint.lintText(input, { filePath: 'package.json' });
    assert.deepEqual(result.messages, []);
    assert.equal(result.output, undefined);
  }
});

void test('conventions validates private versions and optional descriptions', async () => {
  /// @case
  /// Manifests vary in visibility, version, description and presence of redundant exports.
  /// @expect
  /// Conventions works alone, reports invalid metadata and leaves the manifest untouched.
  const eslint = new ESLint({ ...options, overrideConfig: conventions, fix: true });
  const descriptionRule = 'package-json/valid-description';
  for (const [manifest, expected] of [
    [{ private: true }, [versionRule]],
    [{ private: true, version: '1.0.0', description: ' ' }, [versionRule, descriptionRule]],
    [{ private: true, version: '0.0.0', description: 'Useful' }, []],
    [{ private: false, version: '1.0.0' }, []],
    [{ publishConfig: { private: true } }, []],
    [{ description: 123 }, [descriptionRule]],
    [{ description: '' }, [descriptionRule]],
    [{ exports: { types: './a.d.ts', default: './a.js' } }, []],
  ]) {
    const [result] = await eslint.lintText(JSON.stringify(manifest), file);
    assert.deepEqual(result.messages.map((m) => m.ruleId), expected);
    assert.equal(result.output, undefined);
  }
});

void test('conventions supports a custom private version', async () => {
  /// @case
  /// A consumer selects a different placeholder version.
  /// @expect
  /// The custom version passes and the diagnostic names the configured value.
  const eslint = new ESLint({
    ...options,
    overrideConfig: [
      ...conventions,
      { files: ['**/package.json'], rules: { [versionRule]: ['error', { version: '0.1.0' }] } },
    ],
  });
  const [valid] = await eslint.lintText('{"private":true,"version":"0.1.0"}', file);
  assert.deepEqual(valid.messages, []);
  const [invalid] = await eslint.lintText('{"private":true,"version":"0.0.0"}', file);
  assert.match(invalid.messages[0].message, /"0\.1\.0"/);
});

void test('the JSON presets compose with scoped type-checked source presets', async () => {
  /// @case
  /// A project uses both JSON entries alongside its JS and TS configuration.
  /// @expect
  /// Each entry owns its intended files, including manifests under a tsconfigs directory.
  const eslint = new ESLint({
    overrideConfigFile: true,
    overrideConfig: defineConfig([
      { files: ['**/*.{js,ts}'], extends: [stf.configs.recommended, stf.configs.conventions] },
      recommended,
      conventions,
      tsconfig.configs.recommended,
    ]),
  });
  const manifest = '{"private":true,"exports":{"types":"./a.d.ts","default":"./a.js"}}';
  const [result] = await eslint.lintText(manifest, { filePath: 'tsconfigs/package.json' });
  assert.deepEqual(result.messages.map((m) => m.ruleId), [versionRule, exportRule]);
  const source = await eslint.calculateConfigForFile('src/index.ts');
  assert.equal(source.rules['no-duplicate-imports'][0], 2);
  assert.equal(source.rules[exportRule], undefined);
  assert.equal(source.rules['@shrinktofit/no-unnecessary-options'], undefined);
  assert.equal(await eslint.isPathIgnored('other.json'), true);
});

void test('recommended combines key order and implicit exports without sorting lists', async () => {
  /// @case A root export repeats an adjacent declaration and files re-includes a source map.
  /// @expect Both fixes compose, keep pattern precedence and preserve multi-entry conditions.
  const files = ['lib', '!lib/**/*.map', 'lib/keep.js.map'];
  const manifest = {
    version: '1.0.0',
    name: 'sample',
    type: 'module',
    files,
    exports: { '.': { types: './lib/index.d.ts', default: './lib/index.js' } },
  };
  const [result] = await fixer.lintText(JSON.stringify(manifest), file);
  assert.deepEqual(result.messages, []);
  const fixed = JSON.parse(result.output);
  assert.deepEqual(Object.keys(fixed), [
    'name',
    'type',
    'version',
    'exports',
    'files',
  ]);
  assert.deepEqual(fixed.files, files);
  assert.equal(fixed.exports, './lib/index.js');
  const exports = { '.': { node: './node.js', default: './web.js' }, './extra': './extra.js' };
  const [multi] = await fixer.lintText(JSON.stringify({ exports }), file);
  assert.deepEqual(multi.messages, []);
  assert.equal(multi.output, undefined);
});
