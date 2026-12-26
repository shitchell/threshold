// Proof game for the v2 surface: sidescroller-a and sidescroller-b restated with no ESCAPES.d.ts. Written by v2's author. It is not a measurement.
// No rule is left: picking up a touched coin, striking a bonked block, a fall eliminating and the per-traveler checkpoint are the side-view kind's own.
import { game } from 'threshold'

export default game({
  players: [2, 4],
  world: {
    kind: 'side-view',
    map: [
      '                     #####',
      '                     #ooo#',
      '                     #BBB#',
      '            oo                 o',
      '',
      ' S   oo        C  ^^      o       C     ^^      E ',
      '############  ################   #################',
    ],
    legend: {
      '#': 'floor',
      '^': 'spikes',
      B: { piece: 'block', of: 'brick' },
      o: { item: 'coin' },
      S: { zone: 'spawn' },
      C: { piece: 'flag', zone: 'checkpoint' },
      E: { piece: 'door', zone: 'exit' },
    },
  },
  core: { vitality: 'health', resolve: { when: { everyoneAt: 'exit' } } },
})
