import { readdirSync } from 'node:fs';
import type { Io, SubcommandFile } from '../io';

export const card = 'help                          print this card';

export default async function (_args: string[], io: Io): Promise<number> {
  const here = new URL('./', import.meta.url);
  const names = readdirSync(here)
    .filter((file) => file.endsWith('.ts') && !file.endsWith('.test.ts'))
    .sort();

  io.out('threshold <command> — one command a call: the reply ends with what is possible now, and the exit code is the verdict');
  io.out('  first: export THRESHOLD_HOME=$(mktemp -d)   profiles, the server address and the usage log live in that folder');
  for (const name of names) {
    const { card: line } = (await import(new URL(name, here).href)) as Partial<SubcommandFile>;
    if (line !== undefined) io.out(`  ${line}`);
  }
  io.out('  --url URL or THRESHOLD_URL names a server other than the one `up` started for this home');
  io.out('  a control character in a line is printed as its escape, \\u001f: no terminal shows one. --json prints each wire message as it is');
  io.out('exit codes: 0 accepted · 1 refused (the reason is printed) · 2 usage or connection · 3 wait timed out');
  return 0;
}
