import type { Row } from './table';

/** A test on one thing's metric, as a Game writes it: data. */
export interface Test {
  metric: string;
  atMost?: number | undefined;
  atLeast?: number | undefined;
  is?: boolean | undefined;
}

/** The trigger that writing `vitality` brings built in (ARCHITECTURE.md 4.4): health at most 0 raises `eliminate`. A door warns by it, and an entry raises by it. */
export const AT_NO_HEALTH = { raise: 'eliminate', metric: 'health', atMost: 0 } as const;

/** A predicate over the whole Room. `everyoneAt` names a place or a zone. */
export type When = { everyone: Test } | { anyone: Test } | { everyoneAt: string };

/** Whether one thing meets a test: its flag is as asked, and its number inside each bound given. What was never written reads as 0, or as a flag that is down. */
export function meets({ metric, atMost, atLeast, is }: Test, row: Row): boolean {
  const value = row.values[metric];
  if (is !== undefined && (value ?? false) !== is) return false;
  const number = typeof value === 'number' ? value : 0;
  return (atMost === undefined || number <= atMost) && (atLeast === undefined || number >= atLeast);
}

/** Whether a predicate holds of the travelers who play in a Room. Of nobody, none holds. */
export function holds(when: When, travelers: Row[]): boolean {
  if (travelers.length === 0) return false;
  if ('everyone' in when) return travelers.every((row) => meets(when.everyone, row));
  if ('anyone' in when) return travelers.some((row) => meets(when.anyone, row));
  return travelers.every((row) => row.at === when.everyoneAt);
}
