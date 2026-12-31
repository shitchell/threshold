import { call } from './call';
import { homeOf } from './io';
import { printable } from './printable';
import { open } from './socket';

const [name, ...args] = process.argv.slice(2);

/** A line as this process prints it. The scenario runner judges what each of its calls was sent, and prints it itself: `THRESH_SENT=1`, which it sets for them, leaves every line as it is. */
const shown = process.env.THRESH_SENT === '1' ? (line: string) => line : printable;

process.exitCode = await call(name, args, {
  out: (line, asItIs) => console.log(asItIs ? line : shown(line)),
  err: (line) => console.error(shown(line)),
  home: homeOf(process.env),
  url: process.env.THRESHOLD_URL,
  open,
  input: process.stdin,
  screen: process.stdin.isTTY && process.stdout.isTTY ? process.stdout : undefined,
});
