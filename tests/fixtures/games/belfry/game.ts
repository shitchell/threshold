import { fx, game } from 'threshold'

// A hall with a bell. What rings it is a clock: a test gives this Game its spines with one added, for whoever comes in.
export default game({
  world: { kind: 'hall' },
  on: {
    bell: () => [fx.say('The bell rings for {who}.')],
  },
})
