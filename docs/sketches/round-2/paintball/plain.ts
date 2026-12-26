import { game, fx } from 'threshold'

export default game({
  name: 'Paintball',
  blurb: 'Two teams, best of five. One hit and you sit out the round. Nobody gets hurt.',
  players: [2, 8],
  teams: 2,
  world: { kind: 'arena' },
  rounds: { bestOf: 5, wonBy: 'last-team-standing' },
  core: { vitality: 'na' },
  interpret: { damage: (c) => [c.target.kind === 'traveler' && fx.eliminate(c.target)] },
  free: ['shoot'],
  items: { lend: ['pistol'], prize: 'trophy' },
})
