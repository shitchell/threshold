const LETTERS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';
const CODES = LETTERS.length ** 4;

/** The n-th join code, counted from 0: `AAAA`, `AAAB`, and so on to `ZZZZ`. */
function letters(n: number): string {
  let code = '';
  for (let rest = n; code.length < 4; rest = Math.floor(rest / LETTERS.length)) {
    code = LETTERS.charAt(rest % LETTERS.length) + code;
  }
  return code;
}

/**
 * A Room's join code: four letters that no `live` Room of the Realm has.
 * `random` gives a number from 0 up to 1, so a seeded generator repeats its codes.
 */
export function joinCode(random: () => number, live: Pick<ReadonlySet<string>, 'has'>): string {
  const drawn = Math.floor(random() * CODES);
  for (let step = 0; step < CODES; step++) {
    const code = letters((drawn + step) % CODES);
    if (!live.has(code)) return code;
  }
  throw new Error('every join code is in use');
}

/**
 * The id of a Realm's next item of one type: `apple-1`, then `apple-2`.
 * `made` is that Realm's count of items by type, and this call adds one to it.
 */
export function instanceId(made: Map<string, number>, type: string): string {
  const n = (made.get(type) ?? 0) + 1;
  made.set(type, n);
  return `${type}-${n}`;
}

/** The id of a Room's n-th unit: `r41`. */
export function unitId(n: number): string {
  return `r${n}`;
}

/** The id of the k-th effect of a Room's n-th unit, counted from 1: `r41.3`. */
export function effectId(n: number, k: number): string {
  return `${unitId(n)}.${k}`;
}

/** What starts the id of every traveler's thing: a control character, which no name holds. An id that a spine writes does not begin with it, and one that a Game writes is taken not to. */
const TRAVELER = '\u001f';

/**
 * The id of the thing a traveler is in a Room, from their name. An id that a spine or a Game writes — a poll's card
 * `A`, a world's `troll` — is that thing's alone: in one Room no traveler and no thing share an id, whatever a
 * traveler is called.
 */
export function travelerId(name: string): string {
  return `${TRAVELER}${name}`;
}

/** The name of the traveler whose thing has this id; nothing, where it is the id of another thing or no id. */
export function travelerOf(id: string | undefined): string | undefined {
  return id?.startsWith(TRAVELER) ? id.slice(TRAVELER.length) : undefined;
}

/** What a line calls the thing of this id where the thing is not there to give its name: a traveler by their name, and any other thing by the id it was given. */
export function called(id: unknown): string {
  const given = String(id);
  return travelerOf(given) ?? given;
}
