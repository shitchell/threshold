import { writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { hall, world } from '../support/in-process';

/**
 * Exit code 1 says the server refused a command, and 2 that the call could not be made (ARCH 6.4). A call that fails
 * inside the client is the second kind: it ends in one line with exit code 2, and it has joined nobody to the hub.
 */
describe('a call that cannot be made ends in one line with exit code 2', () => {
  it('a name too long to be a file name is a usage error, and no traveler of that name joins the hub', async () => {
    const { threshold } = world();
    const long = 'a'.repeat(300);

    const reply = await threshold('do', '--as', long, 'look');
    expect(reply.code).toBe(2);
    expect(reply.lines).toHaveLength(1);
    expect(hall(await threshold('look', '--as', 'bo'))).not.toContain(long);
  });

  it('a profile that is empty, as a call finds it while another call of that name is writing it, is not a refusal', async () => {
    const { threshold, home } = world();
    await threshold('do', '--as', 'ada', 'look');
    writeFileSync(join(home, 'ada.json'), '');

    const reply = await threshold('do', '--as', 'ada', 'look');
    expect(reply.code).toBe(2);
    expect(reply.lines).toHaveLength(1);
  });
});
