import { check } from '../../server/loader';
import type { Io } from '../io';

export const card = "check [GAME …] [--carrying ITEM,…] [--set NAME=VALUE]   with no server, say whether each Game loads, and its six answers and door card (GAME: an id or a folder's path; none: all of games/; --carrying: what a use of each item would mean there)";

export default async function (args: string[], io: Io): Promise<number> {
  const { lines, code } = await check(args, process.cwd());
  for (const line of lines) (code === 2 ? io.err : io.out)(line);
  return code;
}
