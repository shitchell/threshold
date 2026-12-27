import type { Session } from '../shared/client';

type View = NonNullable<ReturnType<Session['view']>>;
type Commands = NonNullable<ReturnType<Session['commands']>>;
type Block = View['blocks'][number];

/** How each kind of block is laid out as lines, for the traveler named `you`. */
const layouts: Record<string, (block: Block, you: string | undefined) => string[]> = {
  hall: (block, you) => {
    const hall = block as Block & { realm: string; code: string; here: { name: string }[] };
    const here = hall.here.map(({ name }) => (name === you ? `${name} (you)` : name));
    return [`${hall.realm} · hub ${hall.code} · here: ${here.join(' · ')}`];
  },
};

/** The whole view, as lines. */
export function viewLines(view: View | undefined, you: string | undefined): string[] {
  return (view?.blocks ?? []).flatMap((block) => layouts[block.kind]?.(block, you) ?? [`(a ${block.kind} block, which this client cannot print)`]);
}

/** The command list, as the one line that ends a reply. */
export function commandsLine(commands: Commands | undefined): string {
  const listed = (commands?.commands ?? []).map((command) => [command.label, ...command.slots.map(({ slot }) => `<${slot}>`)].join(' '));
  return `commands: ${listed.length === 0 ? '—' : listed.join(' · ')}`;
}

const refusals: Record<string, string> = {
  'no-such-command': 'that is not a command here',
  'not-built': 'this server cannot do that yet',
};

/** Why the server refused, in words. */
export function refusalWords(reason: { kind: string; words?: string } | undefined): string {
  if (reason === undefined) return 'refused';
  return reason.words ?? refusals[reason.kind] ?? `refused: ${reason.kind}`;
}
