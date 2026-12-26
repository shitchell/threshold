import { extend, board } from 'threshold'
import plain from './plain'

export default extend(plain, {
  turns: { lasts: '30s', onTimeout: 'pass' },
  state: { board: board(19, 19, { stones: ['marble', 'glass'] }) },
  materials: { marble: { from: 'stone' } },
  camera: 'orbit',
  cues: {
    resolve: { visual: 'stones-rise', sound: 'glass-chime', tint: 'team', lasts: '4s', text: 'The winning stones lift off the board, turn once in the light, and ring.' },
  },
})
