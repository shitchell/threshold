import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { afterAll, describe, expect, it } from 'vitest';
import { alive, call, emptyFolder, pidsIn, removeFolders, steeredTree, type Printed } from './scratch';

const seconds = / · \d+\.\d s$/;

/** The seconds a member ran for under a bound of three seconds, by the line of the bound the gate printed for it. */
const took = (line: string | undefined): number => Number(/^C3 scenarios  FAIL  did not end within 3 s · (\d+\.\d) s$/.exec(line ?? '')?.[1]);

/** This repository's text client: the one that starts a real server. */
const client = fileURLToPath(new URL('../../bin/threshold', import.meta.url));

/** What a call over the steered tree gave, and the pids of what its subject started. */
interface Steered {
  reply: Printed;
  pids: number[];
}

const pidFiles: string[] = [];

/** One call of `gate` over the steered tree at `root`: its subject does what `subject` says, and a member is given `bound` seconds. */
async function steer(root: string, subject: string, bound: number, ...args: string[]): Promise<Steered> {
  const file = join(emptyFolder(), 'pids');
  pidFiles.push(file);
  const reply = await call('gate', args, { root, env: { SUBJECT: subject, PIDS: file, CLIENT: client, GATE_BOUND: String(bound) } });
  return { reply, pids: pidsIn(file) };
}

/** What `make` gives, made once, when a test first reads it. */
function once<T>(make: () => Promise<T>): () => Promise<T> {
  let made: Promise<T> | undefined;
  return () => (made ??= make());
}

/**
 * C3 asked for alone under a bound of three seconds, over one tree: with a subject that never ends, with one that
 * ends, and with one that fails; and `again`, which asks once more with the subject that never ends.
 */
const alone = once(async () => {
  const root = steeredTree();
  const member = (subject: string): Promise<Steered> => steer(root, subject, 3, 'member', 'C3');
  const [hung, ends, fails] = await Promise.all([member('hangs'), member('ends'), member('fails')]);
  return { hung, ends, fails, again: () => member('hangs') };
});

/**
 * The times a member is asked before its ending counts as late. The seconds of its line are the gate's own, so a
 * machine that holds the gate's process as the bound falls adds the seconds it held it: that is one asking's, and
 * an ending that is slow is slow at every asking.
 */
const askings = 3;

/** The bound a whole gate is given here: its other members, a `tsc` and a Vitest run over three tests, end well inside it on a loaded machine. */
const wide = 30;

/**
 * The gate over that tree with a subject that never ends: a chunk side by side, a phase in series, and C3 alone
 * where the subject has started a real server first.
 */
const whole = once(async () => {
  const root = steeredTree();
  const [chunk, phase, served] = await Promise.all([
    steer(root, 'hangs', wide, 'chunk', 'held'),
    steer(root, 'hangs', wide, 'phase', 'M9-P0', '--serial'),
    steer(root, 'serves', wide, 'member', 'C3'),
  ]);
  return { chunk, phase, served };
});

afterAll(() => {
  for (const pid of pidFiles.flatMap(pidsIn).filter(alive)) process.kill(pid, 'SIGKILL');
  removeFolders();
});

