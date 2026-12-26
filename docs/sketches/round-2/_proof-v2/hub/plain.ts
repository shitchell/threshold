// Proof game for the v2 surface: the hub sketch, unchanged in plain. Written by v2's author. It is not a measurement.
import { game } from 'threshold'

export default game({
  listed: false,
  needs: ['realm.games', 'travel', 'server.status'],
  world: { kind: 'hall' },
  features: ['exchange'],
})
