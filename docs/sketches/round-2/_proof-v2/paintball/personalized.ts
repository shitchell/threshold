import { extend, fx, budget } from 'threshold'
import plain from './plain'

export default extend(plain, {
  teams: { friendlyFire: false },
  rounds: { lasts: '90s' },                          // when it runs out the side with more still in wins the round (the default)
  metrics: { armour: budget({ start: 1, renew: 'round' }) },
  interpret: {
    damage: (c) => [
      fx.mark(c.target, 'splat', 'team'),
      c.target.kind === 'traveler' && (c.target.armour > 0 ? fx.add(c.target, 'armour', -1) : fx.eliminate(c.target)),
    ],
  },
})
