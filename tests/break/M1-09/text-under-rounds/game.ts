import { game } from 'threshold'

// A text world under rounds. Alone, rounds answers vitality `na`; over a world the world answers it, and the text
// world leaves it to the Game.
export default game({
  world: { kind: 'text', start: 'porch', places: { porch: { text: 'A porch.' } } },
  rounds: { each: ['one'], steps: { guess: { kind: 'poll' } } },
  core: { eliminate: 'spectate' },
})
