import { budget, fx, game } from 'threshold'

export default game({
  world: { kind: 'hall' },
  room: { keep: 'until-empty' },
  state: { pings: 0 },
  metrics: { coins: budget({ start: 1 }) },
  // `win` when a score reaches 3; `greet` is true of everybody who enters, for everybody starts with a coin.
  triggers: [
    { metric: 'score', atLeast: 3, raise: 'win' },
    { metric: 'coins', atLeast: 1, raise: 'greet' },
  ],
  core: { resolve: { when: { anyone: { metric: 'score', atLeast: 7 } }, outcome: { because: 'Seven links.' } } },
  cues: { fanfare: { text: '{who} hears a fanfare.' }, hush: 'soft-chime' },
  actions: {
    // A follow-on: `pong` runs after `ping` has committed, as a batch of its own.
    ping: { do: c => [fx.say('ping from {who}'), fx.raise('pong', { who: c.who })] },
    // A chain with no end: every `again` raises the next.
    loop: { do: c => [fx.add(c.who, 'score', 1), fx.raise('again', { who: c.who })] },
    poke: { do: c => [fx.add(c.who, 'score', 1)] },
    reset: { do: c => [fx.set(c.who, 'score', 0)] },
    dare: { do: c => [fx.ask(c.who, { say: ['Jump the gap?', 'It is a long way down.'], yes: [fx.say('{who} jumps.')] })] },
    finish: { do: c => [fx.resolve({ winner: c.who, because: 'The chain is whole.' })] },
    // A follow-on that fails, for nobody holds two coins: it is undone alone, and what raised it stands.
    fumble: { do: c => [fx.say('{who} fumbles.'), fx.raise('pay', { who: c.who })] },
    // A follow-on whose rule throws.
    crash: { do: c => [fx.say('{who} lights the fuse.'), fx.raise('boom', { who: c.who })] },
    // A follow-on about a thing: the table of `touch` is read by the id and the kind of what was touched. Who is touched is a traveler, and no traveler has the id `bob`, whatever they are called.
    tag: { do: c => [fx.raise('touch', { who: c.who, target: c.who.opponent })] },
    cheer: { do: c => [fx.cue('fanfare', c.who)] },
    hush: { do: () => [fx.cue('hush'), fx.say('after the hush')] },
    step: { do: c => [fx.place(c.who, 'porch')] },
    brand: { do: c => [fx.mark(c.who, 'splat', 'red')] },
    vanish: { do: c => [fx.remove(c.who)] },
    sweep: { do: () => [fx.remove('dust'), fx.say('swept')] },
  },
  on: {
    pong: () => [fx.say('pong to {who}')],
    again: c => [fx.raise('again', { who: c.who })],
    win: () => [fx.say('{who} wins the chain.')],
    greet: () => [fx.say('welcome, {who}')],
    pay: c => [fx.add(c.who, 'score', 1), fx.add(c.who, 'coins', -2)],
    boom: () => {
      throw new Error('the fuse was wet')
    },
    touch: {
      bob: () => [fx.say('bob flinches.')],
      traveler: () => [fx.say('{who} touches {target}.')],
    },
    // What a spine that turns one input into two actions raises: the second refuses.
    first: c => [fx.add(c.who, 'score', 1)],
    second: () => [fx.refuse('The second half cannot be.')],
  },
})
