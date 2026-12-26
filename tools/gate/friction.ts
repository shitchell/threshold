/** The shape of a FRICTION block (TESTING section 5, "The format"). */

const kinds = ['see', 'act', 'wait', 'setup', 'assert', 'debug', 'docs', 'cannot'];

export type Friction = { id: string; block: string; lines: number; cannot: number } | { refused: string };

/**
 * Finds the block that ends a reply and checks it: the header with any id after it, `used:`, `raw:` with a count,
 * then either `- none` or one line per friction. A friction line may go on, indented, on the lines after it.
 */
export function frictionBlock(text: string): Friction {
  const all = text.replace(/\s+$/, '').split('\n');
  const start = all.map((line) => /^## FRICTION\s+\S/.test(line)).lastIndexOf(true);
  if (start < 0) return { refused: 'no FRICTION block: no line "## FRICTION <id>" in what was piped in' };
  const [header = '', used = '', raw = '', ...rest] = all.slice(start).filter((line) => line.trim() !== '');
  if (!/^used: \S/.test(used)) return { refused: `the line after the header must be "used: …", and is "${used}"` };
  if (!/^raw: \d+$/.test(raw)) return { refused: `the line after used: must be "raw: <a count>", and is "${raw}"` };

  const frictions = rest.filter((line) => !/^\s/.test(line));
  const nothing = frictions.includes('- none');
  if (frictions.length === 0 || (nothing && frictions.length > 1)) {
    return { refused: 'after raw: comes either the one line "- none" or one line per friction, and never both' };
  }
  for (const [at, line] of rest.entries()) {
    if (/^\s/.test(line) || line === '- none') continue;
    let whole = line;
    for (let next = at + 1; /^\s/.test(rest[next] ?? ''); next += 1) whole += rest[next];
    const kind = /^- \[([a-z]+)\] /.exec(whole)?.[1];
    if (kind === undefined || !kinds.includes(kind)) return { refused: `not a friction line, "- [${kinds.join('|')}] …": "${line}"` };
    const missing = ['tool:', 'did:', 'wanted:'].find((field) => !whole.includes(field));
    if (missing !== undefined) return { refused: `a friction line needs ${missing}: "${line}"` };
    if (kind !== 'cannot' && !/\] \d+ calls? · /.test(whole)) return { refused: `a friction line needs "<n> calls ·" after its kind: "${line}"` };
  }
  return {
    id: header.replace(/^## FRICTION\s+/, '').trim(),
    block: all.slice(start).join('\n'),
    lines: nothing ? 0 : frictions.length,
    cannot: frictions.filter((line) => line.startsWith('- [cannot] ')).length,
  };
}
