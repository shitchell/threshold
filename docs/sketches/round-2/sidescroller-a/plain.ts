import { game, fx } from 'threshold'

export default game({
  players: [2, 4],
  world: {
    kind: 'side-view',
    map: [
      '                     #####                        ',
      '                     #ooo#                        ',
      '                     #BBB#                        ',
      '            oo                 o                  ',
      '                                                  ',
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
  core: {
    vitality: 'health',
    respawnAt: 'checkpoint',
    resolve: { when: { everyoneAt: 'exit' }, outcome: { winners: 'everyone', because: 'Everyone reached the door.' } },
  },
  on: {
    // Two travelers on one coin in one tick: the first take applies, the second fails and is undone. One coin, one owner.
    touch: { coin: c => [fx.take(c.who, c.target)] },
    bonk: { block: c => [fx.strike(c.target)] },
    fall: c => [fx.eliminate(c.who)],
  },
})
