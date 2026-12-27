import { game } from 'threshold'

export default game({
  world: { kind: 'hall' },
  state: { count: 0, bump: () => 1 },
})
