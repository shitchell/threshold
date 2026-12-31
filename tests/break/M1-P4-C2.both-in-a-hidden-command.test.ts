import { describe, expect, it } from 'vitest';
import type { Session } from '../../modules/shared/client';
import type { Option } from '../../modules/shared/commands';
import { travelerId } from '../../modules/shared/ids';
import { messages, type ClientMessage } from '../../modules/shared/wire';
import { typed } from '../../modules/text/send';

/**
 * Break, M1-P4-C2: "where one typed word names both a traveler and a thing that the verb could take, a setting
 * decides … its default is that the reply refuses the word and says how to name each" — tried in a command the list
 * holds as hidden. The text client still sends a hidden command, "why it is refused is the server's to say"
 * (`modules/text/send.ts`), so such a command is one the verb could be typed for; the chunk's own test holds a word
 * that names both in a hidden command where the setting says the thing or the traveler is meant, and not where it
 * says neither is, which is the default.
 *
 * No verb of M1 has a slot that holds a traveler and another thing, so no server sends such a list. Here the text
 * client's `typed` — what `threshold do` runs for each command — is given one by a session that holds a list and
 * keeps what is sent; what is asserted is the line the text client prints and the message it sends.
 */
const ada: Option = { id: travelerId('ada'), name: 'ada' };
const statue: Option = { id: 'ada' };
const target = [{ slot: 'target', options: [ada, statue] }];

/** One typed line of the traveler bo, whose surface was sent a list with `poke` listed and `prod` hidden, each taking the traveler ada or the thing ada: the refusal the text client prints, and what it sent. */
async function line(text: string, wordNamingBoth: string): Promise<{ printed: string | undefined; sent: ClientMessage[] }> {
  const sent: ClientMessage[] = [];
  const list = messages.commands.parse({
    type: 'commands',
    rev: 1,
    wordNamingBoth,
    commands: [{ name: 'poke', label: 'poke', slots: target }],
    hidden: [{ name: 'prod', label: 'prod', slots: target, reason: { kind: 'not-now' } }],
  });
  const session = {
    commands: () => list,
    request: (make: (seq: number) => ClientMessage) => {
      sent.push(make(1));
      return Promise.resolve({ done: { type: 'done', seq: 1, accepted: true }, received: [] });
    },
  } as unknown as Session;
  const { refusal } = await typed({ session, viewer: { units: 'metric', name: 'bo' } }, text);
  return { printed: refusal, sent };
}

describe('a word that names both a traveler and a thing, typed for a command the list holds as hidden', () => {
  it('in a listed command is refused by default, and the line says how to type each', async () => {
    const { printed, sent } = await line('poke ada', 'refused');
    expect(printed).toContain('@ada');
    expect(printed).toContain('%ada');
    expect(sent).toEqual([]);
  });

  it('is sent where the word is typed apart or the setting says which is meant: a hidden command is a command', async () => {
    expect((await line('prod @ada', 'refused')).sent).toEqual([{ type: 'act', seq: 1, name: 'prod', target: travelerId('ada') }]);
    expect((await line('prod %ada', 'refused')).sent).toEqual([{ type: 'act', seq: 1, name: 'prod', target: 'ada' }]);
    expect((await line('prod ada', 'thing')).sent).toEqual([{ type: 'act', seq: 1, name: 'prod', target: 'ada' }]);
    expect((await line('prod ada', 'traveler')).sent).toEqual([{ type: 'act', seq: 1, name: 'prod', target: travelerId('ada') }]);
  });

  it('is refused by default there too, and the line says how to type each — not that there is no such command', async () => {
    const { printed, sent } = await line('prod ada', 'refused');
    expect(sent).toEqual([]);
    expect(printed).toContain('@ada');
    expect(printed).toContain('%ada');
    expect(printed).not.toContain('No command');
  });
});
