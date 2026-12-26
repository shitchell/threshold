import { game, fx, cards } from 'threshold'

export default game({
  blurb: 'Match the top card by suit or rank, or draw. Empty your hand to score what the others still hold. First to 100 wins.',
  players: [2, 6],
  turns: 'alternate',
  away: 'pass',
  state: { table: cards({ hand: 5, stock: 'draw', up: 'discard' }) },
  actions: {
    play: {
      target: c => {
        const top = c.state.table.top('discard')
        return c.state.table.hand(c.who).filter(card => card.suit === top.suit || card.rank === top.rank)
      },
      do: c => {
        const { table } = c.state
        const out = table.hand(c.who).length === 1
        const caught = c.world.travelers.filter(t => t !== c.who).flatMap(t => table.hand(t))
        return [
          table.move(c.target, 'discard'),
          out && fx.add(c.who, 'score', caught.reduce((sum, card) => sum + Math.min(card.rank, 10), 0)),
          out && table.deal(),
        ]
      },
    },
    draw: { do: c => [c.state.table.draw(c.who)] },
  },
  interpret: { vitality: () => [fx.say('{who} has a snack instead of a card.')] },
  core: { enter: 'lobby', resolve: { when: { anyone: { metric: 'score', atLeast: 100 } } } },
})
