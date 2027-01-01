import { check } from '../../server/loader';
import type { Io } from '../io';

export const card = "check [GAME …] [--fixtures] [--carrying ITEM,…] [--set NAME=VALUE]   with no server, say whether each Game loads, and its six answers and door card (GAME: an id or a folder's path; none: all of games/; --carrying: what a use of each item would mean there; --fixtures: no GAME, but a line for each test Game of tests/fixtures/games/ — its id, its six answers, the things its world lays by id with the item each is, and whether it asks polls, whose cards are things too — to find the fixture that fits before writing one more)";

export default async function (args: string[], io: Io): Promise<number> {
  const { lines, code } = await check(args, process.cwd());
  for (const line of lines) (code === 2 ? io.err : io.out)(line);
  return code;
}
