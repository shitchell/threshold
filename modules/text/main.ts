import { existsSync } from 'node:fs';

/** A subcommand is one file, `subcommands/<name>.ts`: its default export takes the words after its name and gives the exit code. */
type Subcommand = (args: string[]) => number | Promise<number>;

const [name, ...args] = process.argv.slice(2);
const file =
  name !== undefined && /^[a-z][a-z0-9-]*$/.test(name) ? new URL(`./subcommands/${name}.ts`, import.meta.url) : undefined;

if (file !== undefined && existsSync(file)) {
  const found = (await import(file.href)) as { default: Subcommand };
  process.exitCode = await found.default(args);
} else {
  const usage = 'usage: threshold <command> [arguments]';
  console.error(name === undefined ? usage : `${usage} · no command ${JSON.stringify(name)}`);
  process.exitCode = 2;
}
