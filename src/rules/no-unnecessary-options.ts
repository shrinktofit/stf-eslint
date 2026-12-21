import { relative } from 'node:path';
import { canonicalPath, inspectConfigInheritance } from '../tsconfig/config-inheritance.js';
import type { JsonRule } from './json-rule.js';

const rule: JsonRule = {
  meta: {
    type: 'suggestion',
    docs: {
      description: 'Disallow tsconfig options that repeat their effective inherited values.',
    },
    fixable: 'code',
    schema: [],
    messages: {
      unnecessaryOption: '\'{{option}}\' repeats the value inherited from {{from}}.',
      unnecessaryAncestor:
        '{{file}}:{{line}}:{{column}} declares \'{{option}}\' with the same value '
        + 'inherited from {{from}}.',
      invalidConfig: 'Cannot inspect {{file}}: {{reason}}',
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
        const filename = context.filename;
        const current = canonicalPath(filename);
        const display = (file: string): string => relative(context.cwd, file).replaceAll('\\', '/');
        const extendsProperty = root.properties.find(
          ({ key }) => key.type === 'JSONLiteral' && key.value === 'extends',
        );
        const ancestorLocation = extendsProperty?.value.loc ?? root.loc;
        const analysis = inspectConfigInheritance(filename, sourceCode.text);
        for (const failure of analysis.failures) {
          context.report({
            loc: canonicalPath(failure.file) === current
              ? {
                start: sourceCode.getLocFromIndex(failure.start),
                end: sourceCode.getLocFromIndex(failure.start + failure.length),
              }
              : ancestorLocation,
            messageId: 'invalidConfig',
            data: { file: display(failure.file), reason: failure.message },
          });
        }
        const properties = root.properties.flatMap((property) => {
          const name = property.key.type === 'JSONLiteral' ? property.key.value : undefined;
          return (name === 'compilerOptions' || name === 'watchOptions')
            && property.value.type === 'JSONObjectExpression'
            ? property.value.properties
            : [property];
        });
        const comments = sourceCode.getAllComments();
        for (const { option, inheritedFrom } of analysis.unnecessary) {
          if (canonicalPath(option.file) !== current) {
            context.report({
              loc: ancestorLocation,
              messageId: 'unnecessaryAncestor',
              data: {
                file: display(option.file),
                line: option.line,
                column: option.column,
                option: option.key,
                from: display(inheritedFrom),
              },
            });
            continue;
          }
          const property = properties.find((item) => item.key.range[0] === option.start);
          if (!property) {
            continue;
          }
          context.report({
            node: property.key,
            messageId: 'unnecessaryOption',
            data: { option: option.key, from: display(inheritedFrom) },
            fix(fixer) {
              const next = sourceCode.getTokenAfter(property);
              const previous = sourceCode.getTokenBefore(property);
              const range: [number, number] = next?.value === ','
                ? [property.range[0], next.range[1]]
                : previous?.value === ','
                  ? [previous.range[0], property.range[1]]
                  : property.range;
              if (comments.some(
                (comment) => comment.range[0] < range[1] && comment.range[1] > range[0],
              )) {
                return null;
              }
              return fixer.removeRange(range);
            },
          });
        }
      },
    };
  },
};

export default rule;
