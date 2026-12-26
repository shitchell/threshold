import { game, fx } from 'threshold'

export default game({
  world: {
    kind: 'text',
    start: 'cellar',
    places: {
      cellar: { text: 'A damp cellar. Stairs climb north.', exits: { north: 'hall' } },
      hall: { text: 'A long hall. An iron door fills the north wall. A foul smell drifts from the east.', exits: { south: 'cellar', east: 'lair' } },
      lair: { text: 'A cave littered with bones. The hall lies west.', exits: { west: 'hall' } },
    },
    things: {
      lantern: { item: 'lantern', at: 'cellar' },
      apple: { item: 'apple', at: 'cellar' },
      sword: { take: true, at: 'cellar', text: 'A short sword, notched but sharp.' },
      door: { at: 'hall', text: 'An iron door with a single keyhole.' },
      troll: { at: 'lair', text: 'A troll with a club. A key hangs on a cord round its neck.', health: 60, confers: { damage: 20 } },
      key: { take: true, text: 'A heavy iron key.' },
    },
  },
  core: { vitality: 'health' },
  actions: {
    attack: { target: 'troll', holding: 'sword', do: c => [fx.hurt(c.target, 20)] },
    unlock: { target: 'door', holding: 'key', do: () => [fx.resolve({ winners: 'everyone', because: 'The iron door swings open.' })] },
  },
  on: { eliminate: { troll: () => [fx.place('key', 'lair')] } },
})
