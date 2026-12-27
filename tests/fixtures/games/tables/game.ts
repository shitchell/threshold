import { game } from 'threshold'

export default game({
  world: { kind: 'hall' },
  room: { many: true, keep: 'until-empty' },
})
