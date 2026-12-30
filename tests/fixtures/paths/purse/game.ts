import { fx, game, int } from 'threshold'

// A Game for the tests of what an undone unit puts back: each act writes what its traveler carries, and `spin` then
// starts a circle with no end. Its Rooms take the acts of a tick as one unit.
export default game({
  world: { kind: 'hall' },
  room: { judge: 'tick-start' },
  core: { vitality: { ceiling: 3 } },
  metrics: { gold: int({ scope: 'game' }) },
  actions: {
    earn: { do: c => [fx.add(c.who, 'gold', 1)] },
    // Its two writes are a batch that applied before the unit is found to have no end.
    spin: { do: c => [fx.add(c.who, 'gold', 1), fx.add(c.who, 'health', -1), fx.raise('round', { who: c.who })] },
  },
  on: {
    round: c => [fx.raise('round', { who: c.who })],
  },
})
