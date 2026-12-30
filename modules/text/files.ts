import { appendFileSync, existsSync, mkdirSync, readFileSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { z } from 'zod';
import { HomeError, UsageError } from './io';

/**
 * What a name keeps between calls, for each server it has joined, under the address it reaches that server at: its
 * session, and a hash of each block it was last printed there; and the units its surface asks for, where it asks. One
 * file a name, `<home>/<name>.json`.
 */
const profile = z.object({
  units: z.enum(['metric', 'imperial']).optional(),
  servers: z.record(z.string(), z.object({ session: z.object({ id: z.string(), secret: z.string() }), printed: z.record(z.string(), z.string()).default({}) })),
});
export type Profile = z.infer<typeof profile>;

/** A server that `threshold up` started for a home: `<home>/server.addr`. */
const started = z.object({ url: z.url(), pid: z.int().positive() });
export type Started = z.infer<typeof started>;

/** What `file`, the `what` of a home, holds; nothing when there is no such file. */
function read<Kept>(file: string, what: string, shape: z.ZodType<Kept>): Kept | undefined {
  let text: string;
  try {
    text = readFileSync(file, 'utf8');
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === 'ENOENT') return undefined;
    throw new HomeError(`cannot read ${what} ${file}: ${(error as Error).message}`);
  }
  try {
    return shape.parse(JSON.parse(text));
  } catch {
    throw new HomeError(`cannot read ${what} ${file}: it does not hold what threshold writes there`);
  }
}

function write(home: string, file: string, what: string, kept: unknown): void {
  try {
    mkdirSync(home, { recursive: true });
    writeFileSync(file, `${JSON.stringify(kept)}\n`, { mode: 0o600 });
  } catch (error) {
    throw new HomeError(`cannot write ${what} ${file}: ${(error as Error).message}`);
  }
}

/** The longest name: with `.json` after it, it is as long as a file name can be. */
const LONGEST = 255 - '.json'.length;

function profileFile(home: string, name: string): string {
  if (!/^[A-Za-z0-9][A-Za-z0-9_-]*$/.test(name) || name.length > LONGEST) {
    throw new UsageError(
      `a name is at most ${LONGEST} letters, digits, - and _, and starts with a letter or a digit: ${JSON.stringify(name)} is not one`,
    );
  }
  return join(home, `${name}.json`);
}

/** The profile of `name`: one that has joined no server, until its file says otherwise. */
export const readProfile = (home: string, name: string): Profile => read(profileFile(home, name), 'the profile', profile) ?? { servers: {} };
export const writeProfile = (home: string, name: string, kept: Profile) => write(home, profileFile(home, name), 'the profile', kept);

const startedFile = (home: string) => join(home, 'server.addr');
export const readStarted = (home: string) => read(startedFile(home), 'the address of the server', started);
export const writeStarted = (home: string, kept: Started) => write(home, startedFile(home), 'the address of the server', kept);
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

const sessionFile = (home: string) => join(home, 'session.log');

/**
 * Begins `<home>/session.log` anew, with what the server of this home was started with: its clock (`clock manual`),
 * its seed, and the Games it loads where they were named — the last two as a scenario file's header writes them.
 */
export function startSession(home: string, startedWith: string[]): void {
  mkdirSync(home, { recursive: true });
  writeFileSync(sessionFile(home), `${startedWith.join('\n')}\n`);
}

/**
 * One line of the session log, written as a scenario file writes it. Under a real clock — the log's own `clock real`
 * line says so — an `advance` line goes before it wherever a tenth of a second or more has passed since the line
 * before it was written: that is how far the clock of the server moved between the two.
 */
export function logSession(home: string, line: string): void {
  mkdirSync(home, { recursive: true });
  const file = sessionFile(home);
  const last = statSync(file, { throwIfNoEntry: false });
  const passed = last !== undefined && /^clock real$/m.test(readFileSync(file, 'utf8')) ? Math.round((Date.now() - last.mtimeMs) / 100) / 10 : 0;
  appendFileSync(file, `${passed > 0 ? `advance ${passed}s\n` : ''}${line}\n`);
}

/**
 * One command a traveler sent, as a line of the session log: `ada> poke` where it was accepted, `ada! poke` where it
 * was refused. A `#` in it is written `\#`: a scenario file reads that as the `#` it is, and never as the start of a note.
 */
export function logCommand(home: string, name: string, line: string, accepted: boolean): void {
  logSession(home, `${name}${accepted ? '>' : '!'} ${line.trim().split(/\s+/).join(' ').replaceAll('#', '\\#')}`);
}

/** The lines of the session log of a home, in order; none, where nothing was logged there. */
export function readSession(home: string): string[] {
  return existsSync(sessionFile(home)) ? readFileSync(sessionFile(home), 'utf8').split('\n').filter((line) => line !== '') : [];
}
