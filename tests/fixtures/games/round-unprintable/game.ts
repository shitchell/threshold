import { fx, game } from 'threshold'

// Rounds beside an action of the Game's own that says a line holding a control character (U+001F) to the other seat alone: whoever nudges is shown none.
export default game({
  players: 2,
  actions: { nudge: { do: c => [fx.say('psst\u001fpsst', c.who.opponent)] } },
  rounds: {
    each: [{ question: 'One or two?', choices: ['One', 'Two'], right: 0 }],
    steps: { guess: { kind: 'poll' }, reveal: { kind: 'reveal' } },
  },
})
