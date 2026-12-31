import type { Command } from '../../shared/commands';
import { travelerId } from '../../shared/ids';
import type { Block } from '../../shared/view';
import { setting } from '../config';
import type { Action } from '../dispatch/action';
import type { Room } from '../rooms';
import type { Input } from '../spines';
import { heldIn, inventoryOf, mailboxOf, mover, shown, type Mover } from '.';
import { litres } from './settings';

const MS_IN_A_DAY = 86_400_000;

/** The day a time of the server's clock is in, counted from when the clock started. */
export const dayOf = (ms: number): number => Math.floor(ms / MS_IN_A_DAY);

/** How an item changes hands in a Room now: by the library's definitions, the settings as they are at the Room, the Game's answer to `acquire`, and the day it is. */
export function moverOf(room: Room): Mover {
  return mover({
    definitions: room.library,
    capacity: litres(setting(room.node, 'inventoryCapacity')) ?? 0,
    cap: setting(room.node, 'mintPerTravelerPerDay'),
    givesCount: setting(room.node, 'mintCapCounts') === 'take-and-give',
    game: room.game.id,
    day: room.day(),
    acquires: room.game.answers?.acquire.answer === 'inventory',
  });
}

/** The stock commands of what a traveler holds, for anyone who is in a Room: `inventory` and `mailbox` read, and `claim` is there while something waits. */
export function stockCommands(room: Room, name: string): Command[] {
  const waiting = heldIn(room.items, mailboxOf(name)).map((each) => shown(room.library, each));
  return [
    { name: 'inventory', label: 'inventory', slots: [] },
    { name: 'mailbox', label: 'mailbox', slots: [] },
    ...(waiting.length === 0 ? [] : [{ name: 'claim', label: 'claim', slots: [{ slot: 'item' as const, options: waiting.map(({ id, name: called }) => ({ id, name: called })) }] }]),
  ];
}

/** A stock command as the action its unit runs: one effect of the items' own, about its sender. Nothing where the input is none of them. */
export function stockAction(room: Room, input: Input): Action | undefined {
  const who = input.who.name;
  if (!stockCommands(room, who).some((command) => command.name === input.name)) return undefined;
  const effect = input.name === 'claim' ? { effect: 'claim', who, item: input.item ?? '' } : { effect: input.name, who };
  return { name: input.name, about: { who: travelerId(who) }, raised: { name: input.name, who: input.who }, answers: [{ label: `stock.${input.name}`, effects: [effect] }] };
}

/** The inventory block of a traveler's view: what they carry, wherever they are. It is there always, and one who carries nothing has it with no item. */
export function inventoryBlock(room: Room, name: string): Block {
  return { kind: 'inventory', items: heldIn(room.items, inventoryOf(name)).map((each) => shown(room.library, each)) };
}
