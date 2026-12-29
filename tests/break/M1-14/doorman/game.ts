import { budget, fx, game } from 'threshold'

/** A question put at the door: `greet` is true of everybody who enters, for everybody starts with a coin, and its rule asks. */
export default game({
  world: { kind: 'hall' },
  room: { keep: 'until-empty' },
  metrics: { coins: budget({ start: 1 }) },
  triggers: [{ metric: 'coins', atLeast: 1, raise: 'greet' }],
  actions: {
    poke: { do: c => [fx.add(c.who, 'score', 1)] },
  },
  on: {
    greet: c => [fx.ask(c.who, { say: ['Wipe your feet?'], yes: [fx.say('{who} wipes their feet.')] })],
  },
})
