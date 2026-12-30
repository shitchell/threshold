import { Unanswered } from '../../shared/client';
import type { ServerMessage } from '../../shared/wire';
import { say } from '../../shared/words';
import { arrive } from '../join';
import { UsageError, parse, seconds, type Io } from '../io';
import { printJson, printReply } from '../print';

export const card = 'wait [--as NAME] [--for change|turn|step|resolve] [--timeout 30s] [-v] [--json]   hold until it happens and print the events; exit code 3 when the timeout runs out first (--timeout 0s: print the backlog and return)';

const USAGE = 'threshold wait [--as NAME] [--for change|turn|step|resolve] [--timeout 30s] [-v] [--json]';

/** What a wait can hold for: any event at all, or an event of one kind. */
const AWAITED = ['change', 'turn', 'step', 'resolve'];

/** How long a wait holds where the call does not say. */
const TIMEOUT = '30s';

export default async function (args: string[], io: Io): Promise<number> {
  const { options, switches, rest } = parse(args, { options: ['--as', '--url', '--for', '--timeout'], switches: ['-v', '--json'] });
  const awaited = options['--for'] ?? 'change';
  if (rest.length > 0 || !AWAITED.includes(awaited)) throw new UsageError(USAGE);
  const timeout = seconds('--timeout', options['--timeout'] ?? TIMEOUT);

  const joined = await arrive(io, options);
  try {
    const heard: ServerMessage[] = [];
    let missed = 0;
    // It has happened once an event that is waited for was heard, and after it the commands that are possible since.
    const happened = await new Promise<boolean>((resolve, reject) => {
      let found = false;
      let settled = false;
      let over: NodeJS.Timeout | undefined;
      let owed: NodeJS.Timeout | undefined;
      const settle = (did: boolean) => {
        settled = true;
        clearTimeout(over);
        clearTimeout(owed);
        resolve(did);
      };
      joined.session.listen((message) => {
        heard.push(message);
        if (message.type === 'event' && (awaited === 'change' || message.kind === awaited)) found = true;
        if (message.type === 'commands' && found) settle(true);
      }, (error) => {
        clearTimeout(owed);
        reject(error);
      });
      missed = heard.length;
      if (settled) return;
      // Until it happens the wait holds for as long as it was asked to. Where it was in the backlog, the commands after it are an answer the server owes now.
      if (found) owed = setTimeout(() => reject(new Unanswered(joined.deadline)), joined.deadline * 1000);
      else over = setTimeout(() => settle(false), timeout * 1000);
    });

    if (switches.has('--json')) {
      printJson(io, heard);
    } else {
      const refusal = happened ? undefined : (await say('reply', 'timeout', { awaited, seconds: timeout }, joined.viewer)).join(' ');
      await printReply(io, joined, { missed: heard.slice(0, missed), since: heard.slice(missed), refusal, whole: switches.has('-v') });
    }
    return happened ? 0 : 3;
  } finally {
    joined.session.close();
  }
}
