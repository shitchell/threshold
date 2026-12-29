import { fx, game, int } from 'threshold'

// A Game for the surfaces' own tests: a point everyone sees, a line said to one traveler, and a metric only its owner sees.
export default game({
  world: { kind: 'hall' },
  metrics: { stash: int({ visible: 'owner' }) },
  actions: {
    poke: { do: c => [fx.add(c.who, 'score', 1)] },
    shout: { do: c => [fx.say('{who} shouts.'), fx.say('for your ears only', c.who)] },
    hoard: { do: c => [fx.add(c.who, 'stash', 1), fx.say('{who} hides something.')] },
  },
})
