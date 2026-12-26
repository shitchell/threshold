import { extend, fx } from 'threshold'
import base from '../text-adventure/game'

export default extend(base, {
  refuse: { pistol: 'Barrow-damp has got into your powder. The pistol only clicks.' },
  messages: {
    cantUse: 'The barrow has no use for that.',
    noExit: 'Cold stone bars that way.',
    notHere: 'You grope in the dark and find no such thing.',
  },
  actions: {
    attack: { refusal: 'Bare hands against a troll? Find steel first.' },
    unlock: { refusal: 'The iron door does not so much as shiver. It wants its key.' },
    drink: { target: 'spring', do: () => [fx.say('The cold water washes the venom out of {who}.')] },
  },
  hud: { health: { steps: 5, lost: 'wound' } },
  conditions: { poisoned: { pace: 'action', endsOn: 'drink' } },
  world: { things: { spring: { at: 'cellar', text: 'Clear water wells up between the flagstones.' } } },
  on: { arrive: { hall: c => [fx.once(fx.afflict(c.who, 'poisoned'), fx.say('A dart hisses out of the wall and bites {who}.'))] } },
  room: { keep: 'until-resolved' },                  // a returner resumes as they left: place, borrowed health, sword and key
})
