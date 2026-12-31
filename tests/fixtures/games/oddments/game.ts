import { fx, game } from 'threshold'

// A whistle lies here: an item of the fixture library `tests/fixtures/library/odd`, whose definition holds a key and a verb the server does not know.
export default game({
  world: { kind: 'hall', things: { whistle: { item: 'whistle' } } },
  actions: {
    grab: { target: c => c.world.things().filter(thing => thing.kind !== 'traveler'), do: c => [fx.must(fx.take(c.who, c.target))] },
  },
})
