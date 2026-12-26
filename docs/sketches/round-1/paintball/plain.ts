// Paintball — plain version: every default accepted.
// IMAGINED API: everything imported from 'threshold' is a framework that does not exist yet.
import { game, eliminate } from 'threshold'

export default game({
  title: 'Paintball',
  blurb: 'Two teams. One hit and you are out until the next round.',
  world: 'arena', // a library layout that already has two team bases
  timing: 'ticked',
  teams: 2,
  lend: ['pistol'], // a Room-owned loaner for anyone who does not carry one; returned on exit

  // The six things every game must address. Each key is required by the type of game().
  enter: { before: 'lobby', during: 'spectate-then-join-next-round' },
  exit: 'default',
  eliminated: 'out-until-next-round',
  resolve: { rounds: { bestOf: 5, wonBy: 'last-team-standing' }, prize: 'trophy' },
  acquire: 'default', // the prize lands in the traveler's real inventory
  vitality: 'n/a', // health is never read or written here; the type forbids health effects

  // The same pistol (affordance: shoot -> damage 30), reinterpreted. `confers.damage` is ignored.
  // A survival game would write: shoot: ({ target, confers }) => [health.add(target, -confers.damage)]
  interpret: { shoot: ({ target }) => [eliminate(target)] },
})
