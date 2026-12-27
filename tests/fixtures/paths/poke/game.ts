import { game } from 'threshold'

// A Game in no folder of Games: a start reaches it only by the path of its folder. Its folder has the name of the
// fixture `poke`, and it has one seat where that one has seats for all: which of the two a server holds shows in
// what the second traveler to enter is told.
export default game({
  players: 1,
  world: { kind: 'hall' },
})
