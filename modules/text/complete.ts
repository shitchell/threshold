import type { Command } from '../shared/commands';

const words = (text: string) => text.split(/\s+/).filter((word) => word !== '');

/**
 * What Tab offers for a line typed so far: the words its last word could become, and that last word. A command is
 * completed word by word, and after it each slot from the options it lists, by their ids.
 */
export function complete(typed: string, commands: Command[]): [string[], string] {
  const partial = /\S*$/.exec(typed)?.[0] ?? '';
  const before = words(typed.slice(0, typed.length - partial.length).toLowerCase());
  const offered = new Set<string>();
  for (const command of commands) {
    const label = words(command.label);
    if (!label.every((word, at) => at >= before.length || word.toLowerCase() === before[at])) continue;
    const next = label[before.length];
    if (next !== undefined) offered.add(next);
    else for (const option of command.slots[before.length - label.length]?.options ?? []) offered.add(option.id);
  }
  return [[...offered].filter((word) => word.toLowerCase().startsWith(partial.toLowerCase())), partial];
}
