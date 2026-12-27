import { existsSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
import { read, type Node } from './node';

/** The settings of `threshold.config.ts`: each one's default, what it means, and its values where only some are built. */
export const settings = {
  realmName: { default: 'LAN', meaning: 'the name of the Realm this server makes, as every surface that joins is told it' },
  store: { default: 'memory', meaning: 'where committed units are kept; memory forgets everything at a restart', oneOf: ['memory'] },
} satisfies Record<string, { default: string; meaning: string; oneOf?: string[] }>;

export type SettingName = keyof typeof settings;
export type Config = Record<SettingName, string>;

/** A `threshold.config.ts` that cannot be used. Its message is plain words, and the server does not start. */
export class ConfigError extends Error {}

const names = Object.keys(settings) as SettingName[];

/** The value of every setting, given what `threshold.config.ts` default-exports (nothing, when there is no file). */
export function configure(written: unknown): Config {
  const config = Object.fromEntries(names.map((name) => [name, settings[name].default])) as Config;
  if (written === undefined) return config;
  if (typeof written !== 'object' || written === null) throw new ConfigError('threshold.config.ts must default-export an object');
  const block = (written as { settings?: unknown }).settings ?? {};
  if (typeof block !== 'object' || block === null) throw new ConfigError('`settings` in threshold.config.ts must be an object of names and values');

  for (const [name, value] of Object.entries(block)) {
    if (!Object.hasOwn(settings, name)) {
      throw new ConfigError(`threshold.config.ts sets ${JSON.stringify(name)}, and there is no such setting. The settings are: ${names.join(', ')}.`);
    }
    const declared: { default: string; oneOf?: string[] } = settings[name as SettingName];
    if (typeof value !== typeof declared.default) {
      throw new ConfigError(`threshold.config.ts sets ${name} to ${JSON.stringify(value)}, and it must be a ${typeof declared.default}.`);
    }
    if (declared.oneOf !== undefined && !declared.oneOf.includes(value as string)) {
      throw new ConfigError(`threshold.config.ts sets ${name} to ${JSON.stringify(value)}, and it can only be: ${declared.oneOf.join(', ')}.`);
    }
    config[name as SettingName] = value as string;
  }
  return config;
}

/** What the file default-exports, or nothing when there is no such file. */
export async function readConfigFile(file: string): Promise<unknown> {
  if (!existsSync(file)) return undefined;
  return ((await import(pathToFileURL(file).href)) as { default?: unknown }).default ?? {};
}

/** A setting as it is at one node: read up the tree to the Realm, whose shared state holds the settings. */
export function setting(at: Node, name: SettingName): string {
  return read(at, name) as string;
}
