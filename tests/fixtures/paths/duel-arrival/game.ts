import { flag, fx, game } from 'threshold'

// A Game for the dispatcher's test of order: the rules of `duel`, in Rooms that judge each action against what the one before left.
export default game({
  world: { kind: 'hall' },
  room: { judge: 'arrival' },
  metrics: { out: flag() },
  actions: {
    // Whoever still stands puts the other out.
    shoot: { when: c => c.who.out !== true, do: c => [fx.set(c.who.opponent, 'out', true)] },
    // One crown in the Room: it goes to whoever's effect applies first.
    grab: { do: c => [fx.once(fx.add(c.who, 'score', 1))] },
    // A follow-on that says every score as it reads them.
    call: { do: c => [fx.add(c.who, 'score', 1), fx.raise('echo', { who: c.who })] },
    // The point is undone with the refusal, and nothing else of the tick is.
    fail: { do: c => [fx.add(c.who, 'score', 1), fx.refuse('Not like that.')] },
  },
  on: {
    echo: c => [fx.say(`echo ${c.world.travelers.map(each => String(each.score)).join(' ')}`)],
    // What the world itself raises about a traveler.
    touch: () => [fx.say('{who} touches')],
  },
})
