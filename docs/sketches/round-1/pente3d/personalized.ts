// 3D Pente for two, across the internet. Personalized: marble and glass stones, an orbiting camera,
// a 30-second move timer that forfeits the turn, and a custom win flourish.
// IMAGINED API: 'threshold' does not exist; every name imported from it is invented for this sketch.
// Lines that differ from plain.ts are marked "personalized:". Everything else is identical.
import { game, grid, score, notApplicable as na } from 'threshold'

export default game({
  name: '3D Pente',
  seats: 2,
  turns: { order: 'alternate', limit: '30s', onTimeout: 'pass' }, // personalized: the clock, and what running out means
  state: {
    board: grid(19, 19, { stones: ['marble', 'glass'] }), // personalized: seat 1 plays marble, seat 2 plays glass
    captures: score(),
  },

  // The six core answers.
  enter: 'seat',
  exit: 'forfeit',
  eliminate: na,
  acquire: na,
  vitality: na,
  resolve: ({ board, captures }, by) => (board.hasLine(5, by) || captures.of(by) >= 5) && { winner: by },

  actions: {
    place: {
      target: ({ board }) => board.empty(),
      do: ({ board, captures }, me, cell) => {
        const pairs = board
          .rays(cell, 3)
          .filter(([a, b, c]) => board.at(a) === me.opponent && board.at(b) === me.opponent && board.at(c) === me)
        return [board.put(cell, me), board.clear(pairs.flatMap(([a, b]) => [a, b])), captures.add(me, pairs.length)]
      },
    },
  },

  affordances: {
    shoot: {
      target: ({ board }, me) => board.heldBy(me.opponent),
      do: ({ board }, _me, cell) => [board.destroy(cell)], // a glass stone shatters, a marble one cracks: inherited
    },
  },

  // personalized: marble is stone with another look; the look is found in assets/materials/marble/.
  materials: { marble: { from: 'stone', look: 'marble' } },

  // personalized: each surface may swing its own view around the board. View only; never room state.
  camera: 'orbit',

  // personalized: replaces the shared cue for a Room resolving. Sound and effect are found by name under assets/.
  cues: {
    resolve: {
      sound: 'glass-chime',
      effect: 'rising-sparks',
      at: ({ board }, { winner }) => board.line(5, winner), // the winning five; the whole board if won by captures
    },
  },
})
