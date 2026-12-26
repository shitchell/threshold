import { game, fx, budget, flag } from 'threshold'

export default game({
  name: 'Glass Quiz',
  blurb: 'Five questions on the big screen. Answer on your phone: the fastest right answer scores most.',
  players: [2, 8],

  metrics: {
    guesses: budget({ start: 1, renew: 'round' }),
    solved: flag({ renew: 'round' }),
  },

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
        on: {
          right: c => [fx.add(c.who, 'score', Math.ceil(c.left)), fx.set(c.who, 'solved', true), fx.set(c.who, 'guesses', 0)],
        },
      },
      reveal: { kind: 'reveal', lasts: '5s' },
    },
  },

  interpret: {
    vitality: {
      once: 'round',
      do: c => [c.step === 'guess' &&!c.who.solved ? fx.add(c.who, 'guesses', 1) : fx.refuse('Save it for a question you have not cracked yet.')],
    },
    damage: { target: 'card', do: c => [fx.strike(c.target, c.amount)] },
  },
})
