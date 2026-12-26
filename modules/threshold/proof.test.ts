// What must compile against the package's own types, and what must not. `threshold` is resolved here as any
// importer resolves it: through node_modules to modules/threshold, then to the `types` its package.json names.
import { spawnSync } from 'node:child_process';
import { readFileSync, readdirSync, realpathSync } from 'node:fs';
import { join, relative, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import ts from 'typescript';
import { describe, expect, it, vi } from 'vitest';

vi.setConfig({ testTimeout: 60_000 });

const root = realpathSync(resolve(fileURLToPath(new URL('../..', import.meta.url))));
const packageTypes = join(root, 'modules/threshold/index.d.ts');
const contract = join(root, 'docs/v0/threshold.d.ts');
const sketches = join(root, 'docs/sketches/round-2');
const proofs = join(sketches, '_proof-v2');

/** A tsconfig file as `tsc -p` reads it: its options and the files it covers. */
function project(tsconfig: string): ts.ParsedCommandLine {
  const parsed = ts.getParsedCommandLineOfConfigFile(tsconfig, undefined, {
    ...ts.sys,
    onUnRecoverableConfigFileDiagnostic: (problem) => {
      throw new Error(ts.flattenDiagnosticMessageText(problem.messageText, '\n'));
    },
  });
  if (!parsed) throw new Error(`cannot read ${tsconfig}`);
  return parsed;
}

/** One compiler error as `file:line: message`, the file named from the repository root. */
function line(error: ts.Diagnostic): string {
  const message = ts.flattenDiagnosticMessageText(error.messageText, ' ');
  if (!error.file || error.start === undefined) return message;
  const at = error.file.getLineAndCharacterOfPosition(error.start).line + 1;
  return `${relative(root, error.file.fileName)}:${at}: ${message}`;
}

/** Type-checks `files` and what they import. `instead` gives the text to read in place of a file's own. */
function check(files: readonly string[], options: ts.CompilerOptions, instead = new Map<string, string>()): { errors: string[]; read: string[] } {
  const host = ts.createCompilerHost(options);
  const fromDisk = host.readFile;
  host.readFile = (file) => instead.get(file) ?? fromDisk(file);
  const program = ts.createProgram(files, options, host);
  return {
    errors: ts.getPreEmitDiagnostics(program).filter((found) => found.category === ts.DiagnosticCategory.Error).map(line),
    read: program.getSourceFiles().map((file) => file.fileName),
  };
}

describe('proof folders against the package types', () => {
  const options = () => project(join(sketches, 'tsconfig.json')).options;
  const sources = (folder: string) =>
    readdirSync(join(proofs, folder))
      .filter((name) => name.endsWith('.ts'))
      .sort()
      .map((name) => join(proofs, folder, name));

  /** The hub sketch names the world kind `cards`, which the contract renamed: it is read from a copy that says `placards`. */
  function renamed(): Map<string, string> {
    const file = join(proofs, 'hub/personalized.ts');
    const parts = readFileSync(file, 'utf8').split("'cards'");
    if (parts.length !== 2) throw new Error(`${file} was expected to say 'cards' once; it says it ${parts.length - 1} times`);
    return new Map([[file, parts.join("'placards'")]]);
  }

  it('there are nine folders', () => {
    expect(readdirSync(proofs).sort()).toEqual(['card-game', 'hub', 'mistakes', 'paintball', 'party-prompt', 'sidescroller', 'survival', 'text-adventure', 'trivia']);
  });

  it.each(['card-game', 'paintball', 'party-prompt', 'sidescroller', 'survival', 'text-adventure', 'trivia'])('%s has 0 errors', (folder) => {
    const { errors, read } = check(sources(folder), options());
    expect(read).toContain(packageTypes);
    expect(read).not.toContain(contract);
    expect(errors).toEqual([]);
  });

  it('hub has 0 errors in a copy that says placards', () => {
    const { errors, read } = check(sources('hub'), options(), renamed());
    expect(read).toContain(packageTypes);
    expect(read).not.toContain(contract);
    expect(errors).toEqual([]);
  });

  it('hub has 1 error as the sketch has it', () => {
    const { errors } = check(sources('hub'), options());
    expect(errors).toHaveLength(1);
    expect(errors[0]).toContain('"cards"');
  });

  it('mistakes has exactly 29 errors', () => {
    const { errors, read } = check(sources('mistakes'), options());
    expect(read).toContain(packageTypes);
    expect(read).not.toContain(contract);
    expect(errors).toHaveLength(29);
  });
});

describe('the contract file itself', () => {
  it('check.sh counts 29 errors in mistakes', () => {
    const run = spawnSync('bash', [join(sketches, 'check.sh'), join(proofs, 'mistakes'), contract], { encoding: 'utf8' });
    expect(JSON.parse(run.stdout).tsc_errors).toBe(29);
  });
});

describe('the seven Games', () => {
  const ids = ['hub', 'party-prompt', 'party-prompt-family', 'text-adventure', 'text-adventure-barrow', 'trivia', 'trivia-hearts'];
  const games = ids.map((id) => join(root, 'games', id, 'game.ts'));
  const repository = () => project(join(root, 'tsconfig.json'));
  const own = () => project(join(root, 'games/tsconfig.json'));

  it('are among the files of the root type check', () => {
    expect(repository().fileNames).toEqual(expect.arrayContaining(games));
  });

  it('compile under the repository settings', () => {
    const { errors, read } = check(games, repository().options);
    expect(read).toContain(packageTypes);
    expect(errors).toEqual([]);
  });

  it('compile under games/tsconfig.json', () => {
    const { fileNames, options } = own();
    expect(fileNames).toEqual(expect.arrayContaining(games));
    const { errors, read } = check(fileNames, options);
    expect(read).toContain(packageTypes);
    expect(errors).toEqual([]);
  });

  it('have neither console nor timers nor DOM nor node under games/tsconfig.json', () => {
    const hub = join(root, 'games/hub/game.ts');
    const reaching = ['console.log(1)', 'setTimeout(() => {}, 1)', 'document.title', 'process.exit(0)'];
    const text = `${readFileSync(hub, 'utf8')}${reaching.join('\n')}\n`;
    const first = text.split('\n').length - reaching.length;
    const { fileNames, options } = own();
    const { errors } = check(fileNames, options, new Map([[hub, text]]));
    expect(errors.map((error) => error.split(': ')[0])).toEqual(reaching.map((_, at) => `games/hub/game.ts:${first + at}`));
  });
});
