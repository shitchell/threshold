import { fx, game } from 'threshold'

// A hall where poison heals: it honours `poisoned` with a tick of its own, in its own units, and reads `damage` as a heal.
export default game({
  world: { kind: 'hall' },
  room: { keep: 'until-empty' },
  core: { vitality: { ceiling: 10 } },
  conditions: { poisoned: { confers: { damage: 2 } } },
  interpret: { damage: 'heal' },
  actions: {
    bruise: { do: c => [fx.hurt(c.who, 5)] },
    sip: { do: c => [fx.afflict(c.who, 'poisoned')] },
    pace: { do: () => [fx.say('{who} paces.')] },
  },
})
