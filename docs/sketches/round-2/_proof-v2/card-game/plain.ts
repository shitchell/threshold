// Proof game for the v2 surface: card-game-a and card-game-b restated with no ESCAPES.d.ts. Written by v2's author. It is not a measurement.
import { game, fx, deck } from 'threshold'

export default game({
  blurb: 'Play a card that matches the top one by suit or rank, or draw. First out scores what the others still hold; first to 100 wins.',
  players: [2, 6],
  turns: 'alternate',
  state: { cards: deck() },
  actions: {
    play: {
      target: c => c.state.cards.hand(c.who).filter(card => card.suit === c.state.cards.top().suit || card.rank === c.state.cards.top().rank),
      do: c => {
        const { cards } = c.state
        const out = cards.hand(c.who).length === 1
        const caught = c.world.travelers.filter(t => t !== c.who).flatMap(t => cards.hand(t))
        return [
          cards.discard(c.target),
          out && fx.add(c.who, 'score', caught.reduce((sum, card) => sum + Math.min(card.rank, 10), 0)),
          out && cards.deal(),
        ]
      },
    },
    draw: { do: c => [c.state.cards.draw(c.who)] },
  },
  core: { resolve: { when: { anyone: { metric: 'score', atLeast: 100 } } } },
})
