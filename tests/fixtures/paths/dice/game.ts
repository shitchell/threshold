import { budget, fx, game } from 'threshold'

// A Game for the tests of the dry run and of the strict check.
export default game({
  world: { kind: 'hall' },
  metrics: { coins: budget({ start: 1 }) },
  actions: {
    // A rule that is not pure: it asks the machine for a number, so two calls give two lists.
    roll: { do: () => [fx.say(`{who} rolls ${String(Math.random())}`)] },
    // A pure rule beside it: possible while a coin is left.
    spend: { do: c => [fx.add(c.who, 'coins', -1)] },
  },
})
