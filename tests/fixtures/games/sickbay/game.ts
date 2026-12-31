import { fx, game } from 'threshold'

// A hall that honours `poisoned`: it ticks once for each act of its holder, and resting ends it.
export default game({
  world: { kind: 'hall' },
  room: { keep: 'until-empty' },
  core: { vitality: { ceiling: 10 } },
  conditions: { poisoned: { endsOn: 'rest' } },
  actions: {
    sip: { do: c => [fx.afflict(c.who, 'poisoned')] },
    pace: { do: () => [fx.say('{who} paces.')] },
    rest: { do: () => [fx.say('{who} rests.')] },
  },
})
