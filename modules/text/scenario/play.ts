import { list, match, type Both, type Command } from '../../shared/commands';
import type { Answered, Question } from '../dev';
import { printable } from '../printable';
import { compare, holds, members, printedAs } from './judge';
import type { Which } from './held';
import type { Assertion, Scenario, Step } from './parse';

/** What one call of the text client gave: its exit code, and every line of it as it was sent — what a terminal is given of a line is `printable`, and a play judges none of that. */
export interface Reply {
  code: number | null;
  lines: string[];
}

/** The command list of a surface the play holds open, as the server sent it last: what that surface is offered now, and how that list says a word that names both a traveler and a thing is taken — nothing, where no list was sent. */
export interface Offered {
  offered: Command[];
  both?: Both;
}

/** What a scenario is played through: the text client, one call a line; the dev channel; and the server's own start. */
export interface Driver {
  /** One call of the text client, `threshold <args>`, run to its end. */
  client(...args: string[]): Promise<Reply>;
  /** One line sent from a surface the play holds open to its end: a companion of a traveler's session, or a stage of a Room. It is opened at its first use. */
  held(which: Which, line: string): Promise<Reply & Offered>;
  /** One question to the dev channel of the server. */
  ask(question: Question): Promise<Answered>;
  /** Stops the server and starts it again on the same store: what it says it was started with. */
  restart(): Promise<string[]>;
  /** The play is over. */
  end(): Promise<void>;
}

/** How a scenario went, as far as it was played. */
export interface Played {
  steps: number;
  asserts: number;
  /** Each step as it is written, under it what was printed for it, and each assertion with how it ended. */
  transcript: string[];
  /** For each line of the transcript, the line of the file it comes of. */
  from: number[];
  /** How many lines each command printed. */
  printed: number[];
  /** Each line that did not go as written, in the order of the file, and what happened in its place. */
  failures: { line: number; what: string }[];
  /** The line the play ended at before the last it was to play — one that sends and was not answered as written, or one whose read could not be made — and how many lines it was to play after that one. */
  stopped?: { line: number; left: number };
}

/** A line did not go as it is written. */
class Failed extends Error {
  constructor(
    readonly line: number,
    what: string,
  ) {
    super(what);
  }
}

/** A line that reads could not be read at all: the call that reads for it did not end as such a call ends, and nothing says the next would. */
class Unread extends Failed {}

/** The most lines quoted in the one line that says why a file failed: the transcript holds them all. */
const QUOTED = 4;

const quoted = (lines: string[]): string =>
  lines.length === 0 ? 'nothing' : `${lines.slice(0, QUOTED).map((line) => JSON.stringify(line)).join(' · ')}${lines.length > QUOTED ? ` … and ${lines.length - QUOTED} more` : ''}`;

/**
 * Why a file fails for what `who` was shown, whatever it asserts: a line of it holds a control character. No terminal
 * shows one, so nobody is to be shown one — the id of a traveler's thing begins with one. Nothing, where no line does.
 */
function unshowable(who: string, lines: string[]): string | undefined {
  const holding = lines.filter((line) => printable(line) !== line);
  return holding.length === 0 ? undefined : `${who} was shown a control character, which no terminal shows: ${quoted(holding)}`;
}

/** How a `wait --timeout 0s` ends: 0 where the backlog held an event, 3 where it held none. */
const WAITED: (number | null)[] = [0, 3];

/** The command list among the wire messages `look --json` printed. */
function commandsAmong(lines: string[]): Offered {
  for (const line of [...lines].reverse()) {
    try {
      const message = JSON.parse(line) as { type?: string; commands?: Command[]; wordNamingBoth?: Both };
      if (message.type === 'commands' && message.commands !== undefined) return { offered: message.commands, ...(message.wordNamingBoth !== undefined && { both: message.wordNamingBoth }) };
    } catch {
      continue;
    }
  }
  return { offered: [] };
}

/** A traveler as the dev channel answers `traveler`. */
type TravelerTruth = Record<string, unknown> & { room: { code: string }; scopes: { code: string; values: Record<string, unknown> }[] };

/**
 * Plays a scenario, one line after another, each to its end before the next — every command is one call of the text
 * client's `do` — as far as the line `until`. A line that only reads and does not hold is a failure, and the play goes
 * on: what the file wrote above the next line still stands. A line that sends and was not answered as it is written
 * ends the play there: nothing after it meets what the file wrote. So does a line whose read could not be made: a
 * server that is silent costs one deadline, and not one a line. A step whose sender was shown a control character
 * is a failure whatever is asserted under it, and each assertion under it is still judged, on the lines as they were sent.
 */
