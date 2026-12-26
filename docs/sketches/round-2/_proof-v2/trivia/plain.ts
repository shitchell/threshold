// Proof game for the v2 surface: trivia-a and trivia-b restated with no ESCAPES.d.ts. Written by v2's author. It is not a measurement.
// Gone: the `solved` flag (a right pick finishes the picker), the pistol rule (damage strikes a thing with no health, unasked;
// a broken card is out) and the step guard (a step's `interpret` holds for everyone while the step runs).
import { game, fx, budget } from 'threshold'

export default game({
  players: [2, 8],
  metrics: { guesses: budget({ start: 1, renew: 'round' }) },
  rounds: {
    each: [
      { question: 'Which planet has the most moons?', choices: ['Jupiter', 'Saturn', 'Uranus', 'Neptune'], right: 1 },
      { question: 'How many legs does a spider have?', choices: ['Six', 'Eight', 'Ten', 'Twelve'], right: 1 },
      { question: 'Which ocean is the largest?', choices: ['Atlantic', 'Indian', 'Arctic', 'Pacific'], right: 3 },
      { question: 'What do bees make?', choices: ['Honey', 'Silk', 'Paper', 'Milk'], right: 0 },
      { question: 'Which animal is the tallest?', choices: ['Elephant', 'Moose', 'Giraffe', 'Ostrich'], right: 2 },
    ],
    steps: {
      guess: {
        kind: 'poll',
        of: 'glass',
        costs: 'guesses',
        lasts: '20s',
        on: { right: c => [fx.add(c.who, 'score', Math.ceil(c.left))] },
        interpret: { vitality: { once: 'round', do: c => [fx.add(c.who, 'guesses', 1)] } },
      },
      reveal: { kind: 'reveal' },
    },
  },
})
