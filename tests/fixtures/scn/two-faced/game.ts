import { fx, game } from 'threshold'

// A Game that is not the same in every process: in a server that `threshold serve` runs a poke is two points, and
// anywhere else it is one. A scenario marked `ws` that plays it gets two transcripts, and they differ.
const points = (globalThis as { process?: { argv: string[] } }).process?.argv.includes('serve') ? 2 : 1

export default game({
  world: { kind: 'hall' },
  actions: {
    poke: { do: c => [fx.add(c.who, 'score', points)] },
  },
})
