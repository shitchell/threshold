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

type Threshold = (...args: string[]) => Promise<Reply>;

/**
 * Starts a `wait` as this traveler, and gives it once its surface is connected: it holds the session's control, so a
 * `look` of the same traveler is then a companion's, whose one command is `takeover`. Between two looks the process
 * is let run whatever else is due, the wait's own start among it.
 */
async function holding(threshold: Threshold, name: string, ...options: string[]): Promise<{ held: Promise<Reply> }> {
  const held = threshold('wait', '--as', name, ...options);
  for (const until = Date.now() + 10_000; Date.now() < until; ) {
    if ((await threshold('look', '--as', name)).lines.at(-1) === 'commands: takeover') return { held };
    await new Promise((resolve) => setImmediate(resolve));
  }
  throw new Error(`the wait of ${name} did not connect within 10 s`);
}

describe('who comes into a Room or goes from it is shown at once to every surface others hold open there', () => {
  it('a wait held in a Room is sent the view with the newcomer as she enters, though her entry did nothing there: before the next thing that happens, and not only with it', async () => {
    const { threshold } = world({ games: ['hub'], fixtures: ['lobby'] });
    const code = codeOf(await threshold('do', '--as', 'bo', 'enter lobby'));
    const { held } = await holding(threshold, 'bo', '--timeout', '5s', '--json');
    await threshold('do', '--as', 'ada', `enter ${code}`);
    await threshold('do', '--as', 'ada', 'start');
    const waited = await held;
    const messages = heard(waited);
    const shown = first(messages, 'view', (message) => names(message, 'ada'));

    expect(waited.code).toBe(0);
    expect(names(messages[first(messages, 'view')], 'ada')).toBe(false);
    expect(shown).toBeGreaterThan(first(messages, 'view'));
    expect(shown).toBeLessThan(first(messages, 'event'));
  });

  it('a wait held in a Room that somebody leaves ends with what their going did and the view without them', async () => {
    const { threshold } = world({ games: ['hub'], fixtures: ['kept'] });
    const code = codeOf(await threshold('do', '--as', 'bo', 'enter kept'));
    await threshold('do', '--as', 'ada', `enter ${code}`);
    expect(hall(await threshold('look', '--as', 'bo'))).toMatch(/here: bo \(you\) · ada$/);
    const { held } = await holding(threshold, 'bo', '--timeout', '5s');
    await threshold('do', '--as', 'ada', 'leave');
    const waited = await held;

    expect(waited.code).toBe(0);
    expect(waited.lines).toContain('ada waves goodbye.');
    expect(hall(waited)).toMatch(/here: bo \(you\)$/);
  });

  it('a wait held in the hub is sent the view without who went through a door, before the next thing that happens there', async () => {
    const { threshold } = world({ games: [], fixtures: ['porch', 'kept'] });
    await threshold('look', '--as', 'ada');
    await threshold('look', '--as', 'cy');
    const { held } = await holding(threshold, 'cy', '--timeout', '5s', '--json');
    await threshold('do', '--as', 'ada', 'enter kept');
    await threshold('look', '--as', 'dee');
    const waited = await held;
    const messages = heard(waited);
    const shown = first(messages, 'view', (message) => !names(message, 'ada'));

    expect(waited.code).toBe(0);
    expect(names(messages[first(messages, 'view')], 'ada')).toBe(true);
    expect(shown).toBeGreaterThan(first(messages, 'view'));
    expect(shown).toBeLessThan(first(messages, 'event', (message) => names(message, 'dee')));
  });

  it('a wait held in a hub with no rule is sent the view with who lands there, at first contact and back from a Room', async () => {
    const { threshold } = world({ games: ['hub'], fixtures: ['two-seats'] });
    await threshold('do', '--as', 'ada', 'enter two-seats');
    await threshold('look', '--as', 'cy');
    const { held } = await holding(threshold, 'cy', '--timeout', '2s', '--json');
    await threshold('look', '--as', 'dee');
    await threshold('do', '--as', 'ada', 'leave');
    const waited = await held;
    const views = heard(waited).filter((message) => message.type === 'view');

    expect(waited.code).toBe(3);
    expect(views.map((view) => [names(view, 'dee'), names(view, 'ada')])).toEqual([[false, false], [true, false], [true, true]]);
  });
});
