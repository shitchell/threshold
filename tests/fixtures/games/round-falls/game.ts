import { fx, game, budget } from 'threshold'

// Rounds where a wrong pick puts its picker out by the rule itself, with no hurt, and the Game adds a line to every elimination: what a sealed rule's own eliminate raises.
export default game({
  players: [2, 8],
  core: { vitality: { ceiling: 3 } },
  metrics: { guesses: budget({ start: 1, renew: 'round' }) },
  on: { eliminate: () => [fx.say('{who} falls.')] },
  rounds: {
    each: [
      { question: 'One or two?', choices: ['One', 'Two'], right: 0 },
      { question: 'Two or one?', choices: ['Two', 'One'], right: 1 },
    ],
    steps: {
      guess: { kind: 'poll', costs: 'guesses', lasts: '5min', on: { right: c => [fx.add(c.who, 'score', 1)], wrong: c => [fx.eliminate(c.who)] } },
      reveal: { kind: 'reveal' },
    },
  },
})
