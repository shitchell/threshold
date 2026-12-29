import { describe, expect, it } from 'vitest';
import { excepted, proof, readList, report, subject, tested, unit, verdict, whole, type Result, type Status, type TestRun } from './checks';

const ran = (tests: Record<string, Status | Status[]>, broken: string[] = [], exit: number | null = 0): TestRun => ({
  tests: Object.entries(tests).flatMap(([id, statuses]) => [statuses].flat().map((status) => ({ id, status }))),
  broken,
  exit,
});
const pass: Result = { state: 'pass', detail: '', failures: [] };
const fail: Result = { state: 'fail', detail: '', failures: [{ what: 'a.ts(1,1): error TS1', rerun: 'pnpm typecheck' }] };
const noSubject: Result = { state: 'skipped-no-subject', detail: '', failures: [] };

describe('readList', () => {
  it('reads each paragraph as a line and the test ids under it', () => {
    expect(readList('first line\n  a.test.ts > one\n  a.test.ts > two\n\nsecond line\n  b.test.ts > three\n')).toEqual([
      { line: 'first line', ids: ['a.test.ts > one', 'a.test.ts > two'] },
      { line: 'second line', ids: ['b.test.ts > three'] },
    ]);
  });

  it('gives a line with nothing under it no ids', () => {
    expect(readList('a line alone\n\n')).toEqual([{ line: 'a line alone', ids: [] }]);
  });

  it('leaves out lines that start with #', () => {
    expect(readList('# what this file is\n\n# a note\nthe line\n  a.test.ts > one\n')).toEqual([{ line: 'the line', ids: ['a.test.ts > one'] }]);
  });
});

describe('proof', () => {
  const run = ran({ 'a.test.ts > one': 'passed', 'a.test.ts > two': 'passed', 'a.test.ts > red': 'failed', 'a.test.ts > idle': 'skipped' });

  it('passes when every line names tests that ran and passed', () => {
    const result = proof('M1-02.list', readList('first\n  a.test.ts > one\n\nsecond\n  a.test.ts > one\n  a.test.ts > two\n'), run);
    expect(result.state).toBe('pass');
    expect(result.detail).toContain('2 of 2');
  });

  it('fails a line whose test id is not a test that ran, and names the id', () => {
    const result = proof('M1-02.list', readList('first\n  a.test.ts > one\n\nsecond\n  a.test.ts > nobody wrote this\n'), run);
    expect(result.state).toBe('fail');
    expect(result.detail).toContain('1 of 2');
    expect(result.failures.map((failure) => failure.what).join('\n')).toContain('a.test.ts > nobody wrote this');
  });

  it('fails a line that names no test', () => {
    expect(proof('M1-02.list', readList('first\n  a.test.ts > one\n\nsecond\n'), run).state).toBe('fail');
  });

  it('fails a line whose test failed', () => {
    expect(proof('M1-02.list', readList('first\n  a.test.ts > one\n  a.test.ts > red\n'), run).state).toBe('fail');
  });

  it('fails a line whose test was skipped', () => {
    expect(proof('M1-02.list', readList('first\n  a.test.ts > idle\n'), run).state).toBe('fail');
  });

  it('fails a line whose id two tests share, when either of them failed', () => {
    const result = proof('M1-02.list', readList('first\n  a.test.ts > is two\n'), ran({ 'a.test.ts > is two': ['failed', 'passed'] }));
    expect(result.state).toBe('fail');
    expect(result.failures.map((failure) => failure.what)).toEqual(['a.test.ts > is two failed']);
  });

  it('fails a list with no lines', () => {
    expect(proof('M1-02.list', [], run).state).toBe('fail');
  });
});

describe('excepted', () => {
  const text = [
    '# Gate exceptions',
    '- member: C2 · test: a.test.ts > idle · claim: c · refuted by: r · removed when: M1-27',
    '- member: C5 · test: b.test.ts > other · claim: c · refuted by: r · removed when: M1-30',
  ].join('\n');

  it('gives the test ids of the entries of one member', () => {
    expect(excepted(text, 'C2')).toEqual(['a.test.ts > idle']);
  });
});

