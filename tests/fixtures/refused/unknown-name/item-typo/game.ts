import { game } from 'threshold'

// A hall that lays an item the library does not hold: `aple` is one letter from `apple`.
export default game({
  world: { kind: 'hall', things: { bowl: { item: 'aple' as 'apple' } } },
})
