import { game, fx } from 'threshold'

export default game({
  name: 'Party Prompt',
  blurb: 'Type the funniest answer on your phone, then vote for the best one on the big screen.',
  players: [3, 8],
  join: 'code',
  rounds: {
    count: 3,
    each: { draw: [
      'The worst thing to say at a wedding',
      'A rejected name for a pet goldfish',
      'What the dog is really thinking',
      'The least helpful superpower',
      'A terrible slogan for a dentist',
      'What is actually inside a black hole',
    ] },
    steps: {
      write: { kind: 'ask', lasts: '60s' },
      vote: { kind: 'poll', choices: 'write', notOwn: true, lasts: '30s', interpret: { influence: { do: 'weigh', once: 'step' } } },
      reveal: { kind: 'reveal', on: { shown: c => [fx.add(c.who, 'score', c.amount)] } },
    },
  },
})
