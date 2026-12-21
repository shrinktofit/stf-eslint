import { dirname, resolve } from 'node:path';
import { isDeepStrictEqual } from 'node:util';
import ts from 'typescript';

const configDirTemplate = /^\$\{configDir\}/i;
const filePathOptions = new Set([
  'baseUrl',
  'declarationDir',
  'outDir',
  'outFile',
  'rootDir',
  'tsBuildInfoFile',
]);
const pathListOptions = new Set(['rootDirs', 'typeRoots']);
// These arrays select membership. Search paths and source/type loading arrays retain order.
const unorderedOptions = new Set([
  'compilerOptions.customConditions',
  'exclude',
  'watchOptions.excludeDirectories',
  'watchOptions.excludeFiles',
]);

export function canonicalPath(file: string): string {
  const absolute = resolve(file).replaceAll('\\', '/');
  return ts.sys.useCaseSensitiveFileNames ? absolute : absolute.toLowerCase();
}

interface ConfigOption {
  key: string;
  name: string;
  group: 'compilerOptions' | 'watchOptions' | undefined;
  file: string;
  start: number;
  line: number;
  column: number;
}

interface UnnecessaryOption {
  option: ConfigOption;
  inheritedFrom: string;
}

interface ConfigFailure {
  file: string;
  start: number;
  length: number;
  message: string;
}

function ownOptions(source: ts.TsConfigSourceFile): ConfigOption[] {
  const options: ConfigOption[] = [];

  function collect(object: ts.ObjectLiteralExpression, group?: ConfigOption['group']): void {
    // Removing the winning occurrence of a duplicate key could reveal a different value.
    const properties = new Map<string, ts.PropertyAssignment | undefined>();
    for (const property of object.properties) {
      if (ts.isPropertyAssignment(property) && ts.isStringLiteral(property.name)) {
        const name = property.name.text;
        properties.set(name, properties.has(name) ? undefined : property);
      }
    }
    for (const [name, property] of properties) {
      if (!property) {
        continue;
      }
      if (!group) {
        if (name === 'compilerOptions' || name === 'watchOptions') {
          if (ts.isObjectLiteralExpression(property.initializer)) {
            collect(property.initializer, name);
          }
          continue;
        }
        if (![
          'files',
          'include',
          'exclude',
          'compileOnSave',
        ].includes(name)) {
          continue;
        }
      }
      const start = property.name.getStart(source);
      const position = source.getLineAndCharacterOfPosition(start);
      options.push({
        key: group ? `${group}.${name}` : name,
        name,
        group,
        file: source.fileName,
        start,
        line: position.line + 1,
        column: position.character + 1,
      });
    }
  }

  const root = source.statements[0]?.expression;
  if (root && ts.isObjectLiteralExpression(root)) {
    collect(root);
  }
  return options;
}

function optionValue(
  parsed: ts.ParsedCommandLine,
  option: ConfigOption,
  context: ts.ParsedCommandLine,
  file: string,
): unknown {
  let value: unknown;
  if (option.group === 'compilerOptions') {
    value = parsed.options[option.name];
    if (option.name === 'paths' && value) {
      const base = context.options.baseUrl ?? dirname(option.file);
      value = Object.entries(value).map(([pattern, targets]) => {
        if (!Array.isArray(targets) || targets.some((target) => typeof target !== 'string')) {
          throw new TypeError(`Expected compilerOptions.paths["${pattern}"] to be a string array.`);
        }
        return [pattern, targets.map((target: string) => canonicalPath(resolve(base, target)))];
      });
    } else if (filePathOptions.has(option.name) && typeof value === 'string') {
      value = canonicalPath(value);
    } else if (pathListOptions.has(option.name) && Array.isArray(value)) {
      value = value.map((path: string) => canonicalPath(path));
    }
  } else if (option.group === 'watchOptions') {
    value = parsed.watchOptions?.[option.name as keyof ts.WatchOptions];
    if (unorderedOptions.has(option.key) && Array.isArray(value)) {
      value = value.map((path: string) => canonicalPath(path));
    }
  } else if (option.name === 'compileOnSave') {
    value = parsed.compileOnSave;
  } else {
    const patterns = (parsed.raw as Record<string, unknown>)[option.name];
    value = Array.isArray(patterns)
      ? patterns.map((pattern: string) => canonicalPath(
        resolve(dirname(file), pattern.replace(configDirTemplate, () => dirname(file))),
      ))
      : patterns;
  }
  return unorderedOptions.has(option.key) && Array.isArray(value)
    ? [...new Set(value.map((item) => JSON.stringify(item)))].sort()
    : value;
}

