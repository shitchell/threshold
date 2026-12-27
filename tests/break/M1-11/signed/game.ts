import { fx, game } from 'threshold'

// Who has signed, kept as a set: state that can be copied, and so the loader takes it.
export default game({
  world: { kind: 'hall' },
  state: { seen: new Set<string>() },
  actions: {
    sign: { do: c => [fx.patch({ seen: new Set([...c.state.seen, c.who.id]) })] },
    // Listed for a traveler once the set holds them.
    signed: { when: c => c.state.seen.has(c.who.id), do: () => [fx.say('{who} has signed.')] },
  },
})
