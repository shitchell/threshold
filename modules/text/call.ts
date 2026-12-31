import { existsSync } from 'node:fs';
import { ConnectionError } from '../shared/client';
import { logUse } from './files';
import { HomeError, UsageError, type Io, type SubcommandFile } from './io';

const USAGE = 'usage: threshold <command> [arguments] · threshold help lists the commands';

/** Runs one call of the program — the subcommand `name` with the words after it — and gives its exit code. */
export async function call(name: string | undefined, args: string[], io: Io): Promise<number> {
  const file = name !== undefined && /^[a-z][a-z0-9-]*$/.test(name) ? new URL(`./subcommands/${name}.ts`, import.meta.url) : undefined;
  if (name === undefined || file === undefined || !existsSync(file)) {
    io.err(name === undefined ? USAGE : `${USAGE} · no command ${JSON.stringify(name)}`);
    return 2;
  }

  let lines = 0;
  const counted = (print: Io['out']): Io['out'] => (line, asItIs) => {
    lines += line.split('\n').length;
    print(line, asItIs);
  };
  const counting: Io = { ...io, out: counted(io.out), err: counted(io.err) };

  let code: number;
  try {
    const found = (await import(file.href)) as SubcommandFile;
    code = await found.default(args, counting);
  } catch (error) {
    if (!(error instanceof UsageError || error instanceof ConnectionError || error instanceof HomeError)) throw error;
    counting.err(error instanceof UsageError ? `usage: ${error.message}` : error.message);
    code = 2;
  }
  logUse(io.home, { name, code, lines });
  return code;
}
