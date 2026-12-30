import { existsSync, writeFileSync } from 'node:fs';
import { readProfile, readSession } from '../files';
import { UsageError, type Io } from '../io';
import { parse } from '../scenario/parse';

export const card =
  'record <file.scn>             write what this home sent since threshold up — each do and play command, each advance, NAME> look for the first look, wait, play or watch of a name, and units NAME imperial for a name whose profile asks for units — as a scenario file that threshold run plays again; add at least one assertion to it';

export default function (args: string[], io: Io): number {
  const [file, more] = args;
  if (file === undefined || more !== undefined || file.startsWith('-')) throw new UsageError('threshold record <file.scn>');

  const lines = readSession(io.home).filter((line) => !/^clock \w+$/.test(line));
  const scenario = parse(lines.join('\n'));
  if ('refused' in scenario) {
    io.out(`the session log of this home cannot be written as a scenario file: its line ${scenario.line} is ${scenario.refused}`);
    return 1;
  }
  if (scenario.steps.length === 0) {
    io.out('nothing to record: no command was sent from this home since its server was started · threshold do --as NAME "<command>" sends one');
    return 1;
  }
  if (existsSync(file)) {
    io.out(`${file} is there already, and record writes a new file: name another, or remove that one`);
    return 1;
  }

  const note = `# recorded from the commands sent in ${io.home}, one after another: a race narrower than a tenth of a second is not reproduced`;
  const travelers = new Set(scenario.steps.flatMap((step) => (step.kind === 'command' ? [step.name] : [])));
  const asked = [...travelers].flatMap((name) => {
    const { units } = readProfile(io.home, name);
    return units === undefined ? [] : [`units ${name} ${units}`];
  });
  const first = (scenario.steps[0]?.line ?? 1) - 1;
  writeFileSync(file, `${[note, ...lines.slice(0, first), ...asked, ...lines.slice(first)].join('\n')}\n`);
  const seed = lines.some((line) => /^seed \d+$/.test(line)) ? `seed ${scenario.seed}` : 'no seed (threshold up did not start the server from this home: the file plays with seed 1)';
  io.out(`wrote ${scenario.steps.length} steps · ${travelers.size} travelers · ${seed} · ${scenario.asserts} assertions — add at least one; a file with none fails`);
  return 0;
}
