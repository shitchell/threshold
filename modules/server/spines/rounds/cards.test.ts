import { describe, expect, it } from 'vitest';
import { loaded, world } from '../../../../tests/support/in-process';

/** Trivia on the real server through the real text client: ada and one more traveler, of this name, in one Room that has started. */
async function started(name: string) {
  const { threshold } = world({ games: ['hub', 'trivia'] });
  const as = (who: string) => (typed: string) => threshold('do', '--as', who, typed);
  const code = / lobby ([A-Z]{4}) /.exec((await as('ada')('enter trivia')).lines.join('\n'))?.[1] ?? '';
  await as(name)(`enter ${code}`);
  await as('ada')('start');
  return { ada: as('ada'), other: as(name) };
}

describe('a card and a traveler are never one thing of a Room', () => {
  it.each(['A', 'B', 'C', 'D'])('a traveler called %s, as a card of the poll is lettered, picks, pays and is paid as anybody is', async (name) => {
    const { other } = await started(name);

    const { lines } = await other('guess b');

    expect(lines).toContain('You pick B. Right.');
    expect(lines).toContain('guesses 1 → 0');
    expect(lines).toContain('score 0 → 20');
  });

  it('the card a traveler is called as is still there for the others to pick, and is right for them', async () => {
    const { ada, other } = await started('B');
    await other('guess a');

    const { lines } = await ada('guess b');

    expect(lines).toContain('You pick B. Right.');
    expect(lines).toContain('REVEAL  B Saturn · ada B right +20 · B A');
  });
});

describe('a word typed with @, the mark of a traveler, where a card is picked', () => {
  it('names no card, and what is printed of it — the refusal, and the line of the log — is the word as it was typed: the id of the thing a traveler is, is in no line', async () => {
    const { threshold } = world({ games: ['hub', 'trivia'] });
    const as = (who: string) => (typed: string) => threshold('do', '--as', who, typed);
    const code = / lobby ([A-Z]{4}) /.exec((await as('A')('enter trivia')).lines.join('\n'))?.[1] ?? '';
    await as('B')(`enter ${code}`);
    await as('A')('start');

    const refused = await as('B')('guess @B');
    const log = (await threshold('inspect', 'log', code, '--failed')).lines.join('\n');

    expect(refused.code).toBe(1);
    expect(refused.lines.join('\n')).toContain('card @B');
    expect(log).toContain('pick B @B');
    expect(`${refused.lines.join('\n')}${log}`).not.toContain('\u001f');
  });
});

describe('a table of `on`, where the thing an action happened to is a card', () => {
  it('is read by the id of the card, its letter, and then by its kind — beside a traveler called as a card is lettered', async () => {
    const { threshold } = world({ games: ['hub'], fixtures: await loaded('round-cards') });
    const as = (who: string) => (typed: string) => threshold('do', '--as', who, typed);
    const code = / lobby ([A-Z]{4}) /.exec((await as('ada')('enter round-cards')).lines.join('\n'))?.[1] ?? '';
    await as('B')(`enter ${code}`);
    await as('ada')('start');

    const { lines } = await as('B')('guess b');

    expect(lines.indexOf('the card B shakes')).toBeGreaterThanOrEqual(0);
    expect(lines.indexOf('a card stays shut')).toBeGreaterThan(lines.indexOf('the card B shakes'));
    const other = (await as('ada')('guess a')).lines;
    expect(other).toContain('a card stays shut');
    expect(other).not.toContain('the card B shakes');
  });
});
