import assert from 'node:assert/strict';
import { test } from 'node:test';
import { ESLint } from 'eslint';
import ts from 'typescript-eslint';
import stf from '@shrinktofit/eslint-config';

const rule = '@shrinktofit/prefer-source-extensions';

function createChecker(options) {
  return new ESLint({
    overrideConfigFile: true,
    overrideConfig: [
      ts.configs.base,
      ...stf.configs.conventions,
      ...(options ? [{ rules: { [rule]: ['error', options] } }] : []),
    ],
  });
}

void test('conventions checks static relative paths across TypeScript import forms', async () => {
  /// @case A module mixes runtime imports, type imports, re-exports, mocks and computed URLs.
  /// @expect Missing and emitted extensions are reported only on known relative paths.
  const source = [
    'import \'./a.js\';',
    'export { b } from \'../b\';',
    'export * from \'./c.cjs\';',
    'type D = import(\'./d.js\').D;',
    'import e = require(\'./e.mjs\');',
    'void import(\'./f.js?url\');',
    'void import(`./g.js#name`);',
    'vi.mock(\'../h.js\', () => ({}));',
    'import \'./a.ts\';',
    'export * from \'./b.mts?worker\';',
    'export * from \'./c.cts\';',
    'import \'./d.tsx\';',
    'import \'./e.json\' with { type: \'json\' };',
    'import \'#binding\';',
    'import \'dependency/file.js\';',
    'void import(`./${name}.js`);',
    'other.mock(\'./mock.js\');',
    'vi.mock(\'./mock.ts\', \'./value.js\');',
  ].join('\n');
  const checker = createChecker();
  const [result] = await checker.lintText(source, { filePath: 'src/test.ts' });
  assert.equal(result.fatalErrorCount, 0);
  assert.deepEqual(result.messages.map((m) => [m.ruleId, m.line]),
    [
      1,
      2,
      3,
      4,
      5,
      6,
      7,
      8,
    ].map((line) => [rule, line]));
  const [javascript] = await checker.lintText('import \'./a.js\';', { filePath: 'src/test.js' });
  assert.deepEqual(javascript.messages, []);
});

void test('resource extensions and built file exceptions remain local', async () => {
  /// @case An integration test imports resources, TypeScript and a built entry.
  /// @expect The exception allows only the configured artifacts and leaves source checks active.
  const file = { filePath: 'test/sample.mts' };
  const code = [
    'import \'../lib/nested/built.js\';',
    'import \'./logo.svg?raw\';',
    'import \'./source.ts\';',
    'import \'../src/other.js\';',
  ].join('\n');
  const checker = createChecker({ additionalExtensions: ['.svg'], allow: ['../lib/**/*.js'] });
  const [result] = await checker.lintText(code, file);
  assert.deepEqual(result.messages.map((m) => [m.ruleId, m.line]), [[rule, 4]]);
  const [strict] = await createChecker().lintText(code, file);
  assert.deepEqual(
    strict.messages.map((m) => [m.ruleId, m.line]),
    [[rule, 1], [rule, 2], [rule, 4]],
  );
});
