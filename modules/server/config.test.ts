import { describe, expect, it } from 'vitest';
import { ConfigError, configure } from './config';

describe('the settings of threshold.config.ts', () => {
  it('are their defaults when no file says otherwise', () => {
    expect(configure(undefined)).toEqual({ realmName: 'LAN', store: 'memory', hub: '', requireWrittenCore: false, refusedGameStopsBoot: false, effectLogUnits: 500, followOnBudget: 1000, backlogSize: 200 });
    expect(configure({})).toEqual({ realmName: 'LAN', store: 'memory', hub: '', requireWrittenCore: false, refusedGameStopsBoot: false, effectLogUnits: 500, followOnBudget: 1000, backlogSize: 200 });
  });

  it('a switch is set to true or false, and anything else is refused by its name', () => {
    expect(configure({ settings: { refusedGameStopsBoot: true } }).refusedGameStopsBoot).toBe(true);
    expect(() => configure({ settings: { refusedGameStopsBoot: 'yes' } })).toThrow(/refusedGameStopsBoot.*boolean/);
  });

  it('take the value the file gives', () => {
    expect(configure({ settings: { realmName: 'Attic' } }).realmName).toBe('Attic');
  });

  it('refuse a name that is not a setting, naming it and the settings there are', () => {
    expect(() => configure({ settings: { realName: 'Attic' } })).toThrow(ConfigError);
    expect(() => configure({ settings: { realName: 'Attic' } })).toThrow(/realName.*realmName/);
  });

  it('refuse a value of the wrong type', () => {
    expect(() => configure({ settings: { realmName: 7 } })).toThrow(/realmName/);
  });

  it('refuse a store that is not built', () => {
    expect(() => configure({ settings: { store: 'disk' } })).toThrow(/store.*memory/);
  });

  it('refuse a file that is not a settings block', () => {
    expect(() => configure({ settings: 'all of them' })).toThrow(ConfigError);
    expect(() => configure('LAN')).toThrow(ConfigError);
  });
});
