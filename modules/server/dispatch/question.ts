import type { Act, Command } from '../../shared/commands';
import { travelerId } from '../../shared/ids';
import type { Block } from '../../shared/view';
import type { Room } from '../rooms';
import type { Traveler } from '../sessions';
import type { Input } from '../spines';
import type { Action } from './action';

/** The stock commands that answer an open question. */
const words = ['yes', 'no'];

/** The message `answer` as the act it is: the stock command `yes`, or `no`. */
export const answered = ({ yes }: { yes: boolean }): Act => ({ name: yes ? 'yes' : 'no' });

/**
 * The action that answers this traveler's open question, where they have one and the input is `yes` or `no`: it
 * closes the question, and on yes the question's effects apply, as the batch of the answer.
 */
export function answering(room: Room, input: Input): Action | undefined {
  const open = room.asked.get(input.who.name);
  if (open === undefined || !words.includes(input.name)) return undefined;
  const answers = input.name === 'yes' ? [{ label: 'ask.yes', effects: open.yes }] : [];
  return { name: input.name, about: { who: travelerId(input.who.name) }, raised: { name: input.name, who: input.who }, answers, closes: input.who.name };
}

/** `yes` and `no` as commands, while a question is open for this traveler. */
export function answers(room: Room, traveler: Traveler): Command[] {
  return room.asked.has(traveler.name) ? words.map((name) => ({ name, label: name, slots: [] })) : [];
}

/** The block of this traveler's open question. */
export function question(room: Room, traveler: Traveler): Block[] {
  const open = room.asked.get(traveler.name);
  return open === undefined ? [] : [{ kind: 'question', say: open.say }];
}
