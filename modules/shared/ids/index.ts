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
