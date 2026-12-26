// Family Trivia — plain: every default accepted.
// Proof game for the round-2 surface, written by the surface's author. It is not a measurement.
import { game, budget, fx } from 'threshold'

export const QUESTIONS = [
  { question: 'Which planet is closest to the sun?', choices: ['Venus', 'Mercury', 'Mars', 'Earth'], right: 1 },
  { question: 'How many legs does a spider have?', choices: ['Six', 'Eight', 'Ten', 'Twelve'], right: 1 },
  { question: 'What do bees make?', choices: ['Honey', 'Milk', 'Silk', 'Jam'], right: 0 },
  { question: 'Which ocean is the largest?', choices: ['Atlantic', 'Indian', 'Arctic', 'Pacific'], right: 3 },
  { question: 'What do blue and yellow paint make?', choices: ['Purple', 'Orange', 'Green', 'Brown'], right: 2 },
]

export default game({
  name: 'Family Trivia',
  players: [2, 8],
  // One guess per question. Spending from an empty budget fails, so a second pick is refused.
  metrics: { guesses: budget({ start: 1, renew: 'round' }) },
  rounds: {
    each: QUESTIONS,
    steps: {
      ask: {
        kind: 'poll',
        lasts: '20s',
        of: 'glass',
        costs: 'guesses',
        // Faster is worth more: one point per second left on the clock.
        on: { right: ({ who, left }) => [fx.add(who, 'score', Math.ceil(left))] },
        // The apple: anything that confers vitality is one more guess here, whatever the amount.
        interpret: { vitality: ({ who }) => [fx.add(who, 'guesses', 1)] },
      },
      reveal: { kind: 'reveal', lasts: '5s' },
    },
  },
})