describe('the bound of a member', () => {
  describe('gate member, where the subject starts a process that never ends', () => {
    it('prints the line of the bound, FAIL  did not end within 3 s, and exits 1', async () => {
      const { hung } = await alone();
      expect(hung.reply.out.map((line) => line.replace(seconds, ''))).toEqual(['C3 scenarios  FAIL  did not end within 3 s']);
      expect(hung.reply.code).toBe(1);
    }, 60_000);

    it('has ended the member inside twice the bound, by the seconds of its line', async () => {
      const { hung, again } = await alone();
      let ended = took(hung.reply.out[0]);
      for (let asked = 1; ended >= 6 && asked < askings; asked += 1) ended = took((await again()).reply.out[0]);
      expect(ended).toBeGreaterThanOrEqual(3);
      expect(ended).toBeLessThan(6);
    }, 180_000);

    it('leaves alive none of the three processes the subject started: itself, the one beside it, and the one in a session of its own', async () => {
      const { hung } = await alone();
      expect(hung.pids).toHaveLength(3);
      expect(hung.pids.filter(alive)).toEqual([]);
    }, 60_000);
  });

  describe('gate member, where the subject has started a real server and then never ends', () => {
    it('ends the server too, which up left to init in a session of its own: the line of the bound, exit 1, and neither the server nor the subject alive', async () => {
      const { reply, pids } = (await whole()).served;
      expect(reply.out.map((line) => line.replace(seconds, ''))).toEqual([`C3 scenarios  FAIL  did not end within ${wide} s`]);
      expect(reply.code).toBe(1);
      expect(pids).toHaveLength(2);
      expect(pids.filter(alive)).toEqual([]);
    }, 180_000);
  });

  describe('gate member, where nothing outlasts the bound', () => {
    it('passes over the same tree under the same bound when the subject ends', async () => {
      const { ends } = await alone();
      expect(ends.reply.out.map((line) => line.replace(seconds, ''))).toEqual(['C3 scenarios  pass  1 files · 0 failed · 0 skipped']);
      expect(ends.reply.code).toBe(0);
    }, 60_000);

    it('keeps the FAIL line of a member that fails by itself, and the failure under it: not the line of the bound', async () => {
      const { fails } = await alone();
      expect(fails.reply.out[0]?.replace(seconds, '')).toBe('C3 scenarios  FAIL  1 files · 1 failed · 0 skipped');
      expect(fails.reply.out[1]).toContain('→ FAIL one.scn:2 a line that nobody printed');
      expect(fails.reply.out.join('\n')).not.toContain('did not end within');
      expect(fails.reply.code).toBe(1);
    }, 60_000);
  });

  describe('gate chunk, side by side, where the subject of C3 never ends', () => {
    it('prints the line of the bound for C3, and for the other members the lines they have over this tree', async () => {
      const { reply } = (await whole()).chunk;
      const lines = reply.out.map((line) => line.replace(seconds, ''));
      expect(lines).toContain(`C3 scenarios  FAIL  did not end within ${wide} s`);
      expect(lines).toContain('C1 types  pass  2 files · 0 errors');
      expect(lines).toContain('C2 unit  pass  3 run (baseline 1) · 0 failed · 0 skipped');
      expect(lines).toContain('C5 proof  pass  2 of 2 lines of held.list have a passing test');
    }, 180_000);

    it('counts it failed in the aggregate, exits 1, and leaves alive nothing the subject started', async () => {
      const { reply, pids } = (await whole()).chunk;
      expect(reply.out.join('\n')).toContain('gate chunk held: FAIL · 1 of 5 failed · 1 skipped');
      expect(reply.code).toBe(1);
      expect(pids).toHaveLength(3);
      expect(pids.filter(alive)).toEqual([]);
    }, 180_000);
  });

  describe('gate phase --serial, where the subject of C3 never ends', () => {
    it('fails P1 by C3, with the line of the bound as its failure and as C3 ended, and P2 has the line it has over this tree', async () => {
      const { reply } = (await whole()).phase;
      const lines = reply.lines.map((line) => line.replace(seconds, ''));
      expect(lines).toContain(`ended: C3 scenarios  FAIL  did not end within ${wide} s`);
      expect(lines).toContain('P1 whole tree  FAIL  C1 pass · C2 pass · C3 fail · C4 skipped-no-subject');
      expect(lines.filter((line) => line.startsWith(`   → C3 fail: did not end within ${wide} s   rerun: `))).toHaveLength(1);
      expect(lines).toContain('P2 acceptance  pass  1 of 1 lines of M9-P0.list have a passing test · 1 of 1 lines of M9.list have a passing test');
    }, 180_000);

    it('counts P1 failed in the aggregate, exits 1, and leaves alive nothing the subject started', async () => {
      const { reply, pids } = (await whole()).phase;
      expect(reply.out.join('\n')).toContain('gate phase M9-P0: FAIL · 1 of 3 failed · 1 skipped');
      expect(reply.code).toBe(1);
      expect(pids).toHaveLength(3);
      expect(pids.filter(alive)).toEqual([]);
    }, 180_000);
  });

  describe('a bound that is no number of seconds', () => {
    it.each(['0', '-5', 'soon', ''])('prints the usage line, which names GATE_BOUND, and exits 2, given %j', async (bound) => {
      const reply = await call('gate', ['member', 'C1'], { root: emptyFolder(), env: { GATE_BOUND: bound } });
      expect(reply.lines).toHaveLength(1);
      expect(reply.lines[0]).toMatch(/^usage: gate chunk .*GATE_BOUND=/);
      expect(reply.code).toBe(2);
    }, 60_000);
  });
});
