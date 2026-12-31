import { fx, game } from 'threshold'

// Rounds whose rule says a line to the card that was picked, and one to whoever picked it. A card is no traveler: its line is said to nobody, also where a traveler is called as the card is named.
export default game({
  players: [2, 8],
  rounds: {
    each: [{ question: 'Which letter comes first?', choices: ['Bee', 'Sea', 'Ay'], right: 2 }],
    steps: {
      guess: {
        kind: 'poll',
        on: {
          wrong: c => [fx.say(`psst, to the card ${c.target.id}`, c.target), fx.say(`to you: the card ${c.target.id} is ${c.target.name}`, c.who)],
        },
      },
      reveal: { kind: 'reveal' },
    },
  },
})
