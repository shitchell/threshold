// Proof game for the v2 surface: the survival sketch restated with no ESCAPES.d.ts. Written by v2's author. It is not a measurement.
import { game, fx, int } from 'threshold'

export default game({
  world: {
    kind: 'first-person',
    size: '2000m',
    things: {
      chest: { piece: 'chest', count: 40, every: '2h', holds: { roll: [2, 6], of: { pistol: 1, 'ammo-9mm': 4, 'canned-beans': 4, 'spoiled-meat': 2, bandage: 2, 'cash-bill': 8 } } },
      zombie: { piece: 'zombie', count: 60, every: '15min', health: 60, confers: { damage: 15 } },
    },
  },
  metrics: { hunger: int({ scope: 'game', range: [0, 100], drift: { by: 1, every: '3min' } }) },
  items: { lend: ['wallet'] },
  core: { vitality: 'health', acquire: { limit: '40L' } },
  conditions: { poisoned: { endsOn: 'eliminate' }, starving: { while: { metric: 'hunger', atLeast: 100 }, pace: '30s', confers: { damage: 2 } } },
  interpret: { vitality: { also: c => [c.item.is('food') && fx.add(c.who, 'hunger', -c.amount)] } },
  actions: { 'loot all': { target: 'chest', do: c => c.target.contents.map(i => fx.attempt(fx.move(i, c.target, c.who))) } },
  on: { eliminate: { traveler: c => [fx.drop(c.who), fx.heal(c.who, 'full'), fx.set(c.who, 'hunger', 0)] } },
})
