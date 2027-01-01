import { describe, expect, it } from 'vitest';
import { loaded, world } from '../../../tests/support/in-process';

const fixtures = await loaded('armoury', 'hearth', 'spa', 'refuser');

/** The door card of a Game as the real text client prints it for a traveler in the hub of the real server. */
describe('the door card, read through the text client', () => {
  const served = () => world({ games: ['hub', 'trivia', 'trivia-hearts'], fixtures });
  const door = async (threshold: ReturnType<typeof world>['threshold'], name: string, to: string) => (await threshold('do', '--as', name, `door ${to}`)).lines;
  const lineOf = (lines: string[], word: string) => lines.find((line) => line.trimStart().startsWith(word)) ?? '';

  it('says that health does not matter where vitality is na, and names no ceiling', async () => {
    const lines = await door(served().threshold, 'ada', 'trivia');
    expect(lines.join('\n')).toContain('Health does not matter here');
    expect(lines.join('\n')).not.toContain('borrowed');
  });

  it('says that health is borrowed, and its ceiling, where a Game writes a ceiling and its Room is not kept forever', async () => {
    const lines = (await door(served().threshold, 'ada', 'trivia-hearts')).join('\n');
    expect(lines).toMatch(/Health matters here: 3 at most, borrowed/);
    expect(lines).not.toContain('real');
  });

  it('says that health is real where the Room is kept forever', async () => {
    expect((await door(served().threshold, 'ada', 'hearth')).join('\n')).toMatch(/Health matters here: 100 at most, real/);
  });

  it('lists a condition the Game honours with what a tick of it confers there, and none where the Game refuses it', async () => {
    const { threshold } = served();
    expect(lineOf(await door(threshold, 'ada', 'spa'), 'honours')).toMatch(/honours poisoned.*damage 2/);
    expect((await door(threshold, 'ada', 'refuser')).join('\n')).not.toContain('poisoned');
    expect((await door(threshold, 'ada', 'trivia')).join('\n')).not.toContain('honours');
  });

  it('says for each item its traveler carries what a use of it means behind this door, and for one who carries nothing says of no item', async () => {
    const { threshold } = served();
    expect((await threshold('do', '--as', 'ada', 'enter armoury', 'grab apple', 'grab pistol', 'leave')).code).toBe(0);
    const trivia = await door(threshold, 'ada', 'trivia');
    expect(lineOf(trivia, 'apple')).toMatch(/apple\s+consume → for example: guesses \+1 \(during guess, once a round\)/);
    expect(lineOf(trivia, 'pistol')).toMatch(/pistol\s+shoot <card> → the card's material decides: glass shatters/);
    const hearts = await door(threshold, 'ada', 'trivia-hearts');
    expect(lineOf(hearts, 'apple')).toContain('heals by 0.6');
    expect(lineOf(hearts, 'pistol')).toContain('Put that away');
    expect(lineOf(await door(threshold, 'bo', 'trivia'), 'apple')).toBe('');
  });

  it('says what could be gained: the items the Game lays, counted', async () => {
    const lines = (await door(served().threshold, 'ada', 'armoury')).join('\n');
    expect(lines).toMatch(/To gain: .*\d+ apple/);
    expect((await door(served().threshold, 'ada', 'trivia')).join('\n')).toContain('Nothing to gain or lose');
  });
});
