import { fx, game, int } from 'threshold'

// A Game whose door warns: whoever comes in with no nerve is spooked at once.
export default game({
  name: 'Danger',
  blurb: 'A room that spooks whoever walks in without nerve.',
  world: { kind: 'hall' },
  room: { keep: 'until-empty' },
  metrics: { nerve: int({ scope: 'game' }) },
  triggers: [{ metric: 'nerve', atMost: 0, raise: 'spook' }],
  actions: {
    brace: { do: c => [fx.add(c.who, 'nerve', 1)] },
  },
  on: {
    enter: () => [fx.say('{who} steps in.')],
    spook: () => [fx.say('{who} is spooked.')],
  },
})
