import { game, fx, deck } from 'threshold'

export default game({
  blurb: 'Play a card that matches the top one by suit or rank, or draw. First out scores what the others still hold; first to 100 wins.',
  players: [2, 6],
  turns: 'alternate',
  idle: 'draw',
  state: { cards: deck({ hand: 5 }) },
  actions: {
    play: {
      target: c => c.state.cards.hand(c.who).filter(card => card.suit === c.state.cards.top().suit || card.rank === c.state.cards.top().rank),
      do: c => {
        const { cards } = c.state
        const out = cards.hand(c.who).length === 1
        const left = c.world.travelers.filter(t => t !== c.who).reduce((n, t) => n + cards.points(t), 0)
        return [
          cards.discard(c.target),
          out && fx.add(c.who, 'score', left),
          out && fx.say(`{who} is out, and scores the ${left} points the others still hold.`),
          out && cards.deal(),
        ]
      },
    },
    draw: { do: c => [c.state.cards.draw(c.who)] },
  },
  on: { exit: c => [c.state.cards.bury(c.state.cards.hand(c.who))] },
  core: { resolve: { when: { anyone: { metric: 'score', atLeast: 100 } } } },
})
