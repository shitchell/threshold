import { extend, flag, fx } from 'threshold'
import plain from './plain'

export default extend(plain, {
  // Holiday theme: art and sound come from the `holiday` folders, each falling back to the default.
  look: 'holiday',
  hud: { accent: '#b3202a', welcomed: false },

  // Phones get the same doors as a flat grid of placards.
  views: { phone: { kind: 'cards' } },

  // First-time travelers are welcomed once, ever: the flag is kept between visits.
  metrics: { welcomed: flag({ scope: 'game', visible: 'owner' }) },
  on: {
    enter: (c) => (c.who.welcomed ? [] : [
      fx.say('Welcome, {who}. Every door is a game: walk up to one to read what entering would mean.', c.who),
      fx.set(c.who, 'welcomed', true),
    ]),
  },
})
