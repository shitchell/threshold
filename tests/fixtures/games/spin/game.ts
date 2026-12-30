import { fx, game, int } from 'threshold'

// A Game whose rematch runs away: a trigger that is true of whoever has played raises `spin`, which goes round for
// ever while the Room is armed — and a rematch puts the Room's state back, armed.
export default game({
  world: { kind: 'hall' },
  room: { keep: 'until-empty' },
  state: { armed: true },
  metrics: { plays: int({ scope: 'game' }) },
  triggers: [{ metric: 'plays', atLeast: 1, raise: 'spin' }],
  actions: {
    disarm: { do: () => [fx.patch({ armed: false })] },
    mark: { do: c => [fx.add(c.who, 'plays', 1), fx.add(c.who, 'score', 1)] },
    finish: { do: c => [fx.resolve({ winner: c.who })] },
  },
  on: {
    spin: c => (c.state.armed ? [fx.raise('spin')] : []),
  },
})
