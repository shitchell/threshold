import { readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { biteCall, call, committedTree, emptyFolder, removeFolders, scratchTree, type Bitten, type Printed } from '../gate/scratch';

const tripled = ['--in', 'src/double.ts', '--replace', 'n * 2', 'n * 3'];
const packaged = { 'package.json': '{ "private": true, "type": "module" }\n' };
const passing = "import { expect, it } from 'vitest';\nit('passes in the copy', () => expect(1).toBe(1));\n";
const none: Bitten = { code: null, first: 'not run', lines: [], out: [] };

/** One real `bite` in a home the test names: its reply, and each line of the report its first line names — none, where it names no file. */
async function reported(args: string[], root: string, env: Record<string, string> = {}): Promise<{ reply: Bitten; home: string; report: string[] }> {
  const home = emptyFolder();
  const reply = await biteCall(args, { root, env: { THRESHOLD_HOME: home, TMPDIR: emptyFolder(), ...env } });
  const path = /^report: (\S+) · /.exec(reply.first)?.[1];
  return { reply, home, report: path === undefined ? [] : readFileSync(path, 'utf8').split('\n') };
}

const blank = { reply: none, home: 'no home', report: ['not run'] };

describe('bite: the report of a call', () => {
  let named = blank;
  let inCopy = blank;
  let withFiles = blank;
  let misused = blank;
  let refused = blank;
  const unread: Printed = { code: null, lines: ['no report was made'], out: [] };
  let held = { reply: none, waiting: unread, after: unread, bare: unread };

  /**
   * A call that the test holds: in a copy, a command that ends when the test says so — and by itself after a minute, so
   * that a run of this file that fails leaves no call waiting. What `gate wait` gave of its report while it ran, and
   * once it was over — or `unread`, where the call made no report in half a minute.
   */
  async function holding(): Promise<typeof held> {
    const [root, home, release] = [committedTree(packaged), emptyFolder(), join(emptyFolder(), 'release')];
    const wait = (...path: string[]): Promise<Printed> => call('gate', ['wait', ...path], { root, env: { THRESHOLD_HOME: home, GATE_WAIT: '1' } });
    const run = biteCall([...tripled, '--by', `for n in $(seq 600); do [ -e "$RELEASE" ] && break; sleep 0.1; done; ! grep -q 'n \\* 3' src/double.ts`], { root, env: { THRESHOLD_HOME: home, RELEASE: release, TMPDIR: emptyFolder() } });
    const during = async (): Promise<{ path: string | undefined; waiting: Printed }> => {
      const made = (): string => join(home, 'bite', readdirSync(join(home, 'bite'))[0] ?? expect.fail('no report yet'));
      const path = await vi.waitFor(made, { timeout: 30_000, interval: 100 }).catch(() => undefined);
      return { path, waiting: path === undefined ? unread : await wait(path) };
    };
    const { path, waiting } = await during().finally(() => writeFileSync(release, ''));
    return { reply: await run, waiting, after: path === undefined ? unread : await wait(path), bare: await wait() };
  }

  beforeAll(async () => {
    const [bites, outside] = [join(emptyFolder(), 'bites.md'), join(emptyFolder(), 'probe.spec.ts')];
    writeFileSync(bites, '');
    writeFileSync(outside, passing);
    [named, inCopy, withFiles, misused, refused, held] = await Promise.all([
      reported(['doubles a number', ...tripled], scratchTree(), { BITES_FILE: bites }),
      reported(['--in', 'src/double.ts', '--replace', 'n * 2', '2 * n', '--', 'src/double.spec.ts'], committedTree(packaged)),
      reported(['--with', `${outside}=src/probe.spec.ts`, '--', 'src/probe.spec.ts'], committedTree(packaged)),
      reported(['--in', 'src/double.ts'], scratchTree()),
      reported(['a name and no break'], scratchTree()),
      holding(),
    ]);
  }, 240_000);

  afterAll(removeFolders);

  it("first prints report: <path> · pid <n> · load <n>, as a gate does: a file of the call's own, by its pid, in the folder bite of the caller's home", () => {
    for (const { reply, home } of [named, inCopy, withFiles, misused, refused]) {
      const [, path, pid] = /^report: (\S+) · pid (\d+) · load \d+\.\d$/.exec(reply.first) ?? [];
      expect(path).toBe(join(home, 'bite', `bite.${pid}.txt`));
    }
  });

  it('prints after it what the call printed before: the line of a cycle, the count line of a copy, the verdict of --with', () => {
    expect(named.reply.lines).toEqual([expect.stringMatching(/^broken → red: expected 12 to be 8 · restored → green, file identical · recorded in /)]);
    expect(inCopy.reply.lines).toEqual(['0 red of 3 run · made in a copy · nothing recorded']);
    expect(withFiles.reply.lines).toEqual(['0 red of 1 run · in a copy with src/probe.spec.ts · nothing recorded']);
  });

  it('holds in the report every line the call printed, and last exit <n> with the code the call exited with: 0, and 1 where nothing went red', () => {
    for (const { reply, report } of [named, inCopy, withFiles]) expect(report).toEqual([reply.first, ...reply.lines, `exit ${reply.code}`, '']);
    expect([named.reply.code, inCopy.reply.code, withFiles.reply.code]).toEqual([0, 1, 0]);
  });

  it('holds in the report of a call that is refused its usage line, which is printed as an error, and exit 2', () => {
    for (const { reply, report } of [misused, refused]) {
      expect(reply.out).toEqual([]);
      expect(reply.lines).toEqual([expect.stringMatching(/^usage: bite /)]);
      expect(report).toEqual([reply.first, ...reply.lines, 'exit 2', '']);
      expect(reply.code).toBe(2);
    }
  });

  it('says in the usage line that every call first names its report, and what waits on it', () => {
    expect(misused.reply.lines[0]).toMatch(/ · every call first prints report: <file>, which gate wait <file> waits on · /);
  });

  describe('read with gate wait', () => {
    it('is still running while the call runs: gate wait prints one line and exits 4', () => {
      expect(held.waiting.lines).toEqual([expect.stringMatching(/^still running · \d+ s · no member has ended$/)]);
      expect(held.waiting.code).toBe(4);
    });

    it('gives, once the call is over, the lines of the report and exits as the call did', () => {
      expect(held.reply.lines).toEqual([expect.stringMatching(/^red: for n in .* · exit 1$/), '1 red of 1 run · made in a copy · nothing recorded']);
      expect(held.after.lines).toEqual([held.reply.first, ...held.reply.lines, 'exit 0']);
      expect([held.reply.code, held.after.code]).toEqual([0, 0]);
    });

    it('is not what gate wait reads where no report is named: that is the newest report of a gate, and this home holds none', () => {
      expect(held.bare.lines).toEqual([expect.stringMatching(/^usage: gate wait \[<report>\] · no report in \S+\/gate$/)]);
      expect(held.bare.code).toBe(2);
    });
  });
});
