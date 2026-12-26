// 3D Pente for two, across the internet. Every default accepted.
// IMAGINED API: 'threshold' does not exist; every name imported from it is invented for this sketch.
import { game, grid, score, notApplicable as na } from 'threshold'

export default game({
  name: '3D Pente',
  seats: 2, // default joining: the first two travelers sit, later ones watch; a resolved match offers a rematch
  turns: 'alternate', // default turn rule: only the seat on turn may act, and every accepted act ends that turn
  state: {
    board: grid(19, 19), // drawn by default; each point is empty or holds one seat's stone
    captures: score(), // one counter per seat, shown on the default HUD and reported in the outcome
  },

  // The six core answers.
  enter: 'seat',
  exit: 'forfeit',
  eliminate: na,
  acquire: na,
  vitality: na,
  // Asked after every applied action, about the seat that acted.
  resolve: ({ board, captures }, by) => (board.hasLine(5, by) || captures.of(by) >= 5) && { winner: by },

  actions: {
    place: {
      target: ({ board }) => board.empty(),
      do: ({ board, captures }, me, cell) => {
        const pairs = board
          .rays(cell, 3) // the three points leading away from `cell`, in each direction where they fit
          .filter(([a, b, c]) => board.at(a) === me.opponent && board.at(b) === me.opponent && board.at(c) === me)
        return [board.put(cell, me), board.clear(pairs.flatMap(([a, b]) => [a, b])), captures.add(me, pairs.length)]
      },
    },
  },

  // What shared items mean here: any `shoot` (a pistol's "damage 30" included) breaks one enemy stone.
  // It is an accepted act like any other, so it ends the shooter's turn.
  affordances: {
    shoot: {
      target: ({ board }, me) => board.heldBy(me.opponent),
      do: ({ board }, _me, cell) => [board.destroy(cell)],
    },
  },
})
