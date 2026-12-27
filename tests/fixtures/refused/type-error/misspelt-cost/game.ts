import { game, budget } from 'threshold'

export default game({
  players: [2, 8],
  metrics: { guesses: budget({ start: 1, renew: 'round' }) },
  rounds: {
    each: [{ question: 'Which ocean is the largest?', choices: ['Atlantic', 'Pacific'], right: 1 }],
    steps: { guess: { kind: 'poll', costs: 'gueses', lasts: '20s' } },
  },
})
