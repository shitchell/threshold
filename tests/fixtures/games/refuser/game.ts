import { fx, game } from 'threshold'

// A hall that refuses `poisoned`: it never acts here, whatever the Realm says. Health matters here and `eliminate` is the hall's `na`: at no health nothing becomes of a traveler.
export default game({
  world: { kind: 'hall' },
  room: { keep: 'until-empty' },
  core: { vitality: 'health' },
  conditions: { poisoned: false },
  actions: {
    pace: { do: () => [fx.say('{who} paces.')] },
    maul: { do: c => [fx.hurt(c.who, 100)] },
  },
})
