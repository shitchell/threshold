import { existsSync, mkdtempSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { basename, join } from 'node:path';
import { Readable } from 'node:stream';
import { describe, expect, it, vi } from 'vitest';
import { call, type Io } from './index';
import { open } from './socket';

/**
 * No test of this file asserts a time. The bound of each is what ends a test that hangs, and it is wide: what runs
 * beside the file slows a test and does not reach it. Alone, each takes under a second; the one that plays a folder
 * takes three and a half, and has a bound of its own, as many times its time alone.
 */
vi.setConfig({ testTimeout: 120_000 });

interface Reply {
  code: number;
  lines: string[];
  home: string;
}

/** One call of `threshold run`, in this process, from a home of its own; `typed` is what it reads where its file is `-`. */
async function run(args: string[], typed?: string): Promise<Reply> {
  const home = mkdtempSync(join(process.env.THRESHOLD_HOME ?? '', 'run-'));
  const lines: string[] = [];
  const print = (text: string) => void lines.push(...text.split('\n'));
  const io: Io = { out: print, err: print, home, url: undefined, open, input: typed === undefined ? undefined : Readable.from([typed]) };
  return { code: await call('run', args, io), lines, home };
}

describe('threshold run: a scenario file plays a session and asserts on what each traveler was shown', () => {
  it('a file whose assertions hold: ok with its steps and asserts, a summary with 0 failed · 0 skipped, exit code 0', async () => {
    const reply = await run(['tests/scenarios/restart-forgets.scn']);
    const [, asserts] = /^ok\s+restart-forgets\.scn\s+[1-9]\d* steps · ([1-9]\d*) asserts$/.exec(reply.lines[0] ?? '') ?? [];
    expect(reply.lines[0]).toMatch(/^ok\s+restart-forgets\.scn\s+[1-9]\d* steps · [1-9]\d* asserts$/);
    expect(reply.lines.at(-1)).toMatch(new RegExp(`^1 file · 1 passed · 0 failed · 0 skipped · ${asserts} asserts · median \\d+ lines per command$`));
    expect(reply.lines).toHaveLength(2);
    expect(reply.code).toBe(0);
  });

  it('a file with no assertion: FAIL, and exit code 1', async () => {
    const reply = await run(['tests/fixtures/scn/no-assert.scn']);
    expect(reply.lines[0]).toMatch(/^FAIL no-assert\.scn\s.*no assertion/);
    expect(reply.lines.at(-1)).toMatch(/^1 file · 0 passed · 1 failed · 0 skipped/);
    expect(reply.code).toBe(1);
  });

  it('a folder with no scenario file: exit code 1', async () => {
    const folder = mkdtempSync(join(process.env.THRESHOLD_HOME ?? '', 'empty-'));
    const reply = await run([folder]);
    expect(reply.lines[0]).toContain(`no scenario file: ${folder} holds no .scn file`);
    expect(reply.code).toBe(1);
  });

  it('a false assertion: FAIL wrong.scn:5, what ada was shown, the path of the transcript and the --keep --until command, exit code 1', async () => {
    const reply = await run(['tests/fixtures/scn/wrong.scn']);
    expect(reply.lines[0]).toMatch(/^FAIL wrong\.scn:5\s+\+ score 0 → 2\s+but ada was shown: "score 0 → 1"/);
    const transcript = join(reply.home, 'runs', 'wrong.txt');
    expect(reply.lines[1]).toMatch(/^\s+transcript \S+ \(\d+ lines\) · reproduce: threshold run --keep --until 5 tests\/fixtures\/scn\/wrong\.scn$/);
    expect(reply.lines[1]).toContain(`transcript ${transcript} (`);
    expect(readFileSync(transcript, 'utf8')).toMatch(/^ada> enter poke\n(?: {2}\| .*\n)* {2}\| LAN · poke [A-Z]{4} · here: ada \(you\)\n/);
    expect(readFileSync(transcript, 'utf8')).toContain('\nada> poke\n  | score 0 → 1\n');
    expect(readFileSync(transcript, 'utf8')).toContain('\n  FAIL + score 0 → 2\n');
    expect(reply.code).toBe(1);
  });

  it('a folder: every .scn file in it, a line for each, and the count of them', async () => {
    const inside = readdirSync('tests/fixtures/scn', { recursive: true, encoding: 'utf8' }).filter((file) => file.endsWith('.scn')).sort().map((file) => basename(file));
    const reply = await run(['tests/fixtures/scn']);
    expect(inside.length).toBeGreaterThan(1);
    expect(reply.lines.filter((line) => line.startsWith('FAIL')).map((line) => line.split(/\s+/)[1]?.replace(/:\d+$/, ''))).toEqual(inside);
    expect(reply.lines.at(-1)).toMatch(new RegExp(`^${inside.length} files · 0 passed · ${inside.length} failed · 0 skipped · \\d+ asserts · median \\d+ lines per command$`));
    expect(reply.code).toBe(1);
  }, 480_000);

  it('a line that reads what a name with no command above it would be shown: FAIL at that line, with no traveler made to read, exit code 1', async () => {
    const reply = await run(['tests/fixtures/scn/M1-17.an-assertion-reads.scn']);
    expect(reply.lines[0]).toMatch(/^FAIL M1-17\.an-assertion-reads\.scn:8\s+zed - anything\s+but the server holds no traveler zed: /);
    const transcript = readFileSync(join(reply.home, 'runs', 'M1-17.an-assertion-reads.txt'), 'utf8');
    expect(transcript).toContain('\n  ok   @ room.travelers lacks zed\n  FAIL zed - anything\n');
    expect(transcript).not.toContain('zed |');
    expect(reply.code).toBe(1);
  });

  it('--ws plays only the files marked ws: another is skipped, and a run in which none passed exits 1', async () => {
    const reply = await run(['--ws', 'tests/scenarios/restart-forgets.scn']);
    expect(reply.lines[0]).toMatch(/^skip\s+restart-forgets\.scn\s/);
    expect(reply.lines.at(-1)).toMatch(/^1 file · 0 passed · 0 failed · 1 skipped/);
    expect(reply.code).toBe(1);
  });

  it.each([
    ['no file', []],
    ['--until without --keep', ['--until', '3', 'tests/scenarios/restart-forgets.scn']],
    ['--keep with a folder', ['--keep', 'tests/scenarios']],
    ['a path that is not there', ['tests/scenarios/nothing.scn']],
  ])('%s: usage, exit code 2, and nothing is played', async (_what, args) => {
    const reply = await run(args);
    expect(reply.lines).toEqual([expect.stringMatching(/^usage: /)]);
    expect(reply.code).toBe(2);
    expect(existsSync(join(reply.home, 'runs'))).toBe(false);
  });
});

const every = `seed 7
games hub poke
set backlogSize=1
ada> enter poke
  + here: ada (you)
  can poke
  cannot fly
bo> enter {ada.room}                # the code of ada's Room
  ~ here: ada · bo \\(you\\)
ada> poke
ada> poke
  + score 1 → 2
  - score 0 → 1
  bo + ada: score 1 → 2
  bo - score 0 → 1                  # backlogSize=1: only the last event was kept for bo
  @ ada.score = 2
  @ ada.score != 1
  @ ada.score > 1
  @ ada.coins < 2
  @ room.game = poke
  @ bo.room = {ada.room}
ada! overspend
  + No coins left
advance 20s
  + advanced 20s
restart
  + store memory
`;

const start = 'games hub poke\nada> enter poke\n';

describe('each kind of line, typed: threshold run -', () => {
  it('every kind of line, where each holds: ok, 7 steps · 17 asserts, exit code 0', async () => {
    const reply = await run(['-'], every);
    expect(reply.lines).toEqual([expect.stringMatching(/^ok\s+-\s+7 steps · 17 asserts$/), expect.stringMatching(/^1 file · 1 passed · 0 failed · 0 skipped · 17 asserts · median \d+ lines per command$/)]);
    expect(reply.code).toBe(0);
  });

  it('the header set: without backlogSize=1, bo is shown the first of ada’s two pokes as well', async () => {
    const reply = await run(['-'], every.replace('set backlogSize=1\n', ''));
    expect(reply.lines[0]).toMatch(/^FAIL -:14\s+bo - score 0 → 1\s+but bo was shown: " {2}ada: score 0 → 1"$/);
    expect(reply.code).toBe(1);
  });

  it.each([
    ['a command written with the mark of accepted, and refused', `${start}ada> overspend\n  + score`, /^FAIL -:3\s+ada> overspend\s+was refused: "No coins left/],
    ['a command written with the mark of refused, and accepted', `${start}ada! poke\n  + score`, /^FAIL -:3\s+ada! poke\s+was accepted/],
    ['- text, where a line holds it', `${start}ada> poke\n  - score`, /^FAIL -:4\s+- score\s+but ada was shown: "score 0 → 1"/],
    ['~ regex, where no line matches', `${start}ada> poke\n  ~ score \\d → 9`, /^FAIL -:4\s+~ score \\d → 9\s+but ada was shown: "score 0 → 1"/],
    ['bo + text, where bo would not be shown it next', `${start}bo> enter poke\nada> poke\n  bo + nothing of the kind`, /^FAIL -:5\s+bo \+ nothing of the kind\s+but bo was shown: "since you last looked: ada: score 0 → 1"/],
    ['can, of a command the list does not offer', `${start}ada> poke\n  can fly`, /^FAIL -:4\s+can fly\s+but ada can: look · poke · /],
    ['cannot, of a command the list offers', `${start}ada> poke\n  cannot poke`, /^FAIL -:4\s+cannot poke\s+but ada can: look · poke · /],
    ['@ with =, where the server holds another value', `${start}ada> poke\n  @ ada.score = 2`, /^FAIL -:4\s+@ ada\.score = 2\s+but the server holds ada\.score = 1$/],
    ['@ with the mark of greater, where the value is not', `${start}ada> poke\n  @ ada.score > 1`, /^FAIL -:4\s+@ ada\.score > 1\s+but the server holds ada\.score = 1$/],
    ['@ of a value the server does not hold', `${start}ada> poke\n  @ ada.nothing = 1`, /^FAIL -:4\s+@ ada\.nothing = 1\s+but the server holds no nothing for ada$/],
    ['@ with lacks, of a value that is no list and no record', `${start}ada> poke\n  @ ada.score lacks 2`, /^FAIL -:4\s+@ ada\.score lacks 2\s+but the server holds ada\.score = 1, which is no list and no record: has and lacks read what one of those has$/],
    ['@ with !=, of a list and what it prints as', `${start}ada> poke\n  @ room.travelers != {room.travelers}`, /^FAIL -:4\s+@ room\.travelers != \{room\.travelers\}\s+but the server holds room\.travelers = \[\{"name":"ada"/],
    ['zed - text, of a name that has sent no command', `${start}ada> poke\n  zed - score`, /^FAIL -:4\s+zed - score\s+but the server holds no traveler zed: /],
    ['bo + text after a restart that forgot bo', `${start}bo> enter poke\nrestart\n  bo - score`, /^FAIL -:5\s+bo - score\s+but the server holds no traveler bo: /],
    ['a name in braces that is no traveler', `${start}ada> enter {bo.room}\n  + here`, /^FAIL -:3\s+ada> enter \{bo\.room\}\s+\{bo\.room\}: the server holds no traveler bo$/],
    ['a line that is no line of a scenario file', `${start}ada pokes\n  + score`, /^FAIL -:3\s+not a line of a scenario file: "ada pokes"/],
    ['an assertion with no command above it', 'games hub poke\n  + score', /^FAIL -:2\s+an assertion stands under a command/],
    ['an advance that names no duration', `${start}advance soon\n  + advanced`, /^FAIL -:3\s+advance soon\s+the clock did not move: "usage: threshold advance/],
    ['a setting that does not exist', `set nosuch=1\n${start}ada> poke\n  + score`, /^FAIL -:1\s.*"nosuch"/],
    ['a Game that is in neither folder', 'games hub nosuch\nada> enter hub\n  + here', /^FAIL -:1\s.*"nosuch"/],
  ])('%s: FAIL at its line, exit code 1', async (_what, typed, line) => {
    const reply = await run(['-'], typed);
    expect(reply.lines[0]).toMatch(line);
    expect(reply.lines.at(-1)).toMatch(/^1 file · 0 passed · 1 failed · 0 skipped/);
    expect(reply.code).toBe(1);
  });
});

/** The lines that stand at the margin: each step line of a transcript, and after them the lines of `run` itself. */
const margin = (lines: string[]) => lines.filter((line) => !line.startsWith(' '));

describe('threshold run --show: each step line of a file, and under it what its sender was shown, above its ok or FAIL', () => {
  it('a file that passes: its step lines in their order, under each what its sender was shown and each assertion with how it ended, then ok and the summary, exit code 0', async () => {
    const { code, lines } = await run(['--show', '-'], every);
    const steps = ['ada> enter poke', 'bo> enter {ada.room}', 'ada> poke', 'ada> poke', 'ada! overspend', 'advance 20s', 'restart'];
    expect(margin(lines)).toEqual([...steps, expect.stringMatching(/^ok\s+-\s+7 steps · 17 asserts$/), expect.stringMatching(/^1 file · 1 passed · 0 failed · 0 skipped · 17 asserts · /)]);
    expect(lines.filter((_line, at) => steps.includes(lines[at - 1] ?? '')).filter((line) => !line.startsWith('  | '))).toEqual([]);
    expect(lines.slice(lines.lastIndexOf('ada> poke')).slice(0, 2)).toEqual(['ada> poke', '  | score 1 → 2']);
    expect(lines[lines.indexOf('ada! overspend') + 1]).toMatch(/^ {2}\| No coins left/);
    expect(lines).toContain('  ok   + score 1 → 2');
    expect(lines.filter((line) => /^ {2}bo \| .*ada: score 1 → 2/.test(line))).toHaveLength(1);
    expect(code).toBe(0);
  });

  it('a file that fails: above its FAIL line stands what its transcript holds, line for line, as far as the assertion that failed, exit code 1', async () => {
    const { code, lines, home } = await run(['--show', 'tests/fixtures/scn/wrong.scn']);
    const at = lines.findIndex((line) => /^FAIL wrong\.scn:5\s+\+ score 0 → 2\s+but ada was shown: "score 0 → 1"/.test(line));
    expect(lines.slice(0, at)).toEqual(readFileSync(join(home, 'runs', 'wrong.txt'), 'utf8').trimEnd().split('\n'));
    expect(lines.slice(lines.indexOf('ada> poke')).slice(0, 2)).toEqual(['ada> poke', '  | score 0 → 1']);
    expect(lines[at - 1]).toBe('  FAIL + score 0 → 2');
    expect(margin(lines)).toEqual(['ada> enter poke', 'ada> poke', lines[at], expect.stringMatching(/^1 file · 0 passed · 1 failed · 0 skipped/)]);
    expect(lines[at + 1]).toMatch(/^\s+transcript \S+ \(\d+ lines\) · reproduce: threshold run --keep --until 5 /);
    expect(code).toBe(1);
  });

  it('a file with no assertion is played to be shown, and still fails for having none: exit code 1', async () => {
    const { code, lines } = await run(['--show', 'tests/fixtures/scn/no-assert.scn']);
    expect(margin(lines)).toEqual(['ada> enter poke', 'ada> poke', expect.stringMatching(/^FAIL no-assert\.scn\s.*no assertion/), expect.stringMatching(/^1 file · 0 passed · 1 failed · 0 skipped · 0 asserts · /)]);
    expect(lines.slice(lines.indexOf('ada> poke')).slice(0, 2)).toEqual(['ada> poke', '  | score 0 → 1']);
    expect(code).toBe(1);
  });

  it('a file with no assertion and a step that does not go as written: FAIL at that step, under which stands what was shown for it, exit code 1', async () => {
    const { code, lines } = await run(['--show', '-'], `${start}ada> overspend\nada> poke\n`);
    expect(margin(lines)).toEqual(['ada> enter poke', 'ada> overspend', expect.stringMatching(/^FAIL -:3\s+ada> overspend\s+was refused: "No coins left/), expect.stringMatching(/^1 file · 0 passed · 1 failed/)]);
    expect(lines[lines.indexOf('ada> overspend') + 1]).toMatch(/^ {2}\| No coins left/);
    expect(code).toBe(1);
  });

  it('several files: each is shown above its own ok or FAIL', async () => {
    const { code, lines, home } = await run(['--show', 'tests/fixtures/scn/no-assert.scn', 'tests/scenarios/restart-forgets.scn']);
    const [none, ok] = [lines.findIndex((line) => line.startsWith('FAIL no-assert.scn')), lines.findIndex((line) => /^ok\s+restart-forgets\.scn/.test(line))];
    expect(margin(lines.slice(0, none))).toEqual(['ada> enter poke', 'ada> poke']);
    expect(margin(lines.slice(none + 1, ok))).toEqual(['ada> enter poke', 'ada> poke', 'restart', 'ada> enter poke']);
    expect(lines.slice(none + 1, ok)).toEqual(readFileSync(join(home, 'runs', 'restart-forgets.txt'), 'utf8').trimEnd().split('\n'));
    expect(lines.slice(ok + 1)).toEqual([expect.stringMatching(/^2 files · 1 passed · 1 failed · 0 skipped/)]);
    expect(code).toBe(1);
  });

  it('without --show a file with no assertion is not played: its FAIL and the summary and no more, and no transcript is written', async () => {
    const { code, lines, home } = await run(['tests/fixtures/scn/no-assert.scn']);
    expect(lines).toEqual([expect.stringMatching(/^FAIL no-assert\.scn\s.*no assertion/), expect.stringMatching(/^1 file · 0 passed · 1 failed · 0 skipped · 0 asserts · median 0 lines per command$/)]);
    expect(existsSync(join(home, 'runs'))).toBe(false);
    expect(code).toBe(1);
  });
});

/** Two of the characters no terminal shows: U+001F, which begins the id of a traveler's thing, and U+007F. */
const [US, DEL] = ['\u001f', '\u007f'];
/** A control character, but the newline that ends a line. */
const CONTROL = /[\u0000-\u0009\u000b-\u001f\u007f]/;

describe('threshold run: a line a traveler was shown holds a control character', () => {
  /** ada names a door that is none, with control characters in the word: the refusal names the word as it was sent. */
  const door = `seed 7\ngames hub trivia\nada! door no${US}wh${DEL}ere\n`;

  it('whatever the file asserts, it fails at the step: FAIL names the step, the traveler and the line, each character as its escape, exit code 1', async () => {
    const { code, lines } = await run(['-'], `${door}  + did you mean\n`);
    expect(lines[0]).toMatch(/^FAIL -:3\s+ada! door no\\u001fwh\\u007fere\s+ada was shown a control character.*"No Game or Room \\"no\\u001fwh\\u007fere\\" here/);
    expect(lines.filter((line) => CONTROL.test(line))).toEqual([]);
    expect(lines.at(-1)).toMatch(/^1 file · 0 passed · 1 failed · 0 skipped · 1 asserts/);
    expect(code).toBe(1);
  });

  it('a line of the file still reads what was sent, and not what is printed: under that step ~ [^\\x1f] fails, ~ \\x1f holds, and - of the six characters of the escape holds', async () => {
    const { code, lines } = await run(['--show', '-'], `${door}  ~ ^[^\\x1f]*ere[^\\x1f]*$\n  ~ no\\x1fwh\\x7fere\n  - no\\u001fwh\n`);
    expect(lines).toContain('  FAIL ~ ^[^\\x1f]*ere[^\\x1f]*$');
    expect(lines).toContain('  ok   ~ no\\x1fwh\\x7fere');
    expect(lines).toContain('  ok   - no\\u001fwh');
    expect(lines.find((line) => line.startsWith('FAIL'))).toMatch(/^FAIL -:3\s+ada! door /);
    expect(code).toBe(1);
  });

  it('run --show and the transcript it keeps: the step line and what was shown under it hold each escape, and no control character', async () => {
    const { lines, home } = await run(['--show', '-'], `${door}  + did you mean\n`);
    const kept = readFileSync(join(home, 'runs', 'stdin.txt'), 'utf8').trimEnd().split('\n');
    for (const shown of [lines, kept]) {
      expect(shown[0]).toBe('ada! door no\\u001fwh\\u007fere');
      expect(shown[1]).toMatch(/^ {2}\| No Game or Room "no\\u001fwh\\u007fere" here/);
      expect(shown.filter((line) => CONTROL.test(line))).toEqual([]);
    }
    expect(lines.slice(0, kept.length)).toEqual(kept);
  });

  it('what another traveler is shown next counts too: FAIL at the line that reads it, which names that traveler, exit code 1', async () => {
    const start = 'seed 7\ngames hub round-unprintable\nada> enter round-unprintable\nbo> enter {ada.room}\n';
    const { code, lines } = await run(['-'], `${start}ada> nudge\n  - psst\n  bo + psst\n`);
    expect(lines[0]).toMatch(/^FAIL -:7\s+bo \+ psst\s+bo was shown a control character.*psst\\u001fpsst"/);
    expect(code).toBe(1);
  });

  it('a file in which nobody is shown one passes: the same door, named in letters', async () => {
    const { code, lines } = await run(['-'], 'seed 7\ngames hub trivia\nada! door nowhere\n  ~ ^[^\\x1f]*nowhere[^\\x1f]*$\n');
    expect(lines[0]).toMatch(/^ok\s+-\s+1 steps · 1 asserts$/);
    expect(code).toBe(0);
  });
});

describe('threshold run names every line of a file that fails, and not the first alone', () => {
  const failing = (lines: string[]): (string | undefined)[] => lines.filter((line) => line.startsWith('FAIL ')).map((line) => /^FAIL \S+:(\d+)\s/.exec(line)?.[1]);

  it('a file whose lines 11 and 14 fail: FAIL <file>:11 and FAIL <file>:14, then the transcript and the --keep --until of the first, the file failed once, exit code 1', async () => {
    const file = join(mkdtempSync(join(process.env.THRESHOLD_HOME ?? '', 'two-')), 'two.scn');
    const text = [
      '# lines 11 and 14 of this file do not hold',
      'seed 7',
      'games hub poke',
      'ada> enter poke',
      '  + here: ada (you)',
      '  can poke',
      'bo> enter {ada.room}',
      'ada> poke',
      '  + score 0 → 1',
      '  bo + ada: score 0 → 1',
      '  @ ada.score = 2',
      'ada> poke',
      '  + score 1 → 2',
      '  - score 1 → 2',
      '  @ ada.score = 2',
    ];
    writeFileSync(file, `${text.join('\n')}\n`);
    const reply = await run([file]);
    expect(reply.lines).toEqual([
      expect.stringMatching(/^FAIL two\.scn:11\s+@ ada\.score = 2\s+but the server holds ada\.score = 1$/),
      expect.stringMatching(/^FAIL two\.scn:14\s+- score 1 → 2\s+but ada was shown: "score 1 → 2"$/),
      expect.stringMatching(/^\s+transcript \S+ \(\d+ lines\) · reproduce: threshold run --keep --until 11 \S+two\.scn$/),
      expect.stringMatching(/^1 file · 0 passed · 1 failed · 0 skipped · 8 asserts · /),
    ]);
    expect(readFileSync(join(reply.home, 'runs', 'two.txt'), 'utf8')).toMatch(/\n {2}FAIL @ ada\.score = 2\nada> poke\n(?: {2}\| .*\n)+ {2}ok {3}\+ score 1 → 2\n {2}FAIL - score 1 → 2\n {2}ok {3}@ ada\.score = 2\n$/);
    expect(reply.code).toBe(1);
  });

  it('each kind of line that only reads — +, -, ~, can, cannot, @, and what another traveler is shown next — is named where it fails, and the file goes on to its last line', async () => {
    const reads = ['  + nobody says this', '  - here: ada', '  ~ ^nothing like it$', '  can fly', '  cannot poke', '  @ ada.score = 9'];
    const reply = await run(['-'], ['seed 7', 'games hub poke', 'ada> enter poke', ...reads, 'bo> enter {ada.room}', 'ada> poke', '  + score 0 → 1', '  bo + nobody says this', '  @ ada.score = 1', ''].join('\n'));
    expect(failing(reply.lines)).toEqual(['4', '5', '6', '7', '8', '9', '13']);
    expect(reply.lines.filter((line) => line.includes('not played'))).toEqual([]);
    expect(readFileSync(join(reply.home, 'runs', 'stdin.txt'), 'utf8')).toMatch(/\n {2}FAIL bo \+ nobody says this\n {2}ok {3}@ ada\.score = 1\n$/);
    expect(reply.lines.at(-1)).toMatch(/^1 file · 0 passed · 1 failed · 0 skipped · 9 asserts · /);
    expect(reply.code).toBe(1);
  });

  it.each([
    ['a command that must be accepted and was refused', 'ada> overspend', /^FAIL -:5\s+ada> overspend\s+was refused: /, 'ada> poke\n  + score 1 → 2\n  @ ada.score = 2\n', /^\s+\S.* line 5\b.* 3 lines .*not played/],
    ['a command that must be refused and was accepted', 'ada! poke', /^FAIL -:5\s+ada! poke\s+was accepted: /, '  + score 1 → 2\n', /^\s+\S.* line 5\b.* 1 line .*not played/],
  ])('%s: the file stops there, after the lines above it that failed, and one line says how many lines were not played', async (_what, sends, named, rest, left) => {
    const reply = await run(['-'], `${start}ada> poke\n  + score 0 → 2\n${sends}\n${rest}`);
    expect(reply.lines).toEqual([
      expect.stringMatching(/^FAIL -:4\s+\+ score 0 → 2\s+but ada was shown: "score 0 → 1"/),
      expect.stringMatching(named),
      expect.stringMatching(left),
      expect.stringMatching(/^\s+transcript \S+ \(\d+ lines\) · reproduce: /),
      expect.stringMatching(/^1 file · 0 passed · 1 failed · 0 skipped · 1 asserts · /),
    ]);
    expect(readFileSync(join(reply.home, 'runs', 'stdin.txt'), 'utf8')).not.toMatch(/\n {2}(ok {3}|FAIL) \+ score 1 → 2\n/);
    expect(reply.code).toBe(1);
  });

  it('a file that stops at its last line left no line unplayed, and says nothing of it: its FAIL lines, the transcript and the summary', async () => {
    const reply = await run(['-'], `${start}ada> poke\n  + score 0 → 2\nada> overspend\n`);
    expect(failing(reply.lines)).toEqual(['4', '5']);
    expect(reply.lines).toHaveLength(4);
    expect(reply.lines.filter((line) => line.includes('not played'))).toEqual([]);
    expect(reply.code).toBe(1);
  });

  it('a step whose sender was shown a control character is named and the file goes on: the step, each line under it that fails, and a line that fails after it', async () => {
    const reply = await run(['-'], `seed 7\ngames hub trivia\nada! door no${US}where\n  + nobody says this\n  + No Game or Room\nada! door nowhere\n  + nor this\n`);
    expect(failing(reply.lines)).toEqual(['3', '4', '7']);
    expect(reply.lines[0]).toMatch(/^FAIL -:3\s+ada! door no\\u001fwhere\s+ada was shown a control character/);
    expect(reply.lines.at(-1)).toMatch(/^1 file · 0 passed · 1 failed · 0 skipped · 3 asserts · /);
    expect(reply.code).toBe(1);
  });
});
