/**
 * Takes what every promise in an answer comes to, so that a rejection is left to nobody: the answer itself, or a place
 * of a list or of an effect in it. Every call of a Game's function passes what it answered through here — a rule in a
 * batch, and a rule the door tries where there is no batch.
 */
export function dropped(given: unknown, seen = new Set<unknown>()): void {
  if (typeof given !== 'object' || given === null || ArrayBuffer.isView(given) || seen.has(given)) return;
  seen.add(given);
  if (given instanceof Promise) given.catch(() => undefined);
  else Object.values(given).forEach((each) => dropped(each, seen));
}