describe('unit', () => {
  it('passes when tests ran, none failed and the count is at least the baseline', () => {
    const result = unit(ran({ 'a.test.ts > one': 'passed', 'a.test.ts > two': 'passed' }), 2, []);
    expect(result.state).toBe('pass');
    expect(result.detail).toContain('2 run (baseline 2)');
  });

  it('fails when a test failed, and gives the command that reruns it', () => {
    const result = unit(ran({ 'a.test.ts > one': 'passed', 'a.test.ts > group > red': 'failed' }), 0, []);
    expect(result.state).toBe('fail');
    expect(result.failures).toEqual([{ what: 'a.test.ts > group > red', rerun: 'pnpm vitest run a.test.ts -t "group red"' }]);
  });

  it('fails when fewer tests ran than the baseline', () => {
    const result = unit(ran({ 'a.test.ts > one': 'passed' }), 2, []);
    expect(result.state).toBe('fail');
    expect(result.detail).toContain('1 run (baseline 2)');
  });

  it('fails when no test ran', () => {
    expect(unit(ran({}), 0, []).state).toBe('fail');
  });

  it('fails when a test was skipped that no exception names', () => {
    const result = unit(ran({ 'a.test.ts > one': 'passed', 'a.test.ts > idle': 'skipped' }), 0, []);
    expect(result.state).toBe('fail');
    expect(result.failures[0]?.what).toContain('a.test.ts > idle');
  });

  it('passes when the skipped tests are exactly those the exceptions name', () => {
    expect(unit(ran({ 'a.test.ts > one': 'passed', 'a.test.ts > idle': 'skipped' }), 0, ['a.test.ts > idle']).state).toBe('pass');
  });

  it('fails when an exception names a test that was not skipped', () => {
    const result = unit(ran({ 'a.test.ts > one': 'passed' }), 0, ['a.test.ts > one']);
    expect(result.state).toBe('fail');
    expect(result.failures[0]?.what).toContain('a.test.ts > one');
  });

  it('counts each of two tests that share an id, and fails when either of them failed', () => {
    const result = unit(ran({ 'a.test.ts > one': 'passed', 'a.test.ts > is two': ['failed', 'passed'] }), 0, []);
    expect(result.state).toBe('fail');
    expect(result.detail).toContain('3 run (baseline 0) · 1 failed');
  });

  it('fails when Vitest did not exit 0, though its report holds no failed test', () => {
    const result = unit(ran({ 'a.test.ts > one': 'passed' }, [], 1), 0, []);
    expect(result.state).toBe('fail');
    expect(result.failures[0]?.what).toContain('Vitest exited 1');
  });

  it('fails when a test file could not be loaded', () => {
    const result = unit(ran({ 'a.test.ts > one': 'passed' }, ['b.test.ts: Cannot find module ./gone']), 0, []);
    expect(result.state).toBe('fail');
    expect(result.failures[0]?.what).toContain('b.test.ts');
  });

  describe('given what each failed test said', () => {
    const said = new Map([['a.test.ts > group > red', 'expected 1 to be 2']]);

    it('names a failed test and a file that did not load as gate test prints them, each with the command that reruns it', () => {
      const run = ran({ 'a.test.ts > one': 'passed', 'a.test.ts > group > red': 'failed' }, ['b.test.ts: Cannot find module ./gone'], 1);
      const result = unit(run, 0, [], said);
      expect(result.failures).toEqual([
        { what: 'red: a.test.ts > group > red · expected 1 to be 2', rerun: 'pnpm vitest run a.test.ts -t "group red"' },
        { what: 'not loaded: b.test.ts: Cannot find module ./gone', rerun: 'pnpm vitest run b.test.ts' },
      ]);
      expect(result.failures.map((failure) => failure.what)).toEqual(tested(run, said, 1).lines.slice(0, -1));
    });

    it('names a run that ended in an error as gate test prints it', () => {
      const run = ran({ 'a.test.ts > one': 'passed' }, [], 1);
      expect(unit(run, 0, [], said).failures.map((failure) => failure.what)).toEqual(tested(run, said, 1).lines.slice(0, -1));
      expect(unit(run, 0, [], said).failures).toHaveLength(1);
    });

    it('decides as it does without: the same state, the same numbers and as many failures', () => {
      const run = ran({ 'a.test.ts > one': 'passed', 'a.test.ts > group > red': 'failed', 'a.test.ts > idle': 'skipped' }, [], 1);
      const [named, plain] = [unit(run, 5, [], said), unit(run, 5, [])];
      expect([named.state, named.detail, named.failures.length]).toEqual([plain.state, plain.detail, plain.failures.length]);
      expect(named.state).toBe('fail');
    });
  });
});

describe('subject', () => {
  it('is none while the subjects file switches the member off', () => {
    expect(subject('C3', { C3: false }, false)).toBe('none');
  });

  it('is ready when the member is switched on and its file exists', () => {
    expect(subject('C3', { C3: true }, true)).toBe('ready');
  });

  it('is ready for a member the subjects file does not list', () => {
    expect(subject('C1', { C3: false }, true)).toBe('ready');
  });

  it('is unbuilt when the member is switched on and has no file', () => {
    expect(subject('C3', { C3: true }, false)).toBe('unbuilt');
  });

  it('is none for P4 until its checker has a file', () => {
    expect(subject('P4', { C3: false }, false)).toBe('none');
  });
});

describe('whole', () => {
  it('passes when every member that has a subject passes', () => {
    const result = whole([['C1', pass], ['C2', pass], ['C3', noSubject], ['C4', noSubject]]);
    expect(result.state).toBe('pass');
    expect(result.detail).toContain('C3 skipped-no-subject');
  });

  it('fails when one member fails, and carries its failures', () => {
    const result = whole([['C1', fail], ['C2', pass], ['C3', noSubject], ['C4', noSubject]]);
    expect(result.state).toBe('fail');
    expect(result.failures).toEqual(fail.failures);
  });

  it('fails when a member was skipped for any reason but having no subject', () => {
    expect(whole([['C1', pass], ['C2', { state: 'skipped-no-tsc', detail: '', failures: [] }]]).state).toBe('fail');
  });
});

