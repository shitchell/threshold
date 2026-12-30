import { fx, game, int } from 'threshold'

// Rounds with an answer step, a vote on its answers where nobody may pick their own, a reveal that paces itself and gives each author the picks their answer got, and a second reveal on a clock of its own.
export default game({
  players: [2, 8],
  metrics: { bows: int() },
  rounds: {
    each: ['Name a fruit.', 'Name a bird.'],
    steps: {
      write: { kind: 'ask', lasts: '30s', interpret: { vitality: { do: c => [fx.add(c.who, 'bows', 1)] } } },
      vote: { kind: 'poll', choices: 'write', notOwn: true, lasts: '30s' },
      reveal: { kind: 'reveal', on: { shown: c => [fx.add(c.who, 'score', c.amount)] } },
      recap: { kind: 'reveal', lasts: '4s', on: { shown: c => [fx.add(c.who, 'bows', 1)] } },
    },
  },
})
