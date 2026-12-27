import { budget, flag, fx, game } from 'threshold'

export default game({
  world: { kind: 'hall' },
  state: { sealed: true, open: false, notes: { last: '' } },
  metrics: { coins: budget({ start: 1 }), armed: flag() },
  actions: {
    // What the state holds shows in the command list: `through` is listed only while the state says open.
    through: { when: c => c.state.open, do: () => [fx.say('{who} walks through.')] },
    unseal: { do: () => [fx.patch({ sealed: false })] },
    earn: { do: c => [fx.add(c.who, 'coins', 1)] },
    // Everything a batch can write — a value of the actor's, a value of each traveler's, a flag, a spend, the state
    // at two depths, a mark of `once` and one of `onceEach`, a group inside a group — and, while the state is sealed,
    // a refusal at the very end.
    all: {
      do: c => [
        fx.add(c.who, 'score', 1),
        ...c.world.travelers.map(each => fx.add(each, 'score', 10)),
        fx.set(c.who, 'armed', true),
        fx.add(c.who, 'coins', -1),
        fx.patch({ open: true, notes: { last: 'all' } }),
        fx.once(fx.say('The first of its kind.')),
        fx.onceEach(c.who, fx.say('Welcome, {who}.')),
        fx.attempt(fx.add(c.who, 'score', 100), fx.attempt(fx.set(c.who, 'armed', true))),
        c.state.sealed && fx.refuse('Sealed.'),
      ],
    },
    // A group that applied, inside a group that then fails for a spend of two coins: the inner one is undone with
    // the outer, its mark of `once` too, and the effect before both stands.
    nest: {
      do: c => [
        fx.add(c.who, 'score', 1),
        fx.attempt(fx.attempt(fx.add(c.who, 'score', 100), fx.patch({ open: true }), fx.once(fx.say('Inside.'))), fx.add(c.who, 'coins', -2)),
      ],
    },
    // Aimed at whoever was picked — and sent with no pick, so at nobody: harmless, and the line is still said.
    tip: { do: c => [fx.add(c.target, 'score', 5), fx.say('A tip.')] },
  },
})
