// Proof game for the v2 surface: the paintball sketch restated with no ESCAPES.d.ts. Written by v2's author. It is not a measurement.
// No rule is left: stock 'eliminate' puts a traveler out and leaves a crate alone.
import { game } from 'threshold'

export default game({
  name: 'Paintball',
  blurb: 'Two teams, best of five. One hit and you sit out the round. Nobody gets hurt.',
  players: [2, 8],
  teams: 2,
  world: { kind: 'arena' },
  rounds: { bestOf: 5, wonBy: 'last-team-standing' },
  core: { vitality: 'na' },
  interpret: { damage: 'eliminate' },
  free: ['shoot'],
  items: { lend: ['pistol'], prize: 'trophy' },
})
