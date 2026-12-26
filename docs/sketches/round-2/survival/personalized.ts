import { extend } from 'threshold'
import plain from './plain'

export default extend(plain, {
  core: { acquire: { limit: '25kg' } },
  world: { things: { zombie: { drops: { roll: [0, 2], of: { 'ammo-9mm': 3, 'cash-bill': 4, 'canned-beans': 2, 'spoiled-meat': 2, bandage: 1 } } } } },
  hud: { layout: { 'bottom-left': ['health', 'hunger', 'conditions'], 'bottom-right': ['inventory'], top: ['score'] } },
  cues: { shoot: 'revolver-crack' },
})