describe('verdict', () => {
  it('exits 0 when every member passed', () => {
    expect(verdict([pass, pass])).toMatchObject({ word: 'pass', exit: 0, failed: 0, skipped: 0 });
  });

  it('exits 3 when a member was skipped and none failed', () => {
    expect(verdict([pass, noSubject, noSubject])).toMatchObject({ word: 'skipped', exit: 3, failed: 0, skipped: 2 });
  });

  it('exits 1 when a member failed, whatever else was skipped', () => {
    expect(verdict([pass, fail, noSubject])).toMatchObject({ word: 'FAIL', exit: 1, failed: 1, skipped: 1 });
  });
});

describe('report', () => {
  const many: Result = {
    state: 'fail',
    detail: '5 failed',
    failures: [1, 2, 3, 4, 5].map((n) => ({ what: `failure ${n}`, rerun: `rerun ${n}` })),
  };

  it('prints the member, its state and its numbers on one line', () => {
    expect(report('C1', { state: 'pass', detail: '22 files · 0 errors', failures: [] })).toEqual(['C1 types  pass  22 files · 0 errors']);
  });

  it('prints at most three failures, each with the command that reruns it', () => {
    const lines = report('C2', many);
    expect(lines).toHaveLength(4);
    expect(lines[0]).toContain('C2 unit  FAIL');
    expect(lines[1]).toContain('failure 1');
    expect(lines[1]).toContain('rerun: rerun 1');
    expect(lines.join('\n')).not.toContain('failure 4');
  });

  it('prints every failure of a result that asks for every one', () => {
    const lines = report('C2', { ...many, every: true }, 2);
    expect(lines).toHaveLength(6);
    expect(lines[0]).toBe('C2 unit  FAIL  5 failed · 2.0 s');
    expect(lines[5]).toBe('   → failure 5   rerun: rerun 5');
  });

  it('ends the line of a member that ran in its seconds, to one decimal', () => {
    expect(report('C1', { state: 'pass', detail: '22 files · 0 errors', failures: [] }, 14.26)).toEqual(['C1 types  pass  22 files · 0 errors · 14.3 s']);
    expect(report('C2', many, 0)[0]).toBe('C2 unit  FAIL  5 failed · 0.0 s');
  });

  it('gives no seconds to a member that did not run', () => {
    expect(report('C3', noSubject)[0]).toBe('C3 scenarios  skipped-no-subject  ');
  });
});

describe('tested', () => {
  const said = new Map([['a.test.ts > two', 'expected 1 to be 2']]);

  it('prints one red line for each failed test with what it said, then the count and the seconds', () => {
    const run = ran({ 'a.test.ts > one': 'passed', 'a.test.ts > two': 'failed' }, [], 1);
    expect(tested(run, said, 1.26).lines).toEqual(['red: a.test.ts > two · expected 1 to be 2', '1 red of 2 run · 1.3 s']);
  });

  it('counts as run the tests that were not skipped', () => {
    expect(tested(ran({ 'a.test.ts > one': 'passed', 'a.test.ts > idle': 'skipped' }), said, 0.5).lines).toEqual(['0 red of 1 run · 0.5 s']);
  });

  it('names a file that did not load in the words of C2', () => {
    const run = ran({ 'a.test.ts > one': 'passed' }, ['b.test.ts: Cannot find module ./gone'], 1);
    const [first] = tested(run, said, 1).lines;
    expect(first).toBe('not loaded: b.test.ts: Cannot find module ./gone');
    expect(unit(run, 0, []).failures.map((failure) => failure.what)).toContain(first);
  });

  it('says how Vitest exited when it ended in an error and its report names nothing red, in the words of C2', () => {
    const run = ran({ 'a.test.ts > one': 'passed' }, [], 1);
    const [first, last] = tested(run, said, 1).lines;
    expect(first).toBe('Vitest exited 1, and its report names no failed test');
    expect(last).toBe('0 red of 1 run · 1.0 s');
    expect(unit(run, 0, []).failures.map((failure) => failure.what)).toContain(first);
  });

  it.each([
    ['a test ran, none is red and Vitest exited 0', ran({ 'a.test.ts > one': 'passed' }), 0],
    ['a test is red', ran({ 'a.test.ts > one': 'passed', 'a.test.ts > two': 'failed' }, [], 1), 1],
    ['no test ran', ran({ 'a.test.ts > idle': 'skipped' }), 1],
    ['a file did not load', ran({ 'a.test.ts > one': 'passed' }, ['b.test.ts: Cannot find module ./gone'], 1), 1],
    ['every test passed and Vitest exited 1', ran({ 'a.test.ts > one': 'passed' }, [], 1), 1],
    ['every test passed and a signal ended Vitest', ran({ 'a.test.ts > one': 'passed' }, [], null), 1],
  ])('gives the exit code when %s', (_, run, exit) => {
    expect(tested(run, said, 1).exit).toBe(exit);
  });
});
