import { budget, fx, game } from 'threshold'

/**
 * What an entry can set off, by who enters: `greet` is true of everybody who enters, for everybody starts with a coin,
 * and its rule goes a different way for each of five names. For anybody else it says one line.
 */
export default game({
  world: { kind: 'hall' },
  room: { keep: 'until-empty' },
  metrics: { coins: budget({ start: 1 }) },
  triggers: [{ metric: 'coins', atLeast: 1, raise: 'greet' }],
  actions: {
    poke: { do: c => [fx.add(c.who, 'score', 1)] },
  },
  on: {
    greet: c => {
      // A unit with no end: the rule raises itself, and no action is needed to start the circle.
      if (c.who.name === 'ada') return [fx.say('welcome, {who}'), fx.raise('greet', { who: c.who })]
      // A rule that throws.
      if (c.who.name === 'bob') throw new Error('the door is stuck')
      // A follow-on that fails at its last effect, for nobody holds two coins.
      if (c.who.name === 'cy') return [fx.say('{who} trips.'), fx.add(c.who, 'coins', -2)]
      // A follow-on that refuses.
      if (c.who.name === 'dee') return [fx.say('{who} knocks.'), fx.refuse('Not today.')]
      // The Room's end.
      if (c.who.name === 'eve') return [fx.resolve({ winner: c.who, because: 'First in.' })]
      return [fx.say('welcome, {who}')]
    },
  },
})
