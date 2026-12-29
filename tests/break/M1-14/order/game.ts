import { budget, fx, game } from 'threshold'

/**
 * Follow-ons in more than one line: a raise that raises, a raise beside a trigger, a trigger met inside a follow-on,
 * a follow-on that reads what the one before it wrote, one that fails with others queued behind it — and a circle
 * that no rule raises: `drop` and `lift` are raised by triggers alone, each rule making the other trigger's test true.
 */
export default game({
  world: { kind: 'hall' },
  room: { keep: 'until-empty' },
  metrics: { coins: budget({ start: 1 }), gems: budget({ start: 0 }), tokens: budget({ start: 1 }) },
  triggers: [
    { metric: 'score', atLeast: 3, raise: 'win' },
    { metric: 'gems', atLeast: 1, raise: 'drop' },
    { metric: 'tokens', atMost: 0, raise: 'lift' },
  ],
  actions: {
    poke: { do: c => [fx.add(c.who, 'score', 1)] },
    // One follow-on.
    one: { do: c => [fx.say('one'), fx.raise('right', { who: c.who })] },
    // Two follow-ons, the first of which raises a third.
    fork: { do: c => [fx.say('fork'), fx.raise('left', { who: c.who }), fx.raise('right', { who: c.who })] },
    // The points that meet the trigger's test, written before a raise.
    leap: { do: c => [fx.add(c.who, 'score', 3), fx.raise('right', { who: c.who })] },
    // The same points, written by a follow-on that has another queued behind it.
    late: { do: c => [fx.raise('gain', { who: c.who }), fx.raise('right', { who: c.who })] },
    // A follow-on that tells the score, before and after one that writes it.
    count: { do: c => [fx.add(c.who, 'score', 1), fx.raise('tell', { who: c.who }), fx.raise('bump', { who: c.who }), fx.raise('tell', { who: c.who })] },
    // A follow-on that fails, for nobody holds two coins, and one that refuses, each with another queued behind it.
    stumble: { do: c => [fx.say('{who} stumbles.'), fx.raise('pay', { who: c.who }), fx.raise('right', { who: c.who })] },
    balk: { do: c => [fx.add(c.who, 'score', 1), fx.raise('nay', { who: c.who }), fx.raise('right', { who: c.who })] },
    // Everything a raise can carry.
    send: { do: c => [fx.raise('sent', { who: c.who, target: c.who.opponent, amount: 5 })] },
    // The points that meet the trigger's test, written to somebody else.
    gift: { do: c => [fx.add(c.who.opponent, 'score', 3)] },
    // The same points, written to everybody in one list.
    rain: { do: c => c.world.travelers.map(each => fx.add(each, 'score', 3)) },
    // One gem: `drop` takes it and a token, `lift` gives both back, and so on.
    seesaw: { do: c => [fx.add(c.who, 'gems', 1)] },
  },
  on: {
    left: c => [fx.say('left'), fx.raise('leaf', { who: c.who })],
    right: () => [fx.say('right')],
    leaf: () => [fx.say('leaf')],
    gain: c => [fx.add(c.who, 'score', 3)],
    bump: c => [fx.add(c.who, 'score', 1)],
    tell: c => [fx.say(`the score is ${c.who.score}`)],
    pay: c => [fx.add(c.who, 'coins', -2)],
    nay: () => [fx.refuse('Nay.')],
    sent: c => [fx.say(`{who} sends {target} ${c.amount}`)],
    win: () => [fx.say('{who} wins.')],
    drop: c => [fx.add(c.who, 'gems', -1), fx.add(c.who, 'tokens', -1)],
    lift: c => [fx.add(c.who, 'tokens', 1), fx.add(c.who, 'gems', 1)],
  },
})
