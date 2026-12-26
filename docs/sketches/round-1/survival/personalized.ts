// personalized.ts — the same game; only what differs from plain.ts is said.
// Everything imported from 'threshold' is IMAGINED framework API. Nothing here runs.
import { extend, health } from 'threshold'
import plain, { hunger } from './plain'

export default extend(plain, {
  // 1. A weight limit in place of volume: all a traveler carries, 25 kg in total.
  //    Carried containers stop checking volume. Someone who arrives heavier keeps it all
  //    and simply cannot pick up more.
  core: { acquire: { limit: 'mass', max: 25 } },

  // 2. A custom HUD layout: slot -> modules. A metric handle means "the default meter for it".
  //    Modules not placed are not drawn; the inventory stays reachable whatever is written here.
  hud: {
    'top-left': ['minimap'],
    'bottom-left': [health, hunger, 'conditions'],
    'bottom-center': ['hotbar'],
    'bottom-right': ['held', 'load'], // held item with rounds left; carried kg against the limit
  },

  // 3. A custom gunshot sound: no code. The file assets/cues/shoot.ogg in this game's folder
  //    replaces the sound of the shared `shoot` cue; its muzzle flash stays the default.

  // 4. Zombies drop random loot: 0 to 2 rolls, left in a pile where the zombie fell.
  world: { scatter: { zombie: { drops: { roll: [0, 2], of: { '9mm-round': 5, 'cash-bill': 5, 'rotten-meat': 3 } } } } },
})
