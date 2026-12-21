import type { JsonRule } from './json-rule.js';

const rule: JsonRule = {
  meta: {
    type: 'suggestion',
    docs: {
      description: 'Require a configured version for private packages.',
    },
    schema: [
      {
        type: 'object',
        properties: {
          version: { type: 'string', minLength: 1 },
        },
        additionalProperties: false,
      },
    ],
    messages: {
      privateVersion: 'Private packages must declare version "{{version}}".',
    },
  },
  create(context) {
    const [options] = context.options as [{ version?: string }?];
    const version = options?.version ?? '0.0.0';
    return {
      Program(program) {
        const root = program.body[0]?.expression;
        if (root?.type !== 'JSONObjectExpression') {
          return;
        }
        const privateProperty = root.properties.find(
          ({ key }) => key.type === 'JSONLiteral' && key.value === 'private',
        );
        if (privateProperty?.value.type !== 'JSONLiteral' || privateProperty.value.value !== true) {
          return;
        }
        const versionProperty = root.properties.find(
          ({ key }) => key.type === 'JSONLiteral' && key.value === 'version',
        );
        if (
          versionProperty?.value.type === 'JSONLiteral'
          && versionProperty.value.value === version
        ) {
          return;
        }
        context.report({
          node: versionProperty?.value ?? privateProperty.key,
          messageId: 'privateVersion',
          data: { version },
        });
      },
    };
  },
};

export default rule;
