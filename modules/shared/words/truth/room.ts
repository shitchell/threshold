import type { Words } from '..';
import type { Outcome } from '../../view/blocks/result';
import { resolved } from '../block/result';

export type RoomTruth = {
  code: string;
  game: string;
  rev: number;
  status: string;
  seed: number;
  travelers: { name: string; presence: string; values: Record<string, number | boolean>; at?: string; marks?: string[] }[];
  outcome?: Outcome;
  /** It has ended: the travelers are those who had a seat in it. */
  ended?: boolean;
};

/** The most lines a Room is told in. */
const MOST = 25;

/** A Room in one line: its code and Game, its count of committed units, how it stands and whether it has ended, how many are in it or were, and the seed the server was started with. */
export function summary({ code, game, rev, status, travelers, seed, ended = false }: RoomTruth): string {
  return `${code} ${game} · r${rev} · ${status}${ended ? ' · ended' : ''} · ${travelers.length} ${ended ? 'were here' : 'here'} · seed ${seed}`;
}

/** A Room as the server holds it: its line, its outcome once it has one, and each traveler with how they are there and everything the Room keeps for them. */
const room: Words<RoomTruth> = (told) => {
  const head = [summary(told), ...(told.outcome === undefined ? [] : [`  ${resolved(told.outcome)}`])];
  const width = Math.max(0, ...told.travelers.map(({ name }) => name.length));
  const lines = told.travelers.map(({ name, presence, values, at, marks = [] }) => {
    const kept = [presence, ...Object.entries(values).map(([metric, value]) => `${metric} ${value}`), ...(at === undefined ? [] : [`at ${at}`]), ...(marks.length === 0 ? [] : [`marked ${marks.join(', ')}`])];
    return `  ${name.padEnd(width)}  ${kept.join(' · ')}`;
  });
  const room = MOST - head.length;
  const shown = lines.length > room ? lines.slice(0, room - 1) : lines;
  const left = lines.length - shown.length;
  return [...head, ...shown, ...(left === 0 ? [] : [`  … and ${left} more: threshold inspect traveler <name> shows one`])];
};

export default room;
