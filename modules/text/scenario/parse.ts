/** How a line that reads what was shown is to hold: some line contains the text, no line does, some line matches. */
export type Sign = '+' | '-' | '~';

/** How an `@` line compares what the server holds with what it writes. */
export type Operator = '=' | '!=' | '>' | '<' | 'has' | 'lacks';

interface Written {
  /** Its line in the file, counted from 1. */
  line: number;
  /** The line as it is written, without its indent and its note, each `\#` in it as the `#` it writes. */
  text: string;
}

/** One assertion: what a traveler was shown, what their command list offers, or what the server holds. */
export type Assertion = Written &
  (
    | { kind: 'shown'; /** Whose next reply is read, where it is not what the line above printed. */ to?: string; sign: Sign; words: string }
    | { kind: 'can' | 'cannot'; command: string }
    | { kind: 'truth'; subject: string; operator: Operator; expected: string }
  );

/** One step: a command a traveler sends and how it must end, the clock moved on, or the server stopped and started. */
export type Step = Written & { asserts: Assertion[] } & (
    | { kind: 'command'; name: string; /** The surface it is sent from, where that is not the traveler's own: a companion of their session, or a stage of the Room of the last sender. */ surface?: 'companion' | 'stage'; accepted: boolean; command: string }
    | { kind: 'advance'; by: string }
    | { kind: 'restart' }
  );

export interface Scenario {
  seed: number;
  /** The units the surface of each name asks for, where the file says: `units bo imperial`. A name it does not give asks for none. */
  units: Record<string, 'metric' | 'imperial'>;
  /** The Games that load, where the file names them; otherwise all of `games/`. */
  games?: string[];
  /** Each server setting the file sets, as it is written. */
  set: Record<string, string>;
  /** Also through real processes over a real socket, with the same transcript. */
  ws: boolean;
  steps: Step[];
  /** How many assertions the file holds. */
  asserts: number;
  /** The line of the last `games` header and of the last `set` header: where a server that does not start is reported. */
  at: { games: number; set: number };
}

/** A file that cannot be read as a scenario: the line that stops it, and why. */
export interface Unread {
  refused: string;
  line: number;
}

const NAME = '[A-Za-z0-9][A-Za-z0-9_-]*';
const command = new RegExp(`^(${NAME})(?::(${NAME}))?([>!])\\s*(\\S.*)$`);
const shown = new RegExp(`^(?:(${NAME})\\s+)?([+~-])\\s+(\\S.*)$`);
const truth = /^@\s*(\S+)\s+(!=|=|>|<|has|lacks)\s+(\S.*)$/;
const offered = /^(can|cannot)\s+(\S.*)$/;
const setting = /^set\s+([^=\s]+)=(.*)$/;

const KINDS =
  'a header is seed 7, games a b, set name=value, units bo imperial or ws, before the first command; a step is "name> command" (it must be accepted), "name! command" (it must be refused), "name:companion> command" or "name:companion! command" (sent from a companion surface of the session of that traveler), "stage! command" (sent from a stage of the Room of the last sender), advance 20s or restart; an assertion stands under a step: + text, - text, ~ regex, name + text, can <command>, cannot <command>, @ name.value = 2 (also != > < has lacks); a # that starts a line or follows a space starts a note, and \\# writes a #';

/** One line as an assertion, where it is one. */
function assertion(text: string, line: number): Assertion | Unread | undefined {
  const [, verb, words] = offered.exec(text) ?? [];
  if ((verb === 'can' || verb === 'cannot') && words !== undefined) return { line, text, kind: verb, command: words };

  const [, subject, operator, expected] = truth.exec(text) ?? [];
  if (subject !== undefined && operator !== undefined && expected !== undefined) return { line, text, kind: 'truth', subject, operator: operator as Operator, expected };

  const [, to, sign, said] = shown.exec(text) ?? [];
  if (sign === undefined || said === undefined) return undefined;
  if (sign === '~') {
    try {
      new RegExp(said);
    } catch (error) {
      return { line, refused: `${JSON.stringify(text)}: what follows ~ is not a regular expression (${(error as Error).message})` };
    }
  }
  return { line, text, kind: 'shown', ...(to === undefined ? {} : { to }), sign: sign as Sign, words: said };
}

/**
 * Reads a scenario file: plain lines, the header first, then each step with the assertions under it. A `#` that starts
 * a line or follows a space starts a note, which is left out; so is an empty line. `\#` writes a `#` that starts none.
 */
export function parse(text: string): Scenario | Unread {
  const scenario: Scenario = { seed: 1, units: {}, set: {}, ws: false, steps: [], asserts: 0, at: { games: 1, set: 1 } };

  for (const [index, raw] of text.split('\n').entries()) {
    const line = index + 1;
    const written = raw.replace(/(^|\s)#.*$/, '').trim().replaceAll('\\#', '#');
    if (written === '') continue;
    const step = scenario.steps.at(-1);
    const [word = '', ...rest] = written.split(/\s+/);

    const asserted = assertion(written, line);
    if (asserted !== undefined) {
      if ('refused' in asserted) return asserted;
      if (step === undefined) return { line, refused: `an assertion stands under a command, and there is none above ${JSON.stringify(written)}` };
      if ((asserted.kind === 'can' || asserted.kind === 'cannot') && step.kind !== 'command') {
        return { line, refused: `${JSON.stringify(written)} reads a traveler's command list, and the step above it is no traveler's command` };
      }
      step.asserts.push(asserted);
      scenario.asserts += 1;
      continue;
    }

    const [, name, suffix, mark, sent] = command.exec(written) ?? [];
    if (name !== undefined && sent !== undefined) {
      if (suffix !== undefined && (suffix !== 'companion' || name === 'stage')) {
        return { line, refused: `${JSON.stringify(`${name}:${suffix}`)} names no surface: beside a traveler's own, a line is sent from name:companion, a companion surface of that traveler's session, or from stage, which belongs to no session` };
      }
      if (name === 'stage' && mark === '>') {
        return { line, refused: `a stage controls nothing, so nothing it sends is accepted: write stage! ${sent} · stage is no traveler's name in a scenario file` };
      }
      const surface = name === 'stage' ? 'stage' : suffix === 'companion' ? 'companion' : undefined;
      scenario.steps.push({ line, text: written, asserts: [], kind: 'command', name, ...(surface === undefined ? {} : { surface }), accepted: mark === '>', command: sent });
    } else if (word === 'advance' && rest.length === 1) {
      scenario.steps.push({ line, text: written, asserts: [], kind: 'advance', by: rest[0] ?? '' });
    } else if (written === 'restart') {
      scenario.steps.push({ line, text: written, asserts: [], kind: 'restart' });
    } else if (step === undefined && word === 'seed' && rest.length === 1 && /^\d+$/.test(rest[0] ?? '')) {
      scenario.seed = Number(rest[0]);
    } else if (step === undefined && word === 'games' && rest.length > 0) {
      scenario.games = [...(scenario.games ?? []), ...rest];
      scenario.at.games = line;
    } else if (step === undefined && setting.test(written)) {
      const [, set = '', value = ''] = setting.exec(written) ?? [];
      scenario.set[set] = value;
      scenario.at.set = line;
    } else if (step === undefined && word === 'units' && rest.length === 2 && (rest[1] === 'metric' || rest[1] === 'imperial')) {
      scenario.units[rest[0] ?? ''] = rest[1];
    } else if (step === undefined && written === 'ws') {
      scenario.ws = true;
    } else {
      return { line, refused: `not a line of a scenario file: ${JSON.stringify(written)} · ${KINDS}` };
    }
  }
  return scenario;
}
