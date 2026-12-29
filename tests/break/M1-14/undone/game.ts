import { budget, fx, game, type Effect, type Thing } from 'threshold'

/** Everything a rule of this chunk can leave in a Room, in one list: a line, a point, a question, a place, a mark, a follow-on and the Room's end. */
const deed = (who: Thing): Effect[] => [
  fx.say('{who} does the deed.'),
  fx.add(who, 'score', 1),
  fx.ask(who, { say: ['Was it done?'], yes: [fx.say('{who} says so.')] }),
  fx.place(who, 'porch'),
  fx.mark(who, 'splat', 'red'),
  fx.raise('echo', { who }),
  fx.resolve({ winner: who, because: 'The deed is done.' }),
]

export default game({
  world: { kind: 'hall' },
  room: { keep: 'until-empty' },
  metrics: { coins: budget({ start: 1 }) },
  triggers: [{ metric: 'score', atLeast: 3, raise: 'win' }],
  actions: {
    poke: { do: c => [fx.add(c.who, 'score', 1)] },
    dare: { do: c => [fx.ask(c.who, { say: ['Jump the gap?'], yes: [fx.say('{who} jumps.')] })] },
    // The deed, kept: everything the five below must not leave.
    deed: { do: c => deed(c.who) },
    // Refused at its last effect.
    refused: { do: c => [...deed(c.who), fx.refuse('Not so.')] },
    // A group that fails at its last effect, for nobody holds two coins: undone by itself, and the line after it stands.
    group: { do: c => [fx.attempt(...deed(c.who), fx.add(c.who, 'coins', -2)), fx.say('{who} tried.')] },
    // A follow-on that fails at its last effect: undone alone, and the line that raised it stands.
    follow: { do: c => [fx.say('{who} tries.'), fx.raise('fail', { who: c.who })] },
    // A unit with no end, the deed in its action's own batch.
    away: { do: c => [...deed(c.who), fx.raise('round', { who: c.who })] },
    // A unit with no end, the deed in a follow-on that committed before the budget ran out.
    later: { do: c => [fx.raise('done', { who: c.who }), fx.raise('round', { who: c.who })] },
    // Units with no end that move a score across the trigger's test, upwards and downwards.
    rise: { do: c => [fx.add(c.who, 'score', 1), fx.raise('round', { who: c.who })] },
    fall: { do: c => [fx.set(c.who, 'score', 0), fx.raise('round', { who: c.who })] },
    // A question whose `yes` starts a unit with no end: the unit that is undone is the answer's.
    tempt: { do: c => [fx.ask(c.who, { say: ['Go round?'], yes: [fx.add(c.who, 'score', 1), fx.raise('round', { who: c.who })] })] },
  },
  on: {
    echo: () => [fx.say('an echo for {who}')],
    win: () => [fx.say('{who} wins.')],
    done: c => deed(c.who),
    fail: c => [...deed(c.who), fx.add(c.who, 'coins', -2)],
    round: c => [fx.say('round and round'), fx.raise('round', { who: c.who })],
  },
})
