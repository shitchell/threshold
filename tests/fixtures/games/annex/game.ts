import { flag, fx, game, int } from 'threshold'

// A second Game for the metrics' own tests: it shares `renown` with the vault, asks for a `luck` of another kind, and
// keeps a metric of its own that the vault tries to write.
export default game({
  world: { kind: 'hall' },
  metrics: {
    renown: int({ scope: 'shared' }),
    luck: flag({ scope: 'shared' }),
    keys: int({ scope: 'realm' }),
  },
  actions: {
    bow: { do: c => [fx.add(c.who, 'renown', 1)] },
  },
})
