import { extend, fx } from 'threshold'
import plain from './plain'

export default extend(plain, {
  // themed refusals
  refuse: { pistol: 'Barrow-damp has got into your powder. The pistol only clicks.' },
  messages: {
    cantUse: 'The barrow has no use for that.',
    noExit: 'Cold stone bars that way.',
    notHere: 'You grope in the dark and find no such thing.',
  },
  actions: {
    attack: { refusal: 'Bare hands against a troll? Find steel first.' },
    unlock: { refusal: 'The iron door does not so much as shiver. It wants its key.' },
    // the cure for the dart
    drink: { target: 'spring', do: () => [fx.say('The cold water washes the venom out of {who}.')] },
  },

  // health shown as five wounds
  hud: { health: { steps: 5, lost: 'wound' } },

  // the poison dart trap: it fires once, at the first traveler into the hall
  conditions: { poisoned: { pace: 'action', endsOn: 'drink' } },
  world: { things: { spring: { at: 'cellar', text: 'Clear water wells up between the flagstones.' } } },
  on: { arrive: { hall: c => [fx.once(fx.afflict(c.who, 'poisoned'), fx.say('A dart hisses out of the wall and bites {who}.'))] } },

  // progress saved between visits
  room: { keep: 'until-resolved' },
  core: { reenter: 'as-left' },
})
