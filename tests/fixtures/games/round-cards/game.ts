import { fx, game } from 'threshold'

// Rounds whose rules read a poll's cards by the ids the contract gives them, their letters: the card a pick is about, the card a rule names, and the card a table of `on` is keyed by, before its kind. A right pick pays where its card is the card C.
export default game({
  players: [2, 8],
  rounds: {
    each: [
      { question: 'Which letter comes first?', choices: ['Bee', 'Sea', 'Ay'], right: 2 },
      { question: 'One or two?', choices: ['One', 'Two'], right: 0 },
    ],
    steps: {
      guess: {
        kind: 'poll',
        on: {
          right: c => [fx.say(`right: the card ${c.target.id}, ${c.target.name}`, c.who), c.target.id === 'C' && fx.add(c.who, 'score', 3)],
          wrong: c => [fx.say(`wrong: the card ${c.target.id} · A is ${c.world.things('A').map(thing => `${thing.kind} ${thing.name}`).join(' and ')}`, c.who)],
        },
      },
      reveal: { kind: 'reveal' },
    },
  },
  on: {
    wrong: {
      B: c => [fx.say('the card B shakes', c.who)],
      card: c => [fx.say('a card stays shut', c.who)],
    },
  },
})
