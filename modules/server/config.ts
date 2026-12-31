import { existsSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
import { declared as clientSettings } from '../shared/client/settings';
import { families as conditionFamilies } from './conditions/settings';
import { declared as matcherSettings } from '../shared/commands/settings';
import { declared as dispatchSettings } from './dispatch/settings';
import { declared as itemSettings } from './items/settings';
import { declared as loaderSettings } from './loader/settings';
import { declared as metricSettings } from './metrics/settings';
import { read, type Node } from './node';
import { declared as roomSettings } from './rooms/settings';
import { declared as roundsSettings } from './spines/rounds/settings';
import { declared as surfaceSettings } from './surfaces/settings';

/** The settings of `threshold.config.ts`: each one's default, what it means, and its values where only some are built. */
export const settings = {
  realmName: { default: 'LAN', meaning: 'the name of the Realm this server makes, as every surface that joins is told it' },
  store: { default: 'memory', meaning: 'where committed units are kept; memory forgets everything at a restart', oneOf: ['memory'] },
  hub: { default: '', meaning: 'the id of the Game a traveler lands in; left empty, the only Game that is not listed' },
  backlogSize: { default: 200, meaning: 'how many events are kept for a session between its commands, the latest last' },
  ...loaderSettings,
  ...itemSettings,
  ...dispatchSettings,
  ...metricSettings,
  ...roomSettings,
  ...roundsSettings,
  ...surfaceSettings,
  ...clientSettings,
  ...matcherSettings,
} satisfies Record<string, { default: string | boolean | number; meaning: string; oneOf?: string[] }>;

/** The families of settings: each is every name `<family>.<id>`, for an id that is not known in advance — a condition of the library. */
export const families = { ...conditionFamilies } satisfies Record<string, { default: string; meaning: string; oneOf: string[] }>;

export type SettingName = keyof typeof settings;
/** The value of every setting: a text, a switch, or a count. */
export type Config = { [Name in SettingName]: (typeof settings)[Name]['default'] extends boolean ? boolean : (typeof settings)[Name]['default'] extends number ? number : string };

/** What a server is started with — `threshold.config.ts`, or the Games it is told to load — cannot be used. Its message is plain words, and the server does not start. */
export class ConfigError extends Error {}

const names = Object.keys(settings) as SettingName[];

/**
 * The value of every setting, given what `threshold.config.ts` default-exports (nothing, when there is no file).
 * `THRESH_STRICT=1` in the environment switches `strictRules` on, whatever the file says.
 */
export function configure(written: unknown): Config {
  return { ...asWritten(written), ...(process.env.THRESH_STRICT === '1' ? { strictRules: true } : {}) };
}

function asWritten(written: unknown): Config {
  const config: Record<string, string | boolean | number> = Object.fromEntries(names.map((name) => [name, settings[name].default]));
  if (written === undefined) return config as Config;
  if (typeof written !== 'object' || written === null) throw new ConfigError('threshold.config.ts must default-export an object');
  const block = (written as { settings?: unknown }).settings ?? {};
  if (typeof block !== 'object' || block === null) throw new ConfigError('`settings` in threshold.config.ts must be an object of names and values');

  for (const [name, value] of Object.entries(block)) {
    const family = Object.entries(families).find(([prefix]) => name.startsWith(`${prefix}.`) && name.length > prefix.length + 1)?.[1];
    if (family !== undefined) {
      if (typeof value !== 'string' || !family.oneOf.includes(value)) throw new ConfigError(`threshold.config.ts sets ${name} to ${JSON.stringify(value)}, and it can only be: ${family.oneOf.join(', ')}.`);
      config[name] = value;
      continue;
    }
    if (!Object.hasOwn(settings, name)) {
      throw new ConfigError(`threshold.config.ts sets ${JSON.stringify(name)}, and there is no such setting. The settings are: ${names.join(', ')}.`);
    }
    const declared: { default: string | boolean | number; oneOf?: string[] } = settings[name as SettingName];
    if (typeof value !== typeof declared.default) {
      throw new ConfigError(`threshold.config.ts sets ${name} to ${JSON.stringify(value)}, and it must be a ${typeof declared.default}.`);
    }
    if (declared.oneOf !== undefined && !declared.oneOf.includes(value as string)) {
      throw new ConfigError(`threshold.config.ts sets ${name} to ${JSON.stringify(value)}, and it can only be: ${declared.oneOf.join(', ')}.`);
    }
    config[name] = value as string | boolean | number;
  }
  return config as Config;
}

/** What the file default-exports, or nothing when there is no such file. */
export async function readConfigFile(file: string): Promise<unknown> {
  if (!existsSync(file)) return undefined;
  return ((await import(pathToFileURL(file).href)) as { default?: unknown }).default ?? {};
}

/** A setting as it is at one node: read up the tree to the Realm, whose shared state holds the settings. */
export function setting<Name extends SettingName>(at: Node, name: Name): Config[Name] {
  return read(at, name) as Config[Name];
}
