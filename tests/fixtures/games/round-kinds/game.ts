import { fx, game, int } from 'threshold'

// Rounds that use what trivia does not: entries drawn without repeats and more rounds than entries, a bare step that ends
// when its `until` holds, a step with a label of its own, and a right pick that the step's own `on` and the Game's `on` both answer.
export default game({
  players: [2, 8],
  metrics: { ready: int({ renew: 'round' }) },
  actions: {
    nod: { do: c => [fx.add(c.who, 'ready', 1)] },
  },
  rounds: {
    count: 3,
    each: {
      draw: [
        { question: 'First?', choices: ['Yes', 'No'], right: 0 },
        { question: 'Second?', choices: ['Yes', 'No'], right: 0 },
      ],
    },
    steps: {
      warm: { until: { everyone: { metric: 'ready', atLeast: 1 } } },
      guess: { kind: 'poll', label: 'answer', on: { right: c => [fx.set(c.who, 'score', 1)] } },
      reveal: { kind: 'reveal', lasts: '1s' },
    },
  },
  on: {
    right: c => [fx.set(c.who, 'score', 2)],
  },
})
