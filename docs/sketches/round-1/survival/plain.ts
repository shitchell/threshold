// plain.ts — Survival: a persistent open-world first-person survival game, every default accepted.
// Everything imported from 'threshold' is IMAGINED framework API. Nothing here runs.
import {
  game, metric, health, standard, notApplicable, during,
  spawn, respawn, set, change, damage, spend, destroy, apply, dropInventory,
} from 'threshold'

// The game's own hunger: kept per traveler between visits, climbs only while they are in the world.
export const hunger = metric('survival:hunger', { range: [0, 100], scope: 'game', drift: { by: +1, every: '1 min' } })

// What a chest holds: 2 to 6 rolls from a weighted list. The ids are shared item definitions.
const loot = { roll: [2, 6], of: { 'pistol': 1, '9mm-round': 8, 'apple': 4, 'canned-beans': 4, 'rotten-meat': 3, 'cash-bill': 10 } }

export default game({
  name: 'Survival',
  room: 'persistent', // one long-lived world; open join; people drop in and out
  timing: 'ticked',
  view: 'first-person', // brings walk / look / interact / use controls and the default HUD

  // The world as data: the server places these once, from the Room's seed. Sizes are metres.
  world: {
    size: 1000,
    scatter: {
      house: { count: 30 },
      chest: { count: 80, holds: loot, refill: '1 day' },
      zombie: { count: 50, respawn: '10 min' }, // library creature: hunts travelers, uses its `bite`
    },
  },

  // Conditions that act here. `poisoned` is carried in and out. `starving` is held only while
  // hunger is at 100, and never leaves this game.
  conditions: ['poisoned', during(hunger, '>=', 100, 'starving')],

  // The six things every game must address.
  core: {
    // Arriving dead: you wake at 20 health and keep your things. The door dry-runs this and says so.
    enter: (t) => [spawn(t), t.get(health) <= 0 && set(t, health, 20)],
    exit: standard,
    // Dying drops what you carry in a pile where you fell; then you start over at a spawn point.
    eliminate: (t) => [dropInventory(t), respawn(t)],
    resolve: notApplicable, // the world never ends
    acquire: standard, // into the first carried container that accepts it and has room; else fails
    vitality: standard, // health matters, ceiling 100, and health 0 raises `eliminate`
  },

  // What item (and creature) affordances mean here. Any other verb: "can't use that here".
  // Looting needs nothing: open / take / "take all" are default container actions, and take-all
  // is one best-effort move per item, so what does not fit simply stays in the chest.
  uses: {
    consume: ({ actor, item, confers }) => [
      destroy(item),
      change(actor, health, +confers.vitality),
      change(actor, hunger, -confers.vitality),
      item.is('spoiled') && apply(actor, 'poisoned'),
    ],
    shoot: ({ actor, needs, confers, target }) => [
      spend(actor, needs), // one round; none left: this fails and the whole shot is undone
      damage(target, confers.damage), // a miss has no target: not applicable, harmless
    ],
    bite: ({ confers, target }) => [damage(target, confers.damage)],
  },
})
