import { readFileSync, readdirSync, statSync } from 'node:fs';
import { basename, join } from 'node:path';
import { UsageError, count, parse, type Io } from '../io';
import { runFile, type Ran } from '../scenario';

export const card =
  'run [--ws] [--show] [--keep [--until N]] <file.scn | folder | -> …   play each scenario file on a server of its own and say ok, or FAIL file:line with what was shown, once for each line that fails: a line that only reads is named and the file goes on, and at a command that was not answered as written the file stops and says how many lines were not played. A file is plain lines: seed 7 · games a b · set name=value · units bo imperial (what the surface of bo asks for) · ws (also through real processes, with the same transcript); ada> command (must be accepted) · ada! command (must be refused) · ada:companion! command and ada:companion> takeover (sent from a companion surface of the session of ada, held open to the end of the file) · stage! command (sent from a stage of the Room of the last sender) · advance 20s · restart; and under one of them + text · - text · ~ regex · bo + text (what bo is shown next: bo has sent a command before) · can <command> · cannot <command> · @ ada.score = 2 (also != > < has lacks). A # that starts a line or follows a space starts a note, and \\# writes a #. A file with no assertion fails, and so does one in which a traveler was shown a control character, whatever it asserts. --ws: only the files marked ws. --keep: one file, as far as line N, through real processes on a new server that is left up for this home, in place of the one that was up. --show: above the ok or FAIL of a file, each step line of it and under it what its sender was shown, with each assertion and how it ended — a file with no assertion is played for it, and still fails';

/** What was typed, where the file named is `-`. */
async function typed(input: NodeJS.ReadableStream | undefined): Promise<string> {
  let text = '';
  for await (const chunk of input ?? []) text += String(chunk);
  return text;
}

/** One scenario to run: the path it was named by — nothing for what was typed — and what it holds. */
interface Found {
  path?: string;
  text: string;
}

export default async function (args: string[], io: Io): Promise<number> {
  const { options, switches, rest } = parse(args, { options: ['--until'], switches: ['--keep', '--show', '--ws'] });
  const usage = new UsageError(`threshold ${card.split('   ')[0]} — --until goes with --keep, and --keep takes one file`);
  const keep = switches.has('--keep');
  if (rest.length === 0 || (options['--until'] !== undefined && !keep) || (keep && (rest.length !== 1 || switches.has('--ws')))) throw usage;
  const until = options['--until'] === undefined ? Infinity : count('--until', options['--until']);

  const found: Found[] = [];
  const empty: string[] = [];
  for (const named of rest) {
    if (named === '-') {
      if (keep) throw usage;
      found.push({ text: await typed(io.input) });
      continue;
    }
    const at = statSync(named, { throwIfNoEntry: false });
    if (at === undefined) throw new UsageError(`there is no file or folder ${named}`);
    if (!at.isDirectory()) {
      found.push({ path: named, text: readFileSync(named, 'utf8') });
      continue;
    }
    if (keep) throw usage;
    const inside = readdirSync(named, { recursive: true, encoding: 'utf8' }).filter((file) => file.endsWith('.scn')).sort();
    if (inside.length === 0) empty.push(named);
    found.push(...inside.map((file) => ({ path: join(named, file), text: readFileSync(join(named, file), 'utf8') })));
  }

  for (const folder of empty) io.out(`no scenario file: ${folder} holds no .scn file`);
  const stems = new Map<string, number>();
  const ran: Ran[] = [];
  for (const { path, text } of found) {
    const stem = path === undefined ? 'stdin' : basename(path, '.scn');
    const nth = (stems.get(stem) ?? 0) + 1;
    stems.set(stem, nth);
    const result = await runFile(path === undefined ? '-' : basename(path), text, {
      home: io.home,
      path,
      stem: nth === 1 ? stem : `${stem}-${nth}`,
      processes: true,
      onlyWs: switches.has('--ws'),
      keep: keep ? { until } : undefined,
      show: switches.has('--show'),
    });
    for (const line of result.lines) io.out(line);
    ran.push(result);
  }

  const of = (...verdicts: Ran['verdict'][]) => ran.filter((each) => verdicts.includes(each.verdict)).length;
  const [passed, failed] = [of('ok', 'kept'), of('FAIL')];
  const printed = ran.flatMap((each) => each.printed).sort((a, b) => a - b);
  const median = printed[Math.floor((printed.length - 1) / 2)] ?? 0;
  const asserts = ran.reduce((sum, each) => sum + each.asserts, 0);
  io.out(`${ran.length} file${ran.length === 1 ? '' : 's'} · ${passed} passed · ${failed} failed · ${of('skipped')} skipped · ${asserts} asserts · median ${median} lines per command`);
  return failed === 0 && passed > 0 && empty.length === 0 ? 0 : 1;
}
