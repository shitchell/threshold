import { describe, expect, it } from 'vitest';
import { freshHome, hall, world } from '../support/in-process';

/**
 * `--url` and `THRESHOLD_URL` name "a server other than the one `up` started for this home" (the help card), so one
 * home reaches two servers. A name used twice on one server is one traveler there, whatever she did elsewhere between.
 */
describe('one home, two servers', () => {
  it('a traveler who visits a second server from her home is still that traveler when she comes back to the first', async () => {
    const home = freshHome();
    const first = world({ seed: 7, home });
    const second = world({ seed: 8, home });

    const joined = await first.threshold('do', '--as', 'ada', 'look');
    expect(joined.code).toBe(0);

    const away = await second.threshold('do', '--as', 'ada', 'look');
    expect(away.code).toBe(0);
    expect(hall(away)).toContain('ada (you)');

    const back = await first.threshold('do', '--as', 'ada', 'look');
    expect(back.lines.at(-1)).toMatch(/^commands: /);
    expect(back.code).toBe(0);
    expect(hall(back).split('ada')).toHaveLength(2);
  });
});
