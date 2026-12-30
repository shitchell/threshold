import { fx, game, budget } from 'threshold'

// Rounds for the breaker of M1-22. Two guesses a round, so a wrong pick leaves one. A wrong pick pays the other seat, and so does a tip: an action of the Game's own, which no step seals, as a gift to oneself is. The first round's choices are worded as other cards' letters, and the second round has a card fewer than the first.
export default game({
  players: [2, 8],
  metrics: { guesses: budget({ start: 2, renew: 'round' }) },
  actions: {
    gift: { do: c => [fx.add(c.who, 'score', 1)] },
    tip: { do: c => [fx.add(c.who.opponent, 'score', 1)] },
  },
  rounds: {
    each: [
      { question: 'Which letter comes first?', choices: ['B', 'C', 'A'], right: 2 },
      { question: 'One or two?', choices: ['One', 'Two'], right: 0 },
      { question: 'Three, two or one?', choices: ['Three', 'Two', 'One'], right: 2 },
    ],
    steps: {
      guess: { kind: 'poll', costs: 'guesses', lasts: '20s', on: { right: c => [fx.add(c.who, 'score', 3)], wrong: c => [fx.add(c.who.opponent, 'score', 1)] } },
      reveal: { kind: 'reveal' },
    },
  },
})
