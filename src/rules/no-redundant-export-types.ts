import { dirname, resolve } from 'node:path';
import ts from 'typescript';
import type { JsonRule } from './json-rule.js';

const runtimeExtensionPattern = /\.([cm]?)js$/;

// TypeScript tries source files before the adjacent declaration for a JavaScript target.
function hasSourceTarget(manifest: string, target: string): boolean {
  const stem = target.replace(runtimeExtensionPattern, '');
  const suffixes = target.endsWith('.js')
    ? ['.ts', '.tsx']
    : [target.endsWith('.mjs') ? '.mts' : '.cts'];
  const directory = dirname(manifest);
  if (!stem.includes('*')) {
    return suffixes.some((suffix) => ts.sys.fileExists(resolve(directory, stem + suffix)));
  }

  // A subpath wildcard can span directories. One conflicting expansion blocks the whole fix.
  const prefix = stem.slice(0, stem.lastIndexOf('/', stem.indexOf('*')) + 1);
  const files = ts.sys.readDirectory(resolve(directory, prefix), suffixes, undefined, ['**/*']);
  return files.some((file) => !/\.d\.[cm]?ts$/.test(file));
}

const rule: JsonRule = {
  meta: {
    type: 'suggestion',
    docs: {
      description: 'Disallow redundant adjacent declaration targets in package exports.',
    },
    fixable: 'code',
    schema: [],
    messages: {
      redundantTypes: 'Use the default target directly. Its adjacent types are inferred.',
    },
  },
  create(context) {
    const sourceCode = context.sourceCode;
    return {
      Program(program) {
        const root = program.body[0]?.expression;
        if (root?.type !== 'JSONObjectExpression') {
          return;
        }
        const exportsProperties = root.properties.filter(
          ({ key }) => key.type === 'JSONLiteral' && key.value === 'exports',
        );
        if (exportsProperties.length !== 1) {
          return;
        }
        const comments = sourceCode.getAllComments();
        const nodes = [exportsProperties[0].value];
        for (const node of nodes) {
          if (node.type === 'JSONArrayExpression') {
            for (const element of node.elements) {
              if (element) {
                nodes.push(element);
              }
            }
            continue;
          }
          if (node.type !== 'JSONObjectExpression') {
            continue;
          }
          nodes.push(...node.properties.map(({ value }) => value));
          if (node.properties.length !== 2) {
            continue;
          }
          const typesProperty = node.properties.find(
            ({ key }) => key.type === 'JSONLiteral' && key.value === 'types',
          );
          const defaultProperty = node.properties.find(
            ({ key }) => key.type === 'JSONLiteral' && key.value === 'default',
          );
          const typesValue = typesProperty?.value;
          const defaultValue = defaultProperty?.value;
          if (
            typesValue?.type !== 'JSONLiteral'
            || defaultValue?.type !== 'JSONLiteral'
            || typeof typesValue.value !== 'string'
            || typeof defaultValue.value !== 'string'
            || !defaultValue.value.startsWith('./')
            || defaultValue.value.includes('\\')
            || defaultValue.value.split('/').includes('..')
            || !runtimeExtensionPattern.test(defaultValue.value)
            || typesValue.value !== defaultValue.value.replace(runtimeExtensionPattern, '.d.$1ts')
            || hasSourceTarget(context.filename, defaultValue.value)
          ) {
            continue;
          }
          context.report({
            node: typesValue,
            messageId: 'redundantTypes',
            fix(fixer) {
              if (comments.some(
                ({ range }) => range[0] >= node.range[0] && range[1] <= node.range[1],
              )) {
                return null;
              }
              return fixer.replaceText(node, sourceCode.getText(defaultValue));
            },
          });
        }
      },
    };
  },
};

export default rule;
