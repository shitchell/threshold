import { readUses } from '../files';
import type { Io } from '../io';

export const card = 'usage                         print the used: line of a FRICTION block, from every call made in this home';

function median(sorted: number[]): number {
  const middle = sorted.length / 2;
  return sorted.length % 2 === 1 ? (sorted[Math.floor(middle)] as number) : ((sorted[middle - 1] as number) + (sorted[middle] as number)) / 2;
}

export default function (_args: string[], io: Io): number {
  const uses = readUses(io.home);
  if (uses.length === 0) {
    io.out('used: none');
    return 0;
  }

  const byName = new Map<string, { calls: number; refused: number }>();
  for (const use of uses) {
    const counted = byName.get(use.name) ?? { calls: 0, refused: 0 };
    counted.calls += 1;
    if (use.code === 1) counted.refused += 1;
    byName.set(use.name, counted);
  }
  const parts = [...byName]
    .sort(([a, x], [b, y]) => y.calls - x.calls || a.localeCompare(b))
    .map(([name, { calls, refused }]) => `${name}×${calls}${refused > 0 ? ` (${refused} refused)` : ''}`);
  const lines = median(uses.map((use) => use.lines).sort((a, b) => a - b));
  io.out(`used: ${parts.join(' · ')} · median ${lines} lines`);
  return 0;
}
