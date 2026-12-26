import { extend, fx } from 'threshold'
import plain from './plain'

export default extend(plain, {
  look: 'holiday',
  hud: { accent: '#b3202a' },
  views: { phone: { kind: 'cards' } },
  // Welcomed once, ever: the hall is one Room kept forever, so once per traveler in the Room is once per traveler. No flag, no hidden meter.
  on: { enter: c => [fx.onceEach(c.who, fx.say('Welcome, {who}. Every door is a game: walk up to one to read what entering would mean.', c.who))] },
})
