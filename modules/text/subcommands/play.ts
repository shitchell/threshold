import { clearLine, createInterface, cursorTo } from 'node:readline';
import { Readable } from 'node:stream';
import { usage } from '../../shared/commands';
import type { ServerMessage } from '../../shared/wire';
import { complete } from '../complete';
import { arrive } from '../join';
import { UsageError, parse, type Io } from '../io';
import { eventLines, printReply } from '../print';
import { send } from '../send';

export const card = 'play [--as NAME]              a line-mode session that holds the socket: the view, then a prompt; what happens is printed as it happens; Tab completes, help lists the commands, Ctrl-D ends';

const PROMPT = '> ';

export default async function (args: string[], io: Io): Promise<number> {
  const { options, rest } = parse(args, { options: ['--as', '--url'] });
  if (rest.length > 0) throw new UsageError('threshold play [--as NAME]');

  const joined = await arrive(io, options);
  const { session, viewer } = joined;
  const commands = () => session.commands()?.commands ?? [];
  const typed = createInterface({
    input: io.input ?? Readable.from([]),
    ...(io.screen === undefined ? {} : { output: io.screen }),
    terminal: io.screen !== undefined,
    prompt: PROMPT,
    completer: (line: string) => complete(line, commands()),
  });

  // One thing at a time, in the order it came: a typed line and its answer, or an event and its line above the prompt.
  let work = Promise.resolve();
  let failed: unknown;
  const queue = (task: () => Promise<void>) => {
    work = work.then(task).catch((error: unknown) => {
      failed ??= error;
      typed.close();
    });
  };

  const before: ServerMessage[] = [];
  let joining = true;
  let answering = false;
  session.listen(
    (message) => {
      if (joining) return void before.push(message);
      // An event that comes while a typed line is being answered is printed with that answer.
      if (answering || message.type !== 'event') return;
      queue(async () => {
        const lines = await eventLines([message], viewer);
        if (io.screen !== undefined) {
          clearLine(io.screen, 0);
          cursorTo(io.screen, 0);
        }
        for (const line of lines) io.out(line);
        typed.prompt(true);
      });
    },
    (error) => {
      failed ??= error;
      typed.close();
    },
  );
  joining = false;

  queue(async () => {
    await printReply(io, joined, { missed: before, since: [], whole: true });
    typed.prompt();
  });
  typed.on('line', (line) =>
    queue(async () => {
      if (line.trim() === 'help' && !commands().some((command) => command.label === 'help')) {
        for (const command of commands()) io.out(usage(command));
      } else if (line.trim() !== '') {
        answering = true;
        const sent = await send(io, joined, line).finally(() => (answering = false));
        await printReply(io, joined, { missed: [], since: sent.received, refusal: sent.refusal, whole: false });
      }
      typed.prompt();
    }),
  );
  typed.on('SIGINT', () => typed.close());

  await new Promise<void>((ended) => typed.once('close', ended));
  await work;
  const closedHere = failed === undefined;
  session.close();
  if (!closedHere) throw failed;
  return 0;
}
