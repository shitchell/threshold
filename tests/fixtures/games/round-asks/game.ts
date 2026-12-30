import { fx, game, int } from 'threshold'

// Rounds with two answer steps: the first asks a question drawn for each round and has an `accept` that turns one word away in the Game's words and breaks at another; the second asks its own, on a clock. A vote on the first step's answers alone, where a pick pays the author of the card at once, by what the pick weighs, and a watcher's pick weighs 2. A reveal on a clock of its own. An action of the Game's own, for whoever plays.
export default game({
  players: [2, 8],
  metrics: { nods: int() },
  actions: { wave: { do: c => [fx.add(c.who, 'nods', 10)] } },
  rounds: {
    count: 3,
    steps: {
      write: {
        kind: 'ask',
        question: { draw: ['Name a fruit.', 'Name a bird.', 'Name a river.'] },
        accept: text => {
          if (text === 'boom') throw new Error('the Game broke at boom')
          return text === 'no' ? 'Not that one.' : true
        },
      },
      caption: { kind: 'ask', question: 'Say a word about it.', lasts: '30s' },
      vote: { kind: 'poll', choices: 'write', audience: 2, lasts: '30s', on: { pick: c => [fx.add(c.target, 'nods', c.amount)] } },
      reveal: { kind: 'reveal', lasts: '5s' },
    },
  },
})
