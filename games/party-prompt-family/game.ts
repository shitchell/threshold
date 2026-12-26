import { extend } from 'threshold'
import base from '../party-prompt/game'

const rude = ['damn', 'crap', 'stupid', 'butt']

export default extend(base, {
  rounds: {
    steps: {
      write: {
        lasts: '45s',
        accept: text => text.toLowerCase().split(/\W+/).some(word => rude.includes(word)) ? 'Keep it family-friendly. Try another answer.' : true,
      },
      vote: { audience: 0.5 },
    },
  },
  cues: { shown: { visual: 'envelope-rip', sound: 'drumroll', lasts: '3s', text: 'An envelope tears open on the big screen.' } },
})
