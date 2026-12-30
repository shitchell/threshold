import type { Words } from '..';

type Notice = { level: string; game?: string; code: string; message: string; hint: string };
type Told = { count: number; before: number; notices: Notice[] };

const counted = (count: number, what: string) => `${count} ${what}${count === 1 ? '' : 's'}`;

/**
 * The notices a server holds: the line that counts them, as a view counts them, and under it a line for each — error
 * or warning, its code, its Game, and its message, which names the rule or the key it is about, with its hint.
 */
const diagnostics: Words<Told> = ({ count, before, notices }) => [
  counted(count, 'server notice'),
  ...(before === 0 ? [] : [`… ${counted(before, 'notice')} before these, not shown: --last N shows the last N`]),
  ...notices.map(({ level, game, code, message, hint }) => `  ${level} ${code} · ${game ?? '—'} · ${message} — ${hint}`),
];

export default diagnostics;
