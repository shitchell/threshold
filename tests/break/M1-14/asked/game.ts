import { budget, fx, game } from 'threshold'

/**
 * Questions and endings that `dare` and `finish` of `chain` do not put: a question to somebody else, a `yes` that
 * goes on (points that meet a trigger's test, a follow-on, the Room's end, a question of its own, a price nobody can
 * pay), and a Room that ends twice in one unit.
 */
export default game({
  world: { kind: 'hall' },
  room: { keep: 'until-empty' },
  metrics: { coins: budget({ start: 1 }) },
  triggers: [{ metric: 'score', atLeast: 3, raise: 'win' }],
  core: { resolve: { when: { anyone: { metric: 'score', atLeast: 7 } }, outcome: { because: 'Seven links.' } } },
  actions: {
    poke: { do: c => [fx.add(c.who, 'score', 1)] },
    // A question put to the other traveler.
    quiz: { do: c => [fx.ask(c.who.opponent, { say: ['Do you yield?'], yes: [fx.say('Yielded.')] })] },
    // `yes` goes on: the points that meet the trigger's test, and a follow-on.
    bet: { do: c => [fx.ask(c.who, { say: ['Bet it all?'], yes: [fx.add(c.who, 'score', 3), fx.raise('echo', { who: c.who })] })] },
    // `yes` ends the Room.
    pact: { do: c => [fx.ask(c.who, { say: ['End it here?'], yes: [fx.resolve({ winner: c.who, because: 'By pact.' })] })] },
    // `yes` asks the next question.
    twice: { do: c => [fx.ask(c.who, { say: ['Sure?'], yes: [fx.ask(c.who, { say: ['Really sure?'], yes: [fx.say('{who} is sure.')] })] })] },
    // `yes` costs two coins, and nobody holds two.
    loan: { do: c => [fx.ask(c.who, { say: ['Pay two coins?'], yes: [fx.add(c.who, 'coins', -2), fx.say('Paid.')] })] },
    // The Room ends twice in one unit: by hand, for the other traveler, and by the seven points `core.resolve` waits for.
    both: { do: c => [fx.add(c.who, 'score', 7), fx.resolve({ winner: c.who.opponent, because: 'By hand.' })] },
    // The Room ends twice in one list.
    again: { do: c => [fx.resolve({ winner: c.who, because: 'First.' }), fx.resolve({ winner: c.who.opponent, because: 'Second.' })] },
  },
  on: {
    echo: () => [fx.say('an echo for {who}')],
    win: () => [fx.say('{who} wins.')],
  },
})
