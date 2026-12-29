import type { Operator, Sign } from './parse';

/** Whether what was shown holds an assertion: `+` some line contains the text, `-` no line does, `~` some line matches. */
export function holds(lines: string[], sign: Sign, words: string): boolean {
  if (sign === '~') return lines.some((line) => new RegExp(words).test(line));
  return lines.some((line) => line.includes(words)) === (sign === '+');
}

/** What a value has: of a list, each member — by itself, or by its id, its type and its name; of a record, its keys. */
function members(value: unknown): string[] {
  if (Array.isArray(value)) {
    return value.flatMap((each: unknown) =>
      typeof each === 'object' && each !== null ? ['id', 'type', 'name'].flatMap((key) => (key in each ? [String((each as Record<string, unknown>)[key])] : [])) : [String(each)],
    );
  }
  return typeof value === 'object' && value !== null ? Object.keys(value) : [];
}

/** Whether a value the server holds is what an `@` line writes of it: `=` and `!=` by how it prints, `>` and `<` as numbers, `has` and `lacks` by what it has. */
export function compare(value: unknown, operator: Operator, expected: string): boolean {
  switch (operator) {
    case '=':
      return String(value) === expected;
    case '!=':
      return String(value) !== expected;
    case '>':
      return Number(value) > Number(expected);
    case '<':
      return Number(value) < Number(expected);
    case 'has':
      return members(value).includes(expected);
    case 'lacks':
      return !members(value).includes(expected);
  }
}

/** Where two transcripts part: the first line, counted from 0, that is not the same in both; nothing where they are the same. */
export function differ(one: string[], other: string[]): number | undefined {
  for (let at = 0; at < Math.max(one.length, other.length); at++) {
    if (one[at] !== other[at]) return at;
  }
  return undefined;
}
