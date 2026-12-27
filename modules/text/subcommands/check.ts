import { check } from '../../server/loader';

/** `threshold check [game …]`: whether each Game loads, and its six answers. It needs no server. */
export default async function (args: string[]): Promise<number> {
  const { lines, code } = await check(args, process.cwd());
  for (const line of lines) (code === 2 ? console.error : console.log)(line);
  return code;
}
