import { fx, game } from 'threshold'

export default game({
  world: { kind: 'hall' },
  actions: {
    // A point for everyone who plays, and then, the first time in this Room, a line. The list is as long as the Room is full.
    cheer: { do: c => [...c.world.travelers.map(each => fx.add(each, 'score', 1)), fx.once(fx.say('The first cheer of this Room.'))] },
    // One of two `once`s, by the score: the first step of the Room, and the first traveler to reach three.
    climb: {
      do: c => [
        fx.add(c.who, 'score', 1),
        c.who.score >= 2 ? fx.once(fx.say('{who} is the first to three.')) : fx.once(fx.say('The first step of this Room.')),
      ],
    },
    // The same, for each traveler: a welcome at their first step, and a line when they reach three.
    stride: {
      do: c => [
        fx.add(c.who, 'score', 1),
        c.who.score >= 2 ? fx.onceEach(c.who, fx.say('{who} has reached three.')) : fx.onceEach(c.who, fx.say('Welcome, {who}.')),
      ],
    },
  },
})
