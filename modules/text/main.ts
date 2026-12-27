import { call } from './call';
import { homeOf } from './io';
import { open } from './socket';

const [name, ...args] = process.argv.slice(2);

process.exitCode = await call(name, args, {
  out: (line) => console.log(line),
  err: (line) => console.error(line),
  home: homeOf(process.env),
  url: process.env.THRESHOLD_URL,
  open,
  input: process.stdin,
  screen: process.stdin.isTTY && process.stdout.isTTY ? process.stdout : undefined,
});
