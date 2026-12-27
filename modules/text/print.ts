import type { Reply, Session } from '../shared/client';
import { list } from '../shared/commands';
import { say, type Viewer } from '../shared/words';

type View = NonNullable<ReturnType<Session['view']>>;
type Commands = NonNullable<ReturnType<Session['commands']>>;
type Block = View['blocks'][number];

/** How each kind of block is laid out as lines, for the traveler named `you`. */
const layouts: Record<string, (block: Block, you: string | undefined) => string[]> = {
  hall: (block, you) => {
    const hall = block as Block & { realm: string; game: string; code: string; here: { name: string }[]; watching: { name: string }[] };
    const names = (travelers: { name: string }[]) => travelers.map(({ name }) => (name === you ? `${name} (you)` : name)).join(' · ');
    const watching = hall.watching.length === 0 ? '' : ` · watching: ${names(hall.watching)}`;
    return [`${hall.realm} · ${hall.game} ${hall.code} · here: ${names(hall.here)}${watching}`];
  },
  status: (block) => [(block as Block & { values: { name: string; value: number | boolean }[] }).values.map(({ name, value }) => `${name} ${value}`).join(' · ')],
};

/** The one line that counts the server's load diagnostics, where it holds any. */
export function noticeLines(diagnostics: number): string[] {
  return diagnostics === 0 ? [] : [`${diagnostics} server notice${diagnostics === 1 ? '' : 's'}`];
}

/** A whole reply: the count of diagnostics, the view, and last the commands possible now. */
export function replyLines(session: Session): string[] {
  return [...noticeLines(session.welcome.diagnostics), ...viewLines(session.view(), session.welcome.traveler?.name), commandsLine(session.commands())];
}

/** The whole view, as lines. */
export function viewLines(view: View | undefined, you: string | undefined): string[] {
  return (view?.blocks ?? []).flatMap((block) => layouts[block.kind]?.(block, you) ?? [`(a ${block.kind} block, which this client cannot print)`]);
}

/** The command list, as the one line that ends a reply. */
export function commandsLine(commands: Commands | undefined): string {
  return `commands: ${list(commands?.commands ?? []) || '—'}`;
}

/** Who a session's lines are worded for: its traveler, by name. */
export function viewerOf(session: Session): Viewer {
  return { units: 'metric', name: session.welcome.traveler?.name };
}

/** One line for each event a request caused that has a line, in the words of its effect: what the Game worded itself, as it worded it. */
export async function eventLines(received: Reply['received'], viewer: Viewer): Promise<string[]> {
  const lines: string[] = [];
  for (const message of received) {
    if (message.type === 'event') lines.push(...(message.words === undefined ? await say('effect', message.kind, message.data, viewer) : [message.words]));
  }
  return lines;
}

/** The words of each kind of refusal the server gives, from what it carries. */
const refusals: Record<string, (reason: Record<string, unknown>) => string> = {
  'no-such-command': () => 'that is not a command here',
  'not-built': () => 'this server cannot do that yet',
  'no-such-door': ({ word, nearest }) => `No Game or Room "${word}" here${nearest === undefined ? '.' : ` — did you mean ${nearest}?`}`,
  sealed: ({ game, code }) => `${game} is sealed: it did not load (${code})`,
  'already-here': () => 'You are in that Room already.',
  'not-now': ({ command }) => `You cannot ${command} now.`,
  'rule-broke': ({ action, message }) => `${action} did not happen: the Game's own rule for it broke (${message}).`,
  'effect-not-built': ({ effect }) => `this server cannot apply the effect ${effect} yet`,
};

/** Why the server refused, in words: the Game's own where it gave any; for an effect that failed, what that effect says. */
export async function refusalWords(reason: ({ kind: string; words?: string | undefined } & Record<string, unknown>) | undefined, viewer: Viewer): Promise<string> {
  if (reason === undefined) return 'refused';
  if (reason.words !== undefined) return reason.words;
  if (reason.kind === 'effect') return (await say('effect', String(reason.effect), reason.data, viewer)).join(' ');
  return refusals[reason.kind]?.(reason) ?? `refused: ${reason.kind}`;
}
