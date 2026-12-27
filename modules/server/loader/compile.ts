import { createRequire } from 'node:module';
import { basename, dirname } from 'node:path';
import type * as TypeScript from 'typescript';

/**
 * The compiler, run over game files one by one under the settings every Game is compiled with (`config`, the
 * `tsconfig.json` of `games/`): for each file, the errors of it and of what it imports, one line each.
 */
export function compile(files: string[], config: string): Map<string, string[]> {
  // Loaded when first needed, and with `require`: the compiler is large, and as an import it takes three times as long to start.
  const ts = createRequire(import.meta.url)('typescript') as typeof TypeScript;
  const { options } = ts.parseJsonConfigFileContent(ts.readConfigFile(config, ts.sys.readFile).config, ts.sys, dirname(config));
  const host = ts.createCompilerHost(options);
  const parsed = new Map<string, TypeScript.SourceFile | undefined>();
  const parse = host.getSourceFile.bind(host);
  host.getSourceFile = (name, ...rest) => {
    if (!parsed.has(name)) parsed.set(name, parse(name, ...rest));
    return parsed.get(name);
  };

  const errors = new Map<string, string[]>();
  for (const file of files) {
    const found = ts.getPreEmitDiagnostics(ts.createProgram({ rootNames: [file], options, host })).filter((each) => each.category === ts.DiagnosticCategory.Error);
    errors.set(
      file,
      found.map((each) => {
        const said = ts.flattenDiagnosticMessageText(each.messageText, ' ').split('\n')[0] ?? '';
        if (each.file === undefined || each.start === undefined) return said;
        const { line, character } = each.file.getLineAndCharacterOfPosition(each.start);
        return `${basename(dirname(each.file.fileName))}/${basename(each.file.fileName)}(${line + 1},${character + 1}): ${said}`;
      }),
    );
  }
  return errors;
}
