import { fx, game, int } from 'threshold'

// A hub whose greeting never ends once it is armed: `enter` raises `whirl`, which goes round for ever, so the unit of
// whoever lands then runs away.
export default game({
  listed: false,
  world: { kind: 'hall' },
  state: { armed: false, landed: 0 },
  metrics: { visits: int() },
  actions: {
    arm: { do: () => [fx.patch({ armed: true })] },
  },
  on: {
    enter: c => [fx.add(c.who, 'visits', 1), fx.patch({ landed: c.state.landed + 1 }), fx.say('{who} is greeted.'), fx.raise('whirl')],
    whirl: c => (c.state.armed ? [fx.raise('whirl')] : []),
  },
})
