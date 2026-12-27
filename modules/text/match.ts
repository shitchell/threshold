import type { Session } from '../shared/client';

type Command = NonNullable<ReturnType<Session['commands']>>['commands'][number];

/** What an `act` carries besides its `seq`. */
export interface Chosen {
  name: string;
  item?: string;
  target?: string;
  choice?: string;
  text?: string;
}

/** Matches a typed line against the commands possible now: its first word is a command's name, and each word after fills the next slot. */
export function match(line: string, commands: Command[]): Chosen | { refused: string } {
  const [name = '', ...words] = line.trim().split(/\s+/);
  const command = commands.find((listed) => listed.name === name);
  if (command === undefined) return { refused: `no command ${JSON.stringify(name)} here` };

  const extra = words[command.slots.length];
  if (extra !== undefined) return { refused: `${name} takes ${command.slots.length === 0 ? 'no word after it' : `${command.slots.length} after it`}: ${JSON.stringify(extra)} is one too many` };
  const chosen: Chosen = { name };
  for (const [at, { slot }] of command.slots.entries()) {
    const word = words[at];
    if (word === undefined) return { refused: `${name} needs a ${slot}` };
    chosen[slot] = word;
  }
  return chosen;
}
