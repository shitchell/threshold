import { fx, game, budget } from 'threshold'

// Rounds whose wrong pick runs away: `on.wrong` raises `wrong` again, for ever. And a result somebody may call while a step's clock runs.
export default game({
  players: [2, 8],
  metrics: { guesses: budget({ start: 1, renew: 'round' }) },
  actions: {
    finish: { do: c => [fx.resolve({ winner: c.who })] },
  },
  rounds: {
    each: [
      { question: 'One or two?', choices: ['One', 'Two'], right: 0 },
      { question: 'Two or one?', choices: ['Two', 'One'], right: 1 },
    ],
    steps: {
      guess: { kind: 'poll', costs: 'guesses', lasts: '20s', on: { right: c => [fx.add(c.who, 'score', 1)] } },
      reveal: { kind: 'reveal' },
    },
  },
  on: {
    wrong: c => [fx.raise('wrong', { who: c.who })],
  },
})
