import { fx, game, budget } from 'threshold'

// Rounds where the picker and the one paid are two travelers: a wrong pick gives the next seat a point. And a point anybody may give themself: an action of the Game's own, which no step seals.
export default game({
  players: [2, 8],
  metrics: { guesses: budget({ start: 1, renew: 'round' }) },
  actions: {
    gift: { do: c => [fx.add(c.who, 'score', 1)] },
  },
  rounds: {
    each: [
      { question: 'One or two?', choices: ['One', 'Two'], right: 0 },
      { question: 'Two or one?', choices: ['Two', 'One'], right: 1 },
    ],
    steps: {
      guess: { kind: 'poll', costs: 'guesses', lasts: '5min', on: { right: c => [fx.add(c.who, 'score', 1)], wrong: c => [fx.add(c.who.opponent, 'score', 1)] } },
      reveal: { kind: 'reveal' },
    },
  },
})
