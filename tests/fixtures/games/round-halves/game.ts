import { fx, game, budget } from 'threshold'

// Rounds that pay what is not whole: a wrong pick gives the next seat half a point, and a right one gives the picker one and a half. From the second round on, a pick moves, under the step's seal, a score that already holds a fraction. And half a point anybody may give the next seat: an action of the Game's own, which no step seals.
export default game({
  players: [2, 8],
  metrics: { guesses: budget({ start: 1, renew: 'round' }) },
  actions: {
    tip: { do: c => [fx.add(c.who.opponent, 'score', 0.5)] },
  },
  rounds: {
    each: [
      { question: 'One or two?', choices: ['One', 'Two'], right: 0 },
      { question: 'Two or one?', choices: ['Two', 'One'], right: 1 },
      { question: 'One or three?', choices: ['One', 'Three'], right: 0 },
    ],
    steps: {
      guess: { kind: 'poll', costs: 'guesses', lasts: '5min', on: { right: c => [fx.add(c.who, 'score', 1.5)], wrong: c => [fx.add(c.who.opponent, 'score', 0.5)] } },
      reveal: { kind: 'reveal' },
    },
  },
})
