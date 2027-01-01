import { spawnSync } from 'node:child_process';
import { writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { afterAll, describe, expect, it } from 'vitest';
import { named, scenarios } from './scenarios';
import { emptyFolder, removeFolders } from './scratch';

const files = ['tests/scenarios/poke.scn', 'tests/scenarios/restart-forgets.scn'];
const summary = (passed: number, failed: number, skipped: number) => `2 files · ${passed} passed · ${failed} failed · ${skipped} skipped · 16 asserts · median 3 lines per command`;
const okPoke = 'ok   poke.scn    5 steps · 12 asserts · the same transcript through real processes';
const okRestart = 'ok   restart-forgets.scn    4 steps · 4 asserts';
const failPoke = 'FAIL poke.scn:12      + score 0 → 2   but ada was shown: "score 0 → 1"';

describe('C3: what threshold run printed over every scenario file', () => {
  it('passes when it exits 0 with files played, none failed and none skipped', () => {
    expect(scenarios('C3', files, { lines: [okPoke, okRestart, summary(2, 0, 0)], exit: 0 })).toEqual({ state: 'pass', detail: '2 files · 0 failed · 0 skipped', failures: [] });
  });

  it('fails on a file that failed, and names the command that plays that file again', () => {
    const result = scenarios('C3', files, { lines: [failPoke, '     transcript /tmp/runs/poke.txt (9 lines) · reproduce: threshold run --keep --until 12 tests/scenarios/poke.scn', okRestart, summary(1, 1, 0)], exit: 1 });
    expect(result).toEqual({ state: 'fail', detail: '2 files · 1 failed · 0 skipped', failures: [{ what: failPoke, rerun: 'threshold run tests/scenarios/poke.scn' }] });
  });

  it('names each file that failed before the further lines of any: the first FAIL line of each file, and then the others in their order, so that the three failures a member prints are of three files', () => {
    const [second, third, last] = ['FAIL poke.scn:14      @ ada.score = 2   but the server holds ada.score = 1', 'FAIL poke.scn:15      ada> overspend   was refused: "No coins left."', 'FAIL restart-forgets.scn      it has no assertion: a file with none fails'];
    const result = scenarios('C3', files, { lines: [failPoke, second, third, '     it stops at line 15: 2 lines after it were not played', last, summary(0, 2, 0)], exit: 1 });
    expect(result.failures.map(({ what }) => what)).toEqual([failPoke, last, second, third]);
    expect(result.failures.map(({ rerun }) => rerun)).toEqual([0, 1, 0, 0].map((at) => `threshold run ${files[at]}`));
    expect(result.detail).toBe('2 files · 2 failed · 0 skipped');
  });

  it('fails when a file was skipped, though none failed', () => {
    const result = scenarios('C3', files, { lines: [okPoke, 'skip restart-forgets.scn    it is not marked ws', summary(1, 0, 1)], exit: 0 });
    expect(result.state).toBe('fail');
    expect(result.failures).toEqual([{ what: '1 skipped, and every file is to be played', rerun: `threshold run ${files.join(' ')}` }]);
  });

  it('fails when the run did not exit 0, whatever its summary counts', () => {
    const result = scenarios('C3', files, { lines: [okPoke, okRestart, summary(2, 0, 0)], exit: 2 });
    expect(result.state).toBe('fail');
    expect(result.failures).toEqual([{ what: 'threshold run exited 2', rerun: `threshold run ${files.join(' ')}` }]);
  });

  it('fails when the run printed no summary', () => {
    const result = scenarios('C3', files, { lines: ['usage: threshold run'], exit: 2 });
    expect(result).toMatchObject({ state: 'fail', detail: 'no summary', failures: [{ what: 'threshold run printed no summary: usage: threshold run' }] });
  });

  it('fails where there is no scenario file: files > 0', () => {
    expect(scenarios('C3', [], undefined)).toEqual({ state: 'fail', detail: '0 files', failures: [{ what: 'no .scn file under tests/scenarios/ or games/*/tests/', rerun: 'threshold run tests/scenarios/' }] });
  });
});

describe('named: the file that a FAIL line of the runner names', () => {
  it.each([
    ['with a line number', failPoke, files[0]],
    ['with no line number, as a file with no assertion is failed', 'FAIL restart-forgets.scn      it has no assertion: a file with none fails — add at least one under a command', files[1]],
    ['of a file that is not among them', 'FAIL other.scn:3      + x   but ada was shown: nothing', undefined],
    ['that is no FAIL line', okPoke, undefined],
  ])('%s', (_what, line, file) => {
    expect(named(line, files)).toBe(file);
  });
});

describe('C3, given what the real runner prints of files that fail', () => {
  afterAll(removeFolders);

  it('reads each form of FAIL line the runner has as a failure that names its file: the one line, with no number, of a file with no assertion, and each of the two lines that fail in one file', () => {
    const root = fileURLToPath(new URL('../..', import.meta.url));
    const home = emptyFolder();
    const two = join(home, 'two.scn');
    writeFileSync(two, 'games hub poke\nada> enter poke\nada> poke\n  + score 0 → 2\n  @ ada.score = 2\n');
    const played = ['tests/fixtures/scn/no-assert.scn', two];
    const ran = spawnSync(join(root, 'bin/threshold'), ['run', ...played], { cwd: root, encoding: 'utf8', env: { ...process.env, THRESHOLD_HOME: home } });
    const { state, detail, failures } = scenarios('C3', played, { lines: `${ran.stdout}${ran.stderr}`.split('\n').filter((line) => line !== ''), exit: ran.status });
    expect(failures.map(({ what }) => [named(what, played), /^FAIL \S+/.exec(what)?.[0]])).toEqual([
      [played[0], 'FAIL no-assert.scn'],
      [two, 'FAIL two.scn:4'],
      [two, 'FAIL two.scn:5'],
    ]);
    expect([state, detail, ran.status]).toEqual(['fail', '2 files · 2 failed · 0 skipped', 1]);
  }, 120_000);
});

describe('P3: what threshold run --ws printed over the same files', () => {
  it('passes when a file marked ws passed and none failed: files > 0, and the others are skipped', () => {
    const result = scenarios('P3', files, { lines: [okPoke, 'skip restart-forgets.scn    it is not marked ws', summary(1, 0, 1)], exit: 0 });
    expect(result).toEqual({ state: 'pass', detail: '1 files through real processes · 0 failed', failures: [] });
  });

  it('fails when no file is marked ws: files > 0', () => {
    const result = scenarios('P3', files, { lines: ['skip poke.scn    it is not marked ws', 'skip restart-forgets.scn    it is not marked ws', summary(0, 0, 2)], exit: 1 });
    expect(result).toEqual({ state: 'fail', detail: '0 files through real processes · 0 failed', failures: [{ what: 'no scenario file is marked ws', rerun: `threshold run --ws ${files.join(' ')}` }] });
  });

  it('fails when a transcript differs through real processes', () => {
    const differs = 'FAIL poke.scn:11      through real processes the transcript differs at its line 9: "" · in one process: "  | score 0 → 1"';
    const result = scenarios('P3', files, { lines: [differs, 'skip restart-forgets.scn    it is not marked ws', summary(0, 1, 1)], exit: 1 });
    expect(result).toEqual({ state: 'fail', detail: '0 files through real processes · 1 failed', failures: [{ what: differs, rerun: 'threshold run tests/scenarios/poke.scn' }] });
  });
});
