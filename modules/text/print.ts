import type { Session } from '../shared/client';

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
  const listed = (commands?.commands ?? []).map((command) => [command.label, ...command.slots.map(({ slot }) => `<${slot}>`)].join(' '));
  return `commands: ${listed.length === 0 ? '—' : listed.join(' · ')}`;
}

/** The words of each kind of refusal the server gives, from what it carries. */
const refusals: Record<string, (reason: Record<string, unknown>) => string> = {
  'no-such-command': () => 'that is not a command here',
  'not-built': () => 'this server cannot do that yet',
  'no-such-door': ({ word, nearest }) => `No Game or Room "${word}" here${nearest === undefined ? '.' : ` — did you mean ${nearest}?`}`,
  sealed: ({ game, code }) => `${game} is sealed: it did not load (${code})`,
  'already-here': () => 'You are in that Room already.',
};

/** Why the server refused, in words. */
export function refusalWords(reason: ({ kind: string; words?: string | undefined } & Record<string, unknown>) | undefined): string {
  if (reason === undefined) return 'refused';
  return reason.words ?? refusals[reason.kind]?.(reason) ?? `refused: ${reason.kind}`;
}
