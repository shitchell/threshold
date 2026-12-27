/** How many single-letter changes turn one word into the other. */
function distance(a: string, b: string): number {
  let row = Array.from({ length: b.length + 1 }, (_, at) => at);
  for (let i = 1; i <= a.length; i++) {
    const next = [i];
    for (let j = 1; j <= b.length; j++) {
      next.push(Math.min((row[j] ?? 0) + 1, (next[j - 1] ?? 0) + 1, (row[j - 1] ?? 0) + (a[i - 1] === b[j - 1] ? 0 : 1)));
    }
    row = next;
  }
  return row[b.length] ?? 0;
}

/** The valid word nearest to the one that was given; the first of them where two are as near. */
export function nearest(word: string, valid: string[]): string | undefined {
  return valid.map((each) => ({ each, far: distance(word, each) })).sort((a, b) => a.far - b.far)[0]?.each;
}
