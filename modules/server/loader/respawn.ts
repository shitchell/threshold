import type { Reason } from './judge';
import { tried } from './sample';
import type { Def } from './shape';

/**
 * Step 3's dry run of a respawn (N17, `v0:D46`): nobody is left alive at zero. A respawn refills borrowed health; with
 * real health `on.eliminate` says what they wake with, so it is run for one who is at zero — its rule, or of a table
 * of rules the one for a traveler — and the Game is refused unless it heals them or brings their health above zero.
 */
export function respawn(def: Def, mode: 'real' | 'borrowed'): Reason | undefined {
  if (mode === 'borrowed') return undefined;
  const written = def.on?.eliminate;
  const effects = tried(typeof written === 'object' ? written.traveler : written, def, { health: 0 }) ?? [];
  const wakes = effects.some(({ effect, metric, by, value }) => {
    if (effect === 'heal') return by === 'full' || (typeof by === 'number' && by > 0);
    if (metric !== 'health') return false;
    return effect === 'add' ? typeof by === 'number' && by > 0 : effect === 'set' && typeof value === 'number' && value > 0;
  });
  if (wakes) return undefined;
  return { code: 'contradiction', message: "eliminate: 'respawn' leaves real health at zero: the dry run of on.eliminate wakes nobody with any", hint: "heal them in on.eliminate, or write core.vitality.mode: 'borrowed'" };
}
