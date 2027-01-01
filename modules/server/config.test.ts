import { describe, expect, it, vi } from 'vitest';
import { ConfigError, configure } from './config';

describe('the settings of threshold.config.ts', () => {
  it('are their defaults when no file says otherwise', () => {
    expect(configure(undefined)).toEqual({ realmName: 'LAN', store: 'memory', hub: '', mintPerTravelerPerDay: 100, mintCapCounts: 'take-and-give', inventoryCapacity: '40L', library: 'library', aimAtSelf: false, requireWrittenCore: false, refusedGameStopsBoot: false, strictNames: false, effectLogUnits: 500, followOnBudget: 1000, strictRules: false, noHealthWhenPlayBegins: 'eliminate', triggersWhenEnterRefused: 'checked', displayDecimals: 0, scoreFraction: 'kept', metricDecimals: 9, publicView: 'auto', sealedToldTo: 'owner', openChangeUnderSeal: 'held', eliminationUnderSeal: 'held', backlogSize: 200, answerDeadline: '30s', grace: '30s', textLease: '120s', textAllowance: '10s', revealBeat: '5s', wordNamingBoth: 'refused', partOfAName: 'nobody' });
    expect(configure({})).toEqual({ realmName: 'LAN', store: 'memory', hub: '', mintPerTravelerPerDay: 100, mintCapCounts: 'take-and-give', inventoryCapacity: '40L', library: 'library', aimAtSelf: false, requireWrittenCore: false, refusedGameStopsBoot: false, strictNames: false, effectLogUnits: 500, followOnBudget: 1000, strictRules: false, noHealthWhenPlayBegins: 'eliminate', triggersWhenEnterRefused: 'checked', displayDecimals: 0, scoreFraction: 'kept', metricDecimals: 9, publicView: 'auto', sealedToldTo: 'owner', openChangeUnderSeal: 'held', eliminationUnderSeal: 'held', backlogSize: 200, answerDeadline: '30s', grace: '30s', textLease: '120s', textAllowance: '10s', revealBeat: '5s', wordNamingBoth: 'refused', partOfAName: 'nobody' });
  });

  it('THRESH_STRICT=1 in the environment switches strictRules on, whatever the file says; any other value leaves it as written', () => {
    vi.stubEnv('THRESH_STRICT', '1');
    expect(configure(undefined).strictRules).toBe(true);
    expect(configure({ settings: { strictRules: false } }).strictRules).toBe(true);
    vi.stubEnv('THRESH_STRICT', '0');
    expect(configure(undefined).strictRules).toBe(false);
    expect(configure({ settings: { strictRules: true } }).strictRules).toBe(true);
    vi.unstubAllEnvs();
  });

  it('a switch is set to true or false, and anything else is refused by its name', () => {
    expect(configure({ settings: { refusedGameStopsBoot: true } }).refusedGameStopsBoot).toBe(true);
    expect(() => configure({ settings: { refusedGameStopsBoot: 'yes' } })).toThrow(/refusedGameStopsBoot.*boolean/);
  });

  it('take the value the file gives', () => {
    expect(configure({ settings: { realmName: 'Attic' } }).realmName).toBe('Attic');
  });

  it('hold wordNamingBoth: refused where no file says otherwise, and thing or traveler where one does; any other value is refused with the three', () => {
    expect(configure(undefined).wordNamingBoth).toBe('refused');
    expect(configure({ settings: { wordNamingBoth: 'thing' } }).wordNamingBoth).toBe('thing');
    expect(configure({ settings: { wordNamingBoth: 'traveler' } }).wordNamingBoth).toBe('traveler');
    expect(() => configure({ settings: { wordNamingBoth: 'neither' } })).toThrow(/wordNamingBoth.*refused, thing, traveler/);
  });

  it('hold partOfAName: nobody where no file says otherwise, and traveler where one does; any other value is refused with the two', () => {
    expect(configure(undefined).partOfAName).toBe('nobody');
    expect(configure({ settings: { partOfAName: 'traveler' } }).partOfAName).toBe('traveler');
    expect(() => configure({ settings: { partOfAName: 'thing' } })).toThrow(/partOfAName.*nobody, traveler/);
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
