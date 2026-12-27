import { appendFileSync, existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { UsageError } from './io';

/** What a name keeps between calls: its session. One file a name, `<home>/<name>.json`. */
export interface Profile {
  session: { id: string; secret: string };
}

/** A server that `threshold up` started for a home: `<home>/server.addr`. */
export interface Started {
  url: string;
  pid: number;
}

function readJson<Kept>(file: string): Kept | undefined {
  return existsSync(file) ? (JSON.parse(readFileSync(file, 'utf8')) as Kept) : undefined;
}

function writeJson(home: string, file: string, kept: unknown): void {
  mkdirSync(home, { recursive: true });
  writeFileSync(file, `${JSON.stringify(kept)}\n`, { mode: 0o600 });
}

function profileFile(home: string, name: string): string {
  if (!/^[A-Za-z0-9][A-Za-z0-9_-]*$/.test(name)) {
    throw new UsageError(`a name is letters, digits, - and _, and starts with a letter or a digit: ${JSON.stringify(name)} is not one`);
  }
  return join(home, `${name}.json`);
}

export const readProfile = (home: string, name: string) => readJson<Profile>(profileFile(home, name));
export const writeProfile = (home: string, name: string, profile: Profile) => writeJson(home, profileFile(home, name), profile);

const startedFile = (home: string) => join(home, 'server.addr');
export const readStarted = (home: string) => readJson<Started>(startedFile(home));
export const writeStarted = (home: string, started: Started) => writeJson(home, startedFile(home), started);
export const forgetStarted = (home: string) => rmSync(startedFile(home), { force: true });

/** One call of this program: its subcommand, its exit code, and how many lines it printed. */
export interface Used {
  name: string;
  code: number;
  lines: number;
}

const usageFile = (home: string) => join(home, 'usage.log');

export function logUse(home: string, used: Used): void {
  mkdirSync(home, { recursive: true });
  appendFileSync(usageFile(home), `${used.name} ${used.code} ${used.lines}\n`);
}

export function readUses(home: string): Used[] {
  if (!existsSync(usageFile(home))) return [];
  return readFileSync(usageFile(home), 'utf8')
    .split('\n')
    .filter((line) => line !== '')
    .map((line) => {
      const [name = '', code, lines] = line.split(' ');
      return { name, code: Number(code), lines: Number(lines) };
    });
}
