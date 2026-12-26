import { game } from 'threshold'

export default game({
  listed: false,
  needs: ['realm.games', 'travel', 'server.status'],
  world: { kind: 'hall' },
  features: ['exchange'],
})
