import { tell, type Question } from '../dev';
import { UsageError, count, parse, type Io } from '../io';

export const card = 'inspect room [CODE] | log CODE [--last N] [--failed] | traveler NAME   print what the server holds, with no visibility rule: a Room (none named: every live Room), the units it ran with how each effect ended (the last 10, or N; --failed: only what did not apply), a traveler. Only a server started with --dev answers: up starts one';

export default async function (args: string[], io: Io): Promise<number> {
  const { options, switches, rest } = parse(args, { options: ['--last', '--url'], switches: ['--failed'] });
  const [what, about, more] = rest;
  const usage = new UsageError(`threshold ${card.split('   ')[0]}`);
  const ofLog = options['--last'] !== undefined || switches.has('--failed');
  if (more !== undefined || (ofLog && what !== 'log')) throw usage;

  const questions: Record<string, () => Question> = {
    room: () => (about === undefined ? { ask: 'rooms' } : { ask: 'room', code: about }),
    log: () => {
      if (about === undefined) throw usage;
      return { ask: 'log', code: about, failed: switches.has('--failed'), ...(options['--last'] === undefined ? {} : { last: count('--last', options['--last']) }) };
    },
    traveler: () => {
      if (about === undefined) throw usage;
      return { ask: 'traveler', name: about };
    },
  };
  const question = what !== undefined && Object.hasOwn(questions, what) ? questions[what] : undefined;
  if (question === undefined) throw usage;
  return tell(io, options['--url'], question());
}
