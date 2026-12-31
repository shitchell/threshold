import { fx, game } from 'threshold'

// An apple lies here, and two ways of taking it that are undone: `fumble` is refused after the take has applied, and
// `snare` takes it and then raises an action that raises itself for ever, so that its whole unit is undone.
export default game({
  world: { kind: 'hall', things: { apple: { item: 'apple' } } },
  actions: {
    grab: { target: c => c.world.things().filter(thing => thing.kind !== 'traveler'), do: c => [fx.must(fx.take(c.who, c.target))] },
    fumble: { target: c => c.world.things().filter(thing => thing.kind !== 'traveler'), do: c => [fx.take(c.who, c.target), fx.refuse('It slips from your hand.')] },
    snare: { target: c => c.world.things().filter(thing => thing.kind !== 'traveler'), do: c => [fx.take(c.who, c.target), fx.raise('spin')] },
  },
  on: { spin: () => [fx.raise('spin')] },
})
