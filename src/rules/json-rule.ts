import type { Rule } from 'eslint';
import type { rules } from 'eslint-plugin-jsonc';

export interface JsonRule {
  meta: Rule.RuleMetaData;
  create: (typeof rules)[string]['create'];
}
