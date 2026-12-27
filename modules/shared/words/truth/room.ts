import type { Words } from '..';

export type RoomTruth = {
  code: string;
  game: string;
  rev: number;
  status: string;
  seed: number;
  travelers: { name: string; presence: string; values: Record<string, number | boolean> }[];
};

/** The most lines a Room is told in. */
const MOST = 25;

/** A Room in one line: its code and Game, its count of committed units, how it stands, how many are in it, and the seed the server was started with. */
export function summary({ code, game, rev, status, travelers, seed }: RoomTruth): string {
  return `${code} ${game} · r${rev} · ${status} · ${travelers.length} here · seed ${seed}`;
}

/** A Room as the server holds it: its line, and under it each traveler with how they are there and every value the Room keeps for them. */
const room: Words<RoomTruth> = (told) => {
  const width = Math.max(0, ...told.travelers.map(({ name }) => name.length));
  const lines = told.travelers.map(({ name, presence, values }) => `  ${name.padEnd(width)}  ${[presence, ...Object.entries(values).map(([metric, value]) => `${metric} ${value}`)].join(' · ')}`);
  const shown = lines.length > MOST - 1 ? lines.slice(0, MOST - 2) : lines;
  const left = lines.length - shown.length;
  return [summary(told), ...shown, ...(left === 0 ? [] : [`  … and ${left} more: threshold inspect traveler <name> shows one`])];
};

export default room;
