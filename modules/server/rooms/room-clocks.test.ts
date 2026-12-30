import { describe, expect, it } from 'vitest';
import { connect } from '../../shared/client';
import { hall, world, type Reply } from '../../../tests/support/in-process';
import type { Host } from '../spines';

/**
 * These worlds give each Game its real spines with one clock added, started as a spine starts a clock that waits for
 * one traveler: whoever comes in to play has 20s, late by their allowance, and then `bell` is raised about them. The
 * Game `belfry` has a rule for `bell`, which says so to the Room.
 */
const belled = (host: Host): Host => ({
  ...host,
  after: (room, batch) => {
    const { name, who } = batch.action;
    if (name === 'enter' && who !== undefined) room.clocks.start(`bell ${who.name}`, 20_000, { name: 'bell', who }, room.allowance(who));
    return host.after(room, batch);
  },
});

/** The four-letter code of the Room a reply shows. */
const codeOf = (reply: Reply) => / ([A-Z]{4}) · here:/.exec(hall(reply))?.[1] ?? '';

/** The Room's count of units, as `threshold inspect room` prints it. */
const revOf = (reply: Reply) => Number(/ · r(\d+) · /.exec(reply.lines[0] ?? '')?.[1]);

/** What a traveler was told since they last looked: all that `threshold wait --timeout 0s` prints, as one text. */
const backlog = async (threshold: (...args: string[]) => Promise<Reply>, name: string) => (await threshold('wait', '--as', name, '--timeout', '0s')).lines.join('\n');

describe("a Room's clock that runs out", () => {
  it('is one unit of its Room, and everyone in the Room is told what it did: not before its time, and the one whose clock it is and the others alike', async () => {
    const { threshold, clock } = world({ games: ['hub'], fixtures: ['belfry'], spines: belled });
    const told = (name: string) => backlog(threshold, name);
    const code = codeOf(await threshold('do', '--as', 'ada', 'enter belfry'));
    clock.advance(5_000);
    await threshold('do', '--as', 'bo', `enter ${code}`);
    await threshold('do', '--as', 'cy', `enter ${code} watch`);
    clock.advance(24_999);
    await threshold('look', '--as', 'ada');
    const before = revOf(await threshold('inspect', 'room', code));
    expect(await told('bo')).not.toContain('The bell rings for ada.');

    clock.advance(1);
    for (const name of ['ada', 'bo', 'cy']) {
      const heard = await told(name);
      expect(heard).toContain('The bell rings for ada.');
      expect(heard).not.toContain('The bell rings for bo.');
    }
    expect(revOf(await threshold('inspect', 'room', code))).toBe(before + 1);
    expect((await threshold('inspect', 'log', code, '--last', '1')).lines.join('\n')).toMatch(/^r\d+ ada bell → accepted/m);

    clock.advance(5_000);
    expect(await told('ada')).toContain('The bell rings for bo.');
    expect(revOf(await threshold('inspect', 'room', code))).toBe(before + 2);
  });
});

describe('room.allowance: how late a clock starts that waits for one traveler', () => {
  it('textAllowance for a traveler on a text surface, and not at all for one on another: of two who come in together, the bell of 20s rings for the browser at 20s and for the text client textAllowance later', async () => {
    const { threshold, connect: open, clock } = world({ games: ['hub'], fixtures: ['belfry'], spines: belled, settings: { textAllowance: '4s' } });
    const told = () => backlog(threshold, 'ada');
    const bea = await connect(open(), { name: 'bea', surface: { kind: 'browser', role: 'primary' } });
    await bea.request((seq) => ({ type: 'enter', seq, to: 'belfry', as: 'play' }));
    const code = / in ([A-Z]{4}) belfry /.exec((await threshold('inspect', 'traveler', 'bea')).lines[0] ?? '')?.[1] ?? '';
    expect(hall(await threshold('do', '--as', 'ada', `enter ${code}`))).toContain('bea');

    clock.advance(19_999);
    expect(await told()).not.toContain('The bell rings for bea.');
    clock.advance(1);
    const first = await told();
    expect(first).toContain('The bell rings for bea.');
    expect(first).not.toContain('The bell rings for ada.');
    clock.advance(3_999);
    expect(await told()).not.toContain('The bell rings for ada.');
    clock.advance(1);
    expect(await told()).toContain('The bell rings for ada.');
  });

  it('the allowance is 10s where no setting says, and a text traveler has it from first contact: in a hub whose spine starts a clock as they land, the bell of 20s rings at 30s', async () => {
    const { threshold, clock } = world({ games: [], fixtures: ['belfry'], spines: belled, settings: { hub: 'belfry' } });
    const told = () => backlog(threshold, 'ada');
    expect(hall(await threshold('look', '--as', 'ada'))).toContain('belfry');
    clock.advance(29_999);
    expect(await told()).not.toContain('The bell rings for ada.');
    clock.advance(1);
    expect(await told()).toContain('The bell rings for ada.');
  });
});
