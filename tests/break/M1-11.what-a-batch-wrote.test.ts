import { describe, expect, it } from 'vitest';
import { loaded, world, type Reply } from '../support/in-process';

/**
 * Break, M1-11: the second and third Check lines — a refused batch leaves nothing behind, an undone group leaves
 * nothing behind — pushed past what `poke` writes, and then the other side of them: what a batch that applied wrote
 * is what its rule meant. The Games are `tests/break/M1-11/whole` and `tests/break/M1-11/signed`.
 *
 * - `whole`, the action `all`: a value of the actor's, a value of each traveler's, a flag, a spend, the state at two
 *   depths, a mark of `once` and one of `onceEach`, a group inside a group, and, while the state is sealed, a refusal
 *   at the very end. `nest`: a group that applied inside a group that then fails. State shows in the command list:
 *   `through` is listed only while the state says open.
 * - `whole`, the action `tip`: an effect on `c.target`, sent with no pick, so on the thing `nothing` — which the
 *   contract calls harmless. A traveler may take any name, `nothing` too, and a thing is found by its id.
 * - `signed`: its state holds a set, which can be copied, so the loader takes it. `sign` patches a set in its place.
 */

const games = 'tests/break/M1-11';

/** The commands a reply ends with, by name. */
function commands(reply: Reply): string[] {
  const line = reply.lines.at(-1) ?? '';
  return line.slice(line.indexOf('commands:') + 'commands:'.length).split('·').map((each) => each.trim());
}

/** The lines of a reply that tell of a value that moved. */
const moved = (reply: Reply) => reply.lines.filter((line) => line.includes('→'));

/**
 * The status block of a reply, line for line: all that stands under the last line that holds `above` and over the
 * command list. Under a line that tells of a value that moved, the one line that says a spend failed comes first.
 */
const status = (reply: Reply, above: string) => reply.lines.slice(reply.lines.findLastIndex((line) => line.includes(above)) + 1, -1);

describe('a batch that is refused, and a group that is undone, leave nothing behind', () => {
  it('refused at its last effect: no value of anyone, no flag, no spend, no state and no mark of once stays — and unsealed, the same act applies whole', async () => {
    const { threshold } = world({ games: ['hub'], fixtures: await loaded(`${games}/whole`) });
    await threshold('do', '--as', 'ada', 'enter whole');
    await threshold('do', '--as', 'bo', 'enter whole');
    const refused = await threshold('do', '--as', 'ada', 'all');
    const ada = await threshold('look', '--as', 'ada');
    const bo = await threshold('look', '--as', 'bo');
    await threshold('do', '--as', 'ada', 'unseal');
    const applied = await threshold('do', '--as', 'ada', 'all');

    expect(refused.code).toBe(1);
    expect(refused.lines.join('\n')).toContain('Sealed.');
    expect(moved(refused)).toEqual([]);
    expect(status(ada, 'here:')).toEqual(['coins 1', 'armed false', 'inventory: nothing']);
    expect(status(bo, 'here:')).toEqual(['coins 1', 'armed false', 'inventory: nothing']);
    expect(commands(ada)).not.toContain('through');

    expect(applied.code).toBe(0);
    expect(moved(applied)).toEqual(['score 0 → 1', 'score 1 → 11', 'bo: score 0 → 10', 'armed false → true', 'coins 1 → 0', 'score 11 → 111', 'armed true → true']);
    expect(applied.lines).toContain('The first of its kind.');
    expect(applied.lines).toContain('Welcome, ada.');
    expect(commands(applied)).toContain('through');
  });

  it('a group that applied inside a group that then failed is undone with it, its mark of once too — and with the coins to pay, the same act applies both', async () => {
    const { threshold } = world({ games: ['hub'], fixtures: await loaded(`${games}/whole`) });
    await threshold('do', '--as', 'ada', 'enter whole');
    const undone = await threshold('do', '--as', 'ada', 'nest');
    await threshold('do', '--as', 'ada', 'earn');
    const paid = await threshold('do', '--as', 'ada', 'nest');

    expect(undone.code).toBe(0);
    expect(moved(undone)).toEqual(['score 0 → 1']);
    expect(undone.lines).not.toContain('Inside.');
    expect(status(undone, '→')).toEqual([expect.any(String), 'coins 1', 'armed false', 'score 1']);
    expect(commands(undone)).not.toContain('through');

    expect(paid.code).toBe(0);
    expect(moved(paid)).toEqual(['score 1 → 2', 'score 2 → 102', 'coins 2 → 0']);
    expect(paid.lines).toContain('Inside.');
    expect(commands(paid)).toContain('through');
  });
});

describe('what a batch that applied wrote is what its rule meant', () => {
  it('an effect on nobody changes nobody: with a traveler named nothing in the Room, an act sent with no pick moves no value', async () => {
    const { threshold } = world({ games: ['hub'], fixtures: await loaded(`${games}/whole`) });
    await threshold('do', '--as', 'ada', 'enter whole');
    await threshold('do', '--as', 'nothing', 'enter whole');
    const tipped = await threshold('do', '--as', 'ada', 'tip');
    const named = await threshold('look', '--as', 'nothing');

    expect(tipped.code).toBe(0);
    expect(tipped.lines).toContain('A tip.');
    expect(moved(tipped)).toEqual([]);
    expect(named.lines.join('\n')).not.toContain('score');
  });

  it('a patch that puts a set where the state holds a set leaves a set there, or is refused with its reason', async () => {
    const { threshold } = world({ games: ['hub'], fixtures: await loaded(`${games}/signed`) });
    await threshold('do', '--as', 'ada', 'enter signed');
    const signed = await threshold('do', '--as', 'ada', 'sign');
    const again = await threshold('do', '--as', 'ada', 'sign');

    const shown = (reply: Reply) => (reply.code === 1 ? 'refused' : commands(reply).includes('signed') ? 'signed is listed' : `exit code ${reply.code}, and signed is not listed: ${reply.lines.at(0)}`);
    expect(['refused', 'signed is listed']).toContain(shown(signed));
    expect(['refused', 'signed is listed']).toContain(shown(again));
    expect(shown(again)).toBe(shown(signed));
  });
});
