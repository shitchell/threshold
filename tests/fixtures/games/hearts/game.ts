import { fx, game } from 'threshold'

// Three hearts, borrowed, in a hall that is kept until it is empty: whoever loses the last one is sent back to the hub.
export default game({
  world: { kind: 'hall' },
  room: { keep: 'until-empty' },
  core: { vitality: { ceiling: 3 }, eliminate: 'leave' },
  actions: {
    hit: { do: c => [fx.hurt(c.who, 1)] },
    mend: { do: c => [fx.heal(c.who, 1)] },
    rally: { do: c => [fx.heal(c.who, 'full')] },
    check: { do: c => [fx.say(c.who.health >= 2 ? 'two or more' : 'under two')] },
    pay: { do: c => [fx.add(c.who, 'score', 0.1)] },
    forfeit: { do: c => [fx.eliminate(c.who)] },
  },
  on: {
    eliminate: () => [fx.say('{who} falls.')],
  },
})
