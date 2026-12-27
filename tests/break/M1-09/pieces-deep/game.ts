import { board, deck, game } from 'threshold'

// A deck and a board kept deep inside the Game's state, not at its top.
export default game({
  rounds: { each: ['one'], steps: { guess: { kind: 'poll' } } },
  state: { tables: [{ seats: 4, piles: [deck({ hand: 5 })] }], spare: { grid: board(3, 3) } },
})
