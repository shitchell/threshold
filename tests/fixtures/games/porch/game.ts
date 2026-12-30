import { fx, game, int } from 'threshold'

// A hub with rules of its own: whoever lands in it — at first contact, or back from a Room — is greeted and counted,
// and is told so while they hold no pass.
export default game({
  listed: false,
  world: { kind: 'hall' },
  metrics: { visits: int(), pass: int({ scope: 'game' }) },
  triggers: [{ metric: 'pass', atMost: 0, raise: 'stop' }],
  on: {
    enter: c => [fx.add(c.who, 'visits', 1), fx.say('{who} is greeted.')],
    stop: () => [fx.say('{who} holds no pass.')],
  },
})
