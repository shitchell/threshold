import { fx, game, type Effect } from 'threshold'

/** A helper that was marked `async` by mistake: what it gives is a promise, and this one is rejected. */
async function told(): Promise<Effect> {
  throw new Error('too late')
}

export default game({
  world: { kind: 'hall' },
  actions: {
    poke: { do: c => [fx.add(c.who, 'score', 1)] },
    // What is thrown is no Error and has no words of its own: nothing can turn it into a text.
    bare: {
      do: () => {
        throw Object.create(null)
      },
    },
    // A list, as a rule must answer — and one of its places holds a promise where an effect belongs.
    late: { do: c => [fx.add(c.who, 'score', 1), told() as never] },
  },
})
