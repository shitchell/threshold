import { describe, expect, it } from 'vitest';
import { hall, world, type Reply } from '../../../tests/support/in-process';

/** The four-letter code of the Room a reply shows. */
const codeOf = (reply: Reply) => / ([A-Z]{4}) · here:/.exec(hall(reply))?.[1] ?? '';

interface Heard {
  type: string;
}

/** What a `wait --json` printed: the wire messages its surface was sent while it held, in order. */
const heard = (reply: Reply): Heard[] => reply.lines.filter((line) => line.startsWith('{')).map((line) => JSON.parse(line) as Heard);

/** Whether a message names this traveler. */
const names = (message: Heard | undefined, name: string) => JSON.stringify(message).includes(`"${name}"`);

/** Where the first message of this kind is, among those that pass `test`. */
const first = (messages: Heard[], type: string, test: (message: Heard) => boolean = () => true) => messages.findIndex((message) => message.type === type && test(message));

/**
 * How long a wait of these tests holds at most, and each test with it. None of them waits for that: each wait ends
 * with something that happens in its Room, and what it was sent before that is what is judged.
 */
const BOUND = '30s';
const LIMIT = 60_000;

describe('who comes into a Room or goes from it is shown at once to every surface others hold open there', () => {
  it('a wait held in a Room is sent the view with the newcomer as she enters, though her entry did nothing there: before the next thing that happens, and not only with it', async () => {
    const { threshold, holding } = world({ games: ['hub'], fixtures: ['lobby'] });
    const code = codeOf(await threshold('do', '--as', 'bo', 'enter lobby'));
    const { held } = await holding('wait', '--as', 'bo', '--timeout', BOUND, '--json');
    await threshold('do', '--as', 'ada', `enter ${code}`);
    await threshold('do', '--as', 'ada', 'start');
    const waited = await held;
    const messages = heard(waited);
    const shown = first(messages, 'view', (message) => names(message, 'ada'));

    expect(waited.code).toBe(0);
    expect(names(messages[first(messages, 'view')], 'ada')).toBe(false);
    expect(shown).toBeGreaterThan(first(messages, 'view'));
    expect(shown).toBeLessThan(first(messages, 'event'));
  }, LIMIT);

  it('a wait held in a Room that somebody leaves ends with what their going did and the view without them', async () => {
    const { threshold, holding } = world({ games: ['hub'], fixtures: ['kept'] });
    const code = codeOf(await threshold('do', '--as', 'bo', 'enter kept'));
    await threshold('do', '--as', 'ada', `enter ${code}`);
    expect(hall(await threshold('look', '--as', 'bo'))).toMatch(/here: bo \(you\) · ada$/);
    const { held } = await holding('wait', '--as', 'bo', '--timeout', BOUND);
    await threshold('do', '--as', 'ada', 'leave');
    const waited = await held;

    expect(waited.code).toBe(0);
    expect(waited.lines).toContain('ada waves goodbye.');
    expect(hall(waited)).toMatch(/here: bo \(you\)$/);
  }, LIMIT);

  it('a wait held in the hub is sent the view without who went through a door, before the next thing that happens there', async () => {
    const { threshold, holding } = world({ games: [], fixtures: ['porch', 'kept'] });
    await threshold('look', '--as', 'ada');
    await threshold('look', '--as', 'cy');
    const { held } = await holding('wait', '--as', 'cy', '--timeout', BOUND, '--json');
    await threshold('do', '--as', 'ada', 'enter kept');
    await threshold('look', '--as', 'dee');
    const waited = await held;
    const messages = heard(waited);
    const shown = first(messages, 'view', (message) => !names(message, 'ada'));

    expect(waited.code).toBe(0);
    expect(names(messages[first(messages, 'view')], 'ada')).toBe(true);
    expect(shown).toBeGreaterThan(first(messages, 'view'));
    expect(shown).toBeLessThan(first(messages, 'event', (message) => names(message, 'dee')));
  }, LIMIT);

  it('a wait held in a hub whose Game has no rule for enter is sent the view with who lands there, at first contact and back from a Room: each before the next thing that happens there', async () => {
    const { threshold, holding } = world({ games: [], fixtures: ['kept', 'two-seats'], settings: { hub: 'kept' } });
    await threshold('do', '--as', 'ada', 'enter two-seats');
    await threshold('look', '--as', 'cy');
    const { held } = await holding('wait', '--as', 'cy', '--timeout', BOUND, '--json');
    await threshold('look', '--as', 'dee');
    await threshold('do', '--as', 'ada', 'leave');
    await threshold('do', '--as', 'dee', 'count');
    const waited = await held;
    const messages = heard(waited);
    const views = messages.slice(0, first(messages, 'event')).filter((message) => message.type === 'view');

    expect(waited.code).toBe(0);
    expect(views.map((view) => [names(view, 'dee'), names(view, 'ada')])).toEqual([[false, false], [true, false], [true, true]]);
  }, LIMIT);
});