export async function play(scenario: Scenario, driver: Driver, until = Infinity): Promise<Played> {
  const played: Played = { steps: 0, asserts: 0, transcript: [], from: [], printed: [], failures: [] };
  const write = (line: number, lines: string[]) => {
    played.transcript.push(...lines);
    played.from.push(...lines.map(() => line));
  };
  /** The traveler whose command was sent last: `room.` reads their Room. */
  let sender: string | undefined;

  const told = async (question: Question): Promise<Record<string, unknown> | undefined> => {
    const answered = await driver.ask(question);
    return 'truth' in answered ? answered.truth.data : undefined;
  };

  /** What the server holds under `ada.score`, `ada.room` (the code of her Room) or `room.game` (of the Room of the last sender). */
  const truth = async (subject: string): Promise<{ value: unknown } | { missing: string }> => {
    const [who = '', ...path] = subject.split('.');
    const key = path.join('.');
    const name = who === 'room' ? sender : who;
    if (name === undefined) return { missing: 'no traveler has sent a command yet, so room. names no Room' };
    const traveler = (await told({ ask: 'traveler', name })) as TravelerTruth | undefined;
    if (traveler === undefined) return { missing: `the server holds no traveler ${name}` };
    if (who === 'room') {
      const room = await told({ ask: 'room', code: traveler.room.code });
      return room !== undefined && key in room ? { value: room[key] } : { missing: `the server holds no ${key} for the Room of ${name}` };
    }
    if (key === 'room') return { value: traveler.room.code };
    const here = traveler.scopes.find((scope) => scope.code === traveler.room.code)?.values ?? {};
    if (key in here) return { value: here[key] };
    return key in traveler ? { value: traveler[key] } : { missing: `the server holds no ${key} for ${name}` };
  };

  /** A line with each `{ada.room}` in it replaced by what the server holds under that. */
  const filled = async (text: string, line: number, whole: string): Promise<string> => {
    let now = text;
    for (const [braces, subject = ''] of text.matchAll(/\{([A-Za-z0-9][A-Za-z0-9_-]*\.[A-Za-z0-9_.-]+)\}/g)) {
      const found = await truth(subject);
      if ('missing' in found) throw new Failed(line, `${whole}   ${braces}: ${found.missing}`);
      now = now.replace(braces, printedAs(found.value));
    }
    return now;
  };

  /** Does the step: what was printed for it, and where it was sent from a surface the play holds, the command list of that surface. */
  const done = async (step: Step): Promise<Pick<Reply, 'lines'> & Partial<Offered>> => {
    if (step.kind === 'restart') return { lines: await driver.restart() };
    if (step.kind === 'advance') {
      const reply = await driver.client('advance', step.by);
      write(step.line, reply.lines.map((line) => `  | ${line}`));
      if (reply.code !== 0) throw new Failed(step.line, `${step.text}   the clock did not move: ${quoted(reply.lines.slice(-1))}`);
      return reply;
    }
    const line = await filled(step.command, step.line, step.text);
    let reply: Reply & Partial<Offered>;
    if (step.surface === 'stage') {
      const room = sender === undefined ? { missing: 'no traveler has sent a command yet, so there is no Room for a stage to show' } : await truth(`${sender}.room`);
      if ('missing' in room) throw new Failed(step.line, `${step.text}   ${room.missing}`);
      reply = await driver.held({ stage: String(room.value) }, line);
    } else {
      sender = step.name;
      reply = step.surface === 'companion' ? await driver.held({ companion: step.name }, line) : await driver.client('do', '--as', step.name, line);
    }
    played.printed.push(reply.lines.length);
    write(step.line, reply.lines.map((line) => `  | ${line}`));
    if (reply.code !== (step.accepted ? 0 : 1)) {
      const ended = reply.code === 0 ? 'was accepted' : reply.code === 1 ? 'was refused' : 'could not be sent';
      throw new Failed(step.line, `${step.text}   ${ended}: ${quoted(reply.lines.slice(-1))}`);
    }
    return reply;
  };

  /** Every line of the file that a play makes: each step, and each assertion under it. */
  const toPlay = scenario.steps.flatMap((step) => [step.line, ...step.asserts.map((assertion) => assertion.line)]);
  const endedAt = (line: number): NonNullable<Played['stopped']> => ({ line, left: toPlay.filter((each) => each > line && each <= until).length });

  for (const step of scenario.steps) {
    if (step.line > until) break;
    played.steps += 1;
    write(step.line, [step.text]);
    let sent: Awaited<ReturnType<typeof done>>;
    try {
      sent = await done(step);
    } catch (error) {
      if (!(error instanceof Failed)) throw error;
      played.failures.push({ line: error.line, what: error.message });
      played.stopped = endedAt(step.line);
      break;
    }
    const shown = sent.lines;
    if (step.kind === 'restart') write(step.line, shown.map((line) => `  | ${line}`));
    /** What each other traveler would be shown next, read once a step: reading it consumes their backlog. */
    const next = new Map<string, string[]>();
    /** The command list of the sender. A surface the play holds was sent its own; a traveler's call has ended, so a `look` of theirs reads it, once a step. */
    let { offered, both } = sent;
    const control = step.kind === 'command' ? unshowable(step.surface === 'companion' ? `${step.name}:companion` : step.name, shown) : undefined;

    /**
     * Reads what `to` would be shown next, or says why it is not read: the server holds no such traveler — the call
     * that reads would make one, who was shown nothing. A call that did not end as a `wait` ends read nothing.
     */
    const unread = async (to: string, { line, text }: Assertion): Promise<string | undefined> => {
      if (next.has(to)) return undefined;
      if ((await told({ ask: 'traveler', name: to })) === undefined) {
        return `but the server holds no traveler ${to}: a line that reads what a traveler would be shown next makes none — ${to} sends a command first`;
      }
      const reply = await driver.client('wait', '--as', to, '--timeout', '0s');
      write(line, reply.lines.map((each) => `  ${to} | ${each}`));
      if (!WAITED.includes(reply.code)) throw new Unread(line, `${text}   but what ${to} would be shown next could not be read: ${quoted(reply.lines.slice(-1))}`);
      next.set(to, reply.lines);
      return undefined;
    };

    /** Why the assertion does not hold, where it does not. */
    const broken = async (assertion: Assertion): Promise<string | undefined> => {
      const { line, text } = assertion;
      if (assertion.kind === 'shown') {
        const { to } = assertion;
        let lines = shown;
        if (to !== undefined) {
          const why = (await unread(to, assertion)) ?? unshowable(to, next.get(to) ?? []);
          if (why !== undefined) return why;
          lines = next.get(to) ?? [];
        }
        const words = await filled(assertion.words, line, text);
        if (holds(lines, assertion.sign, words)) return undefined;
        const whom = to ?? (step.kind === 'command' ? step.name : 'the caller');
        return `but ${whom} was shown: ${quoted(assertion.sign === '-' ? lines.filter((each) => each.includes(words)) : lines)}`;
      }
      if (assertion.kind === 'truth') {
        const found = await truth(assertion.subject);
        if ('missing' in found) return `but ${found.missing}`;
        if (compare(found.value, assertion.operator, await filled(assertion.expected, line, text))) return undefined;
        const held = `but the server holds ${assertion.subject} = ${printedAs(found.value)}`;
        const asked = assertion.operator === 'has' || assertion.operator === 'lacks';
        return asked && members(found.value) === undefined ? `${held}, which is no list and no record: has and lacks read what one of those has` : held;
      }
      const name = step.kind === 'command' ? step.name : '';
      if (offered === undefined) {
        const reply = await driver.client('look', '--as', name, '--json');
        if (reply.code !== 0) throw new Unread(line, `${text}   but the command list of ${name} could not be read: ${quoted(reply.lines.slice(-1))}`);
        ({ offered, both } = commandsAmong(reply.lines));
      }
      const can = 'act' in match(await filled(assertion.command, line, text), offered, both);
      const whose = step.kind === 'command' && step.surface === 'companion' ? `${name}:companion` : name;
      return can === (assertion.kind === 'can') ? undefined : `but ${whose} can: ${list(offered) || 'nothing'}`;
    };

    /** The assertion as a failure says it, with why it does not hold — also where a `{ada.room}` in it names nothing the server holds, and where its read could not be made. */
    const unheld = async (assertion: Assertion): Promise<{ what?: string; unread?: true }> => {
      try {
        const why = await broken(assertion);
        return why === undefined ? {} : { what: `${assertion.text}   ${why}` };
      } catch (error) {
        if (!(error instanceof Failed)) throw error;
        return { what: error.message, ...(error instanceof Unread && { unread: true as const }) };
      }
    };

    if (control !== undefined) played.failures.push({ line: step.line, what: `${step.text}   ${control}` });
    for (const assertion of step.asserts) {
      if (assertion.line > until) break;
      played.asserts += 1;
      const { what, unread } = await unheld(assertion);
      write(assertion.line, [`  ${what === undefined ? 'ok  ' : 'FAIL'} ${assertion.text}`]);
      if (what !== undefined) played.failures.push({ line: assertion.line, what });
      if (unread) played.stopped = endedAt(assertion.line);
      if (played.stopped !== undefined) break;
    }
    if (played.stopped !== undefined) break;
  }
  return played;
}
