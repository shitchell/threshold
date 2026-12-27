import { budget, fx, game } from 'threshold'

export default game({
  world: { kind: 'hall' },
  state: { pokes: 0 },
  metrics: { coins: budget({ start: 1 }) },
  actions: {
    poke: { do: c => [fx.add(c.who, 'score', 1)] },
    // The second effect fails, for nobody holds two coins: the first is undone with it.
    overspend: { do: c => [fx.add(c.who, 'score', 1), fx.add(c.who, 'coins', -2)] },
    // The same spend as a best-effort group: it does not happen, and the effect before it stands.
    try: { do: c => [fx.add(c.who, 'score', 1), fx.attempt(fx.add(c.who, 'coins', -2))] },
    // A patch to a key the state does not declare: the compiler is told to look away, and the server refuses it.
    typo: { do: () => [fx.patch({ pokse: 1 } as never)] },
  },
})