/** Share TypeScript's parsed parents only within this traversal, including unsaved edits. */
export function inspectConfigInheritance(file: string, text: string): {
  unnecessary: UnnecessaryOption[];
  failures: ConfigFailure[];
} {
  const root = canonicalPath(file);
  const host: ts.ParseConfigHost = {
    ...ts.sys,
    readDirectory: () => [],
    readFile: (name) => canonicalPath(name) === root ? text : ts.sys.readFile(name),
    fileExists: (name) => canonicalPath(name) === root || ts.sys.fileExists(name),
  };
  const cache = new Map<string, ts.ExtendedConfigCacheEntry>();
  const originsByFile = new Map<string, Map<string, ConfigOption>>();
  const unnecessary: UnnecessaryOption[] = [];
  const failures: ConfigFailure[] = [];

  // Extending a config puts its resolved parents and source in TypeScript's extended config cache.
  function parse(filename: string, parents: string[]): ts.ParsedCommandLine {
    const source = ts.parseJsonText(
      resolve(dirname(filename), '.__eslint_config_view__.json'),
      JSON.stringify({ extends: parents }),
    );
    return ts.parseJsonSourceFileConfigFileContent(
      source, host, dirname(filename), {}, source.fileName, undefined, undefined, cache,
    );
  }

  function visit(filename: string): Map<string, ConfigOption> {
    const key = canonicalPath(filename);
    const cached = originsByFile.get(key);
    if (cached) {
      return cached;
    }
    const origins = new Map<string, ConfigOption>();
    originsByFile.set(key, origins);
    const combined = parse(filename, [resolve(filename)]);
    for (const error of combined.errors) {
      // The host deliberately skips source discovery, so an empty project is expected.
      if (error.code !== 18002 && error.code !== 18003) {
        failures.push({
          file: error.file?.fileName ?? filename,
          start: error.start ?? 0,
          length: error.length ?? 0,
          message: ts.flattenDiagnosticMessageText(error.messageText, '\n'),
        });
      }
    }
    const entry = cache.get(key);
    if (failures.length || !entry?.extendedConfig) {
      return origins;
    }
    const parents = entry.extendedConfig.extendedConfigPath;
    const parentFiles = typeof parents === 'string' ? [parents] : parents ?? [];
    for (const parent of parentFiles) {
      for (const [name, origin] of visit(parent)) {
        origins.set(name, origin);
      }
    }
    const inherited = parse(filename, parentFiles);
    for (const option of ownOptions(entry.extendedResult)) {
      const ancestor = origins.get(option.key);
      if (
        ancestor
        && isDeepStrictEqual(
          optionValue(combined, option, combined, filename),
          optionValue(inherited, ancestor, combined, filename),
        )
      ) {
        unnecessary.push({ option, inheritedFrom: ancestor.file });
      }
      origins.set(option.key, option);
    }
    return origins;
  }

  try {
    visit(file);
  } catch (error) {
    // TypeScript can throw while rebasing malformed file lists such as "include": [42].
    if (!(error instanceof TypeError)) {
      throw error;
    }
    failures.push({
      file,
      start: 0,
      length: 0,
      message: error.message,
    });
  }
  return { unnecessary: failures.length ? [] : unnecessary, failures };
}
