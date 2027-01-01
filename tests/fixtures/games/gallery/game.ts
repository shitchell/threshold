import { fx, game } from 'threshold'

// A hall where a blow hurts and a thing lies beside the travelers: three hearts each, and a lantern on the floor. A
// shot is aimed at anything here, and so is a pointed finger: each slot takes a traveler and a thing. A wave is aimed
// at a traveler alone. There are several galleries at once: each is a Room of its own.
export default game({
  world: { kind: 'hall', things: { lantern: { item: 'lantern' } } },
  room: { keep: 'until-empty', many: true },
  core: { vitality: { ceiling: 3 } },
  actions: {
    wave: { target: 'traveler', do: c => [fx.add(c.target, 'score', 1)] },
    point: { target: c => c.world.things(), do: () => [fx.say('{who} points at {target}.')] },
  },
})
