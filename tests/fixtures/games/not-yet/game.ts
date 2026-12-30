import { fx, game } from 'threshold'

// A lobby whose play does not begin while its state says so: `start`, said or after a rematch, is refused by the Game's own rule.
export default game({
  players: [2, 8],
  world: { kind: 'hall' },
  room: { keep: 'until-empty' },
  core: { enter: 'lobby' },
  state: { open: false },
  actions: {
    open: { do: () => [fx.patch({ open: true })] },
    shut: { do: () => [fx.patch({ open: false })] },
    point: { do: c => [fx.add(c.who, 'score', 1)] },
    finish: { do: c => [fx.resolve({ winner: c.who })] },
  },
  on: {
    start: c => [c.state.open ? fx.say('Play begins.') : fx.refuse('Not yet.')],
  },
})
