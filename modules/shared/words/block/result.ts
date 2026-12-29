import type { Words } from '..';
import type { Outcome } from '../../view/blocks/result';

/** Who won, in words; nothing where the outcome names nobody. */
function won({ winner, winners }: Outcome): string {
  if (winner !== undefined) return `${winner} wins.`;
  if (winners === undefined) return '';
  if (typeof winners === 'string') return `${winners} wins.`;
  return winners.length === 1 ? `${winners[0]} wins.` : `${winners.slice(0, -1).join(', ')} and ${winners.at(-1)} win.`;
}

/** An outcome in one line: who won, and its `because`. */
export function resolved(outcome: Outcome): string {
  const said = [won(outcome), outcome.because ?? ''].filter((part) => part !== '').join(' ');
  return said === '' ? 'RESOLVED' : `RESOLVED — ${said}`;
}

/** The result block: how the Room ended. */
const result: Words<{ outcome: Outcome }> = ({ outcome }) => [resolved(outcome)];

export default result;
