import { posix } from 'node:path';
import { AST_NODE_TYPES, type TSESLint, type TSESTree } from '@typescript-eslint/utils';

export interface PreferSourceExtensionsOptions {
  additionalExtensions?: string[];
  allow?: string[];
}

const sourceExtensions = [
  '.ts',
  '.tsx',
  '.mts',
  '.cts',
  '.json',
];
const patterns = {
  type: 'array',
  items: { type: 'string', minLength: 1 },
  uniqueItems: true,
} as const;

const rule: TSESLint.RuleModule<'sourceExtension', [PreferSourceExtensionsOptions]> = {
  meta: {
    type: 'suggestion',
    docs: {
      description: 'Require source extensions on relative TypeScript module specifiers.',
    },
    schema: [{
      type: 'object',
      properties: {
        additionalExtensions: patterns,
        allow: patterns,
      },
      additionalProperties: false,
    }],
    messages: {
      sourceExtension: 'Use the source extension for "{{specifier}}", for example "./index.ts".',
    },
  },
  defaultOptions: [{}],
  create(context) {
    const { additionalExtensions = [], allow = [] } = context.options[0] ?? {};
    const extensions = [...sourceExtensions, ...additionalExtensions];

    function check(node: TSESTree.Node): void {
      const specifier = node.type === AST_NODE_TYPES.Literal
        ? node.value
        : node.type === AST_NODE_TYPES.TemplateLiteral && node.expressions.length === 0
          ? node.quasis[0].value.cooked
          : undefined;
      if (typeof specifier !== 'string') {
        return;
      }
      const [path] = specifier.split(/[?#]/, 1);
      if (!/^\.\.?(?:\/|$)/.test(path)
        || extensions.some((extension) => path.endsWith(extension))
        || allow.some((pattern) => posix.matchesGlob(path, pattern))) {
        return;
      }
      context.report({ node, messageId: 'sourceExtension', data: { specifier } });
    }

    return {
      ImportDeclaration: (node) => check(node.source),
      ExportAllDeclaration: (node) => check(node.source),
      ExportNamedDeclaration(node) {
        if (node.source) {
          check(node.source);
        }
      },
      ImportExpression: (node) => check(node.source),
      TSImportType: (node) => check(node.source),
      TSExternalModuleReference: (node) => check(node.expression),
      CallExpression({ callee, arguments: args }) {
        if (callee.type === AST_NODE_TYPES.MemberExpression
          && !callee.computed
          && callee.object.type === AST_NODE_TYPES.Identifier
          && callee.object.name === 'vi'
          && callee.property.type === AST_NODE_TYPES.Identifier
          && callee.property.name === 'mock'
          && args.length > 0) {
          check(args[0]);
        }
      },
    };
  },
};

export default rule;
