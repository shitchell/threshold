import { nearest } from './nearest';

/**
 * The loader's three settings, declared as ARCHITECTURE.md section 4's table declares a setting: name, default, meaning.
 * Each is a switch, read where the loader decides.
 */
export const declared = {
  requireWrittenCore: { default: false, meaning: 'refuse a Game that leaves a core answer to its spine' },
  refusedGameStopsBoot: { default: false, meaning: 'a refused Game stops the server from starting' },
  strictNames: { default: false, meaning: 'a name that only changes presentation and resolves to nothing refuses the Game, where it would warn' },
} as const;

export type LoaderSettings = { [Name in keyof typeof declared]: boolean };

export const defaults: LoaderSettings = { requireWrittenCore: declared.requireWrittenCore.default, refusedGameStopsBoot: declared.refusedGameStopsBoot.default, strictNames: declared.strictNames.default };

const isName = (name: string): name is keyof LoaderSettings => Object.hasOwn(declared, name);

/** The defaults with each `name=value` over them, or why one of them cannot be read. */
export function withSet(pairs: string[]): LoaderSettings | { refused: string } {
  const settings = { ...defaults };
  for (const pair of pairs) {
    const [name = '', value] = pair.split('=');
    if (!isName(name)) return { refused: `no setting ${JSON.stringify(name)} · did you mean ${nearest(name, Object.keys(declared))}?` };
    if (value !== 'true' && value !== 'false') return { refused: `${name} is a switch · write ${name}=true or ${name}=false` };
    settings[name] = value === 'true';
  }
  return settings;
}
