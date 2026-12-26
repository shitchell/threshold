import { game, fx, board, int } from 'threshold'

export default game({
  name: '3D Pente',
  blurb: 'Five stones in a row wins. So does capturing five pairs.',
  players: 2,
  turns: 'alternate',
  state: { board: board(19, 19) },
  metrics: { captures: int() },

  actions: {
    place: {
      target: c => c.state.board.empty(),
      do: c => {
        const b = c.state.board, foe = c.who.opponent
        // a pair is taken wherever the three cells leading away read: foe, foe, mine
        const taken = b.rays(c.target, 3).filter(([x, y, z]) => b.at(x) === foe && b.at(y) === foe && b.at(z) === c.who)
        return [b.put(c.target, c.who), ...taken.flatMap(([x, y]) => [b.clear([x, y]), fx.add(c.who, 'captures', 1)])]
      },
    },
  },

  // a shot (pistol: shoot → damage) destroys one enemy stone. It is the turn's one accepted act, so it ends the turn.
  interpret: {
    damage: { target: c => c.state.board.heldBy(c.who.opponent), do: c => [c.state.board.clear(c.target)] },
  },

  core: {
    resolve: c => {
      const line = c.state.board.line(5, c.who)
      if (line.length || c.who.captures >= 5) return { winner: c.who, because: line.length ? 'five in a row' : 'five captured pairs', at: line }
      return c.state.board.empty().length === 0 && { winners: 'nobody', because: 'the board is full' }
    },
  },
})
