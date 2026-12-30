import { resolve } from 'node:path';
import { readConfigFile } from '../server/config';
import { declared } from '../shared/client/settings';
import { UsageError, seconds } from './io';

/**
 * The setting `answerDeadline` where this call runs, in seconds: what `THRESH_ANSWER_DEADLINE` says, or else the
 * `threshold.config.ts` of the folder the call is made in, or else its default. A value that is no time above
 * nothing is refused, by the place that holds it.
 */
export async function answerDeadline(): Promise<number> {
  const said = process.env.THRESH_ANSWER_DEADLINE;
  const written = said === undefined ? ((await readConfigFile(resolve('threshold.config.ts'))) as { settings?: { answerDeadline?: unknown } } | undefined)?.settings?.answerDeadline : undefined;
  const [where, value] = said !== undefined ? ['THRESH_ANSWER_DEADLINE', said] : written !== undefined ? ['answerDeadline in threshold.config.ts', String(written)] : ['answerDeadline', declared.answerDeadline.default];
  const deadline = seconds(where, value);
  if (deadline <= 0) throw new UsageError(`${where} needs a duration above nothing, such as 30s, and got ${JSON.stringify(value)}`);
  return deadline;
}
