import { homedir } from 'node:os';
import { join } from 'node:path';
import type { Socket } from '../shared/client';
import { parse as quantity } from '../shared/units';

/** What a subcommand is given besides its words: where it prints, the home folder, and how it reaches a server. */
export interface Io {
  /** Prints a line of the reply. A wire message, which `--json` asks for, is printed `asItIs`: what a terminal is given of any other line is `printable`. */
  out(line: string, asItIs?: boolean): void;
  /** Prints a line about a call that could not be made: its usage, or the connection. */
  err(line: string): void;
  /** The folder of `THRESHOLD_HOME`: profiles, the server's address and the usage log. */
  home: string;
  /** The server `THRESHOLD_URL` names, if it names one. */
  url: string | undefined;
  /** Opens a socket to the server at `url`. */
  open(url: string): Promise<Socket>;
  /** What is typed, where anything is: `play` reads its lines. */
  input?: NodeJS.ReadableStream | undefined;
  /** The terminal, where the lines are typed at one and printed on it: `play` keeps its prompt there. */
  screen?: NodeJS.WriteStream | undefined;
}

/** A subcommand is one file, `subcommands/<name>.ts`: its default export takes the words after its name and gives the exit code. */
export type Subcommand = (args: string[], io: Io) => number | Promise<number>;

/** What a subcommand file exports: the subcommand, and its line of the tool card. */
export interface SubcommandFile {
  default: Subcommand;
  card: string;
}

/** The call was not one this program can make. Its message says what to write. Exit code 2. */
export class UsageError extends Error {}

/** A file of the home folder could not be read or written, so the call could not be made. Its message names the file. Exit code 2. */
export class HomeError extends Error {}

/** `THRESHOLD_HOME`, or else `$XDG_STATE_HOME/threshold`. */
export function homeOf(env: Record<string, string | undefined>): string {
  return env.THRESHOLD_HOME ?? join(env.XDG_STATE_HOME ?? join(homedir(), '.local', 'state'), 'threshold');
}

/** Splits the words of a call into its options, each followed by its value, its switches, and the rest. */
export function parse<Option extends string, Switch extends string = never>(
  args: string[],
  takes: { options?: readonly Option[]; switches?: readonly Switch[] },
): { options: Partial<Record<Option, string>>; switches: Set<Switch>; rest: string[] } {
  const options: Partial<Record<Option, string>> = {};
  const switches = new Set<Switch>();
  const rest: string[] = [];
  for (let at = 0; at < args.length; at++) {
    const word = args[at] as string;
    if ((takes.switches as readonly string[] | undefined)?.includes(word)) {
      switches.add(word as Switch);
    } else if ((takes.options as readonly string[] | undefined)?.includes(word)) {
      const value = args[++at];
      if (value === undefined) throw new UsageError(`${word} needs a value`);
      options[word as Option] = value;
    } else if (word.startsWith('--')) {
      throw new UsageError(`there is no option ${word} here`);
    } else {
      rest.push(word);
    }
  }
  return { options, switches, rest };
}

/** A whole number from 0 up, as an option's value. */
export function count(option: string, value: string): number {
  if (!/^\d+$/.test(value)) throw new UsageError(`${option} needs a whole number, and got ${JSON.stringify(value)}`);
  return Number(value);
}

/** A duration, as an option's value: its seconds. */
export function seconds(option: string, value: string): number {
  const found = quantity(value);
  if (found?.dimension !== 'time') throw new UsageError(`${option} needs a duration such as 30s, and got ${JSON.stringify(value)}`);
  return found.value;
}
