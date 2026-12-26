import { game, fx } from 'threshold'

export default game({
  players: [2, 4],
  world: {
    kind: 'side-view',
    map: [
      '...........ooo..............................',
      '...........BBB.........o....................',
      '........oo............###....oo.............',
      '...o.o.................................o....',
      '.S...^.........^.....C...^^............^..E.',
      '########..########..#########..#############',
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
  state: { checkpoint: 'spawn' },
  on: {
    touch: {
      coin: c => [fx.take(c.who, c.target)],
      flag: c => [fx.patch({ checkpoint: c.target.id })],
    },
    bonk: { block: c => [fx.strike(c.target)] },
    fall: c => [fx.eliminate(c.who)],
    eliminate: { traveler: c => [fx.place(c.who, c.state.checkpoint)] },
  },
  core: {
    vitality: 'health',
    resolve: { when: { everyoneAt: 'exit' }, outcome: { winners: 'everyone', because: 'Everyone reached the exit.' } },
  },
})
