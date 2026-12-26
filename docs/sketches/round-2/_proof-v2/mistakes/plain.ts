// Deliberate mistakes against the v2 surface. Lines are marked:
//   BAD    wrong, and must be a type error
//   GAP    wrong, and NOT caught — a known gap of the types, kept here so that it stays visible
//   FALSE  right, and reported as an error — a known false alarm
// `bash check.sh _proof-v2/mistakes threshold.v2.d.ts` must report "tsc_errors":29: one per BAD line (28) and one per FALSE line (1),
// and nothing on any other line. (An unknown key is reported only when its object has no other error, so those sit in objects of their own.)
import { game, fx, deck, board, budget } from 'threshold'

export default game({
  players: [2, 6],
  turns: 'alternate',
  state: { cards: deck(), b: board(19, 19), checkpoint: 'spawn', trade: { a: 1, b: 2 } },
  metrics: { guesses: budget() },
  actions: {
    play: {
      target: c => c.state.cards.hand(c.who),
      do: c => [
        c.state.cards.discard(c.target),
        fx.say(String(c.target.contents.length + c.choice.length + c.step.length)),
        ...c.state.b.rays(c.target, 3).map(([x, y, z]) => fx.strike(z)),
      ],
    },
  },
  interpret: { vitality: { also: c => [fx.heal(c.target, c.amount)] }, damage: 'strike' },
  hud: { guesses: 'pips', turn: false, health: { steps: 5, lost: 'wound' } },
  core: { resolve: c => c.who.score > 9 && { ranks: [[c.who, c.who.opponent]], because: 'a tie' } },
})

export const rules = game({
  state: { cards: deck(), b: board(19, 19) },
  actions: {
    play: {
      do: c => [
        c.state.cards.top().rank === '8' && fx.say('x'),                    // BAD: a rank is a number
        fx.take('coin', c.who),                                             // BAD: take wants things
        fx.onceEach(fx.say('x')),                                           // BAD: the first argument is the traveler
        fx.say(c.step.toFixed()),                                           // BAD: step is a string
        fx.say(c.choice.toFixed()),                                         // BAD: choice is a string
        fx.say(c.who.contents.toFixed()),                                   // BAD: contents is a list of things
        ...c.state.b.rays(c.target, 2).map(([x, y, z]) => fx.strike(x)),    // BAD: a ray of 2 has no third cell
      ],
    },
  },
  turns: 'alternate',
})

export const choose = game({ turns: 'alternate', actions: { play: { choose: 5, do: () => [] } } })               // BAD: a list or a function
export const timeout = game({ turns: { onTimeout: 5 } })                                                         // BAD: a word
export const roundTimeout = game({ rounds: { lasts: '90s', onTimeout: 'coin-toss' } })                           // BAD: not a round-timeout word
export const message = game({ turns: 'alternate', messages: { cantUze: 'no' } })                                 // BAD: not a stock message
export const condition = game({ turns: 'alternate', conditions: { burning: { confers: 'lots' } } })              // BAD: confers is name → number
export const stock = game({ turns: 'alternate', interpret: { damage: 'smash' } })                                // BAD: not a stock word
export const free = game({ turns: 'alternate', free: 'shoot' })                                                  // BAD: a list
export const module = game({ turns: 'alternate', metrics: { guesses: budget() }, hud: { gueses: false } })       // BAD: no such HUD module
export const moduleStock = game({ turns: 'alternate', hud: { helth: 'hearts' } })                                // BAD: no such HUD module
export const key = game({ turns: 'alternate', turnz: 1 })                                                        // BAD: unknown key
export const metric = game({ world: { kind: 'side-view', map: [], legend: {} }, hud: { health: 'hearts' }, on: { fall: c => [fx.add(c.who, 'score', c.who.gueses)] } })  // BAD: no such metric — and `hud` did not hide it

// The known gap, in v1 as well: a rule written without its context is checked before the Game's state type is known,
// so a misspelt key in fx.patch passes. The loader has to check a patch against the state when it applies it.
export const gap = game({ turns: 'alternate', state: { checkpoint: 'spawn' }, on: { start: () => [fx.patch({ chekpoint: 'x' })] } })   // GAP
