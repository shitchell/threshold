import { describe, expect, it } from 'vitest';
import { excepted, proof, readList, report, subject, unit, verdict, whole, type Result, type Status, type TestRun } from './checks';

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
});
