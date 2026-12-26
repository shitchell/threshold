// Paintball — personalized version: only what differs from plain.ts.
// IMAGINED API: everything imported from 'threshold' is a framework that does not exist yet.
import { metric, int, eliminate } from 'threshold'
import plain from './plain'

// The game's own metric: lives in the Room, never leaves it, back to 1 at the start of every round.
const armour = metric('paintball:armour', int, { scope: 'room', resetEach: 'round', start: 1 })

export default plain.with({
  teams: { friendlyFire: false }, // hits on a teammate never reach `interpret`
  resolve: { rounds: { timeLimit: '90s' } }, // on time-out: most players standing wins; a tie scores nothing
  metrics: [armour],
  // Art found by folder convention at assets/cues/paint-splat.*; `by` is the shooter.
  cues: { impact: { visual: 'paint-splat', tint: ({ by }) => by.team.colour, lasts: 'round' } },
  interpret: {
    shoot: ({ target }) => (armour.of(target) > 0 ? [armour.add(target, -1)] : [eliminate(target)]),
  },
})
