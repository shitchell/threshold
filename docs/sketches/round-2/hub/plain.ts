import { game } from 'threshold'

// The hub: a hall with a door per installed Game. Doors, previews, warnings, confirmation, sealed
// doors and the server notice all come from the `hall` world kind; trading comes from `exchange`.
export default game({
  listed: false,
  needs: ['realm.games', 'travel', 'server.status'],
  world: { kind: 'hall' },
  features: ['exchange'],
})
