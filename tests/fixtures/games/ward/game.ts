import { fx, game } from 'threshold'

// A hall that is kept forever, where health is the traveler's own, and one whose health is gone keeps their seat and watches.
export default game({
  world: { kind: 'hall' },
  core: { vitality: 'health', eliminate: 'spectate' },
  actions: {
    bruise: { do: c => [fx.hurt(c.who, 30)] },
  },
  on: {
    eliminate: () => [fx.say('{who} is carried to a bed.')],
  },
})
