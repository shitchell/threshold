import type { Value } from '../metrics/kind';

const PREFIX = 'condition/';

/** What a condition is kept under among what a traveler carries: it lives on the traveler, at Realm scope, beside their metrics. */
export const keyOf = (id: string): string => `${PREFIX}${id}`;

/** The conditions a traveler carries, each by its id with what remains of it, in ticks (`v0:D58`): `true` where it lasts until something ends it. */
export function carriedOf(carried: Readonly<Record<string, Value>> | undefined): { id: string; left: number | true }[] {
  return Object.entries(carried ?? {}).flatMap(([key, left]) => (key.startsWith(PREFIX) && left !== false ? [{ id: key.slice(PREFIX.length), left }] : []));
}
