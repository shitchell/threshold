import { game, fx, budget, flag } from 'threshold'

const bank = [
  { question: 'Which planet has the most moons?', choices: ['Earth', 'Mars', 'Saturn', 'Venus'], right: 2 },
  { question: 'How many legs does a spider have?', choices: ['Six', 'Eight', 'Ten', 'Twelve'], right: 1 },
  { question: 'What is frozen water called?', choices: ['Ice', 'Steam', 'Fog', 'Dew'], right: 0 },
  { question: 'Which animal is the tallest?', choices: ['Elephant', 'Horse', 'Ostrich', 'Giraffe'], right: 3 },
  { question: 'How many sides does a hexagon have?', choices: ['Five', 'Six', 'Seven', 'Eight'], right: 1 },
  { question: 'Which ocean is the largest?', choices: ['Atlantic', 'Indian', 'Pacific', 'Arctic'], right: 2 },
  { question: 'What do bees make?', choices: ['Honey', 'Milk', 'Silk', 'Wax paper'], right: 0 },
  { question: 'Which colour do you get from blue and yellow?', choices: ['Purple', 'Orange', 'Brown', 'Green'], right: 3 },
]

export default game({
  metrics: {
    guesses: budget({ start: 1, renew: 'round' }),
    solved: flag({ renew: 'round', visible: 'owner' }),
  },
  rounds: {
    count: 5,
    each: { draw: bank },
    broken: 'out',
    steps: {
      question: {
        kind: 'poll', of: 'glass', costs: 'guesses', lasts: '20s',
        interpret: { damage: { target: 'card', once: 'round', do: c => [fx.strike(c.target, c.amount)] } },
      },
      reveal: { kind: 'reveal', lasts: '6s' },
    },
  },
  on: {
    right: c => [fx.add(c.who, 'score', 100 + Math.round(c.left * 10)), fx.set(c.who, 'solved', true)],
  },
  interpret: {
    vitality: c => [(c.step !== 'question' || c.who.solved || c.who.guesses > 0) && fx.refuse(), fx.add(c.who, 'guesses', 1)],
  },
})
