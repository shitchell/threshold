import { extend, board, fx } from 'threshold'
import plain from './plain'

export default extend(plain, {
  turns: { lasts: '20s', onTimeout: 'draw', away: 'wait' },
  state: { suit: '', b: board(19, 19, { stones: ['marble', 'glass'] }), trade: { a: 5 } },
  actions: { play: { choose: ['hearts', 'spades'], refusal: 'Not now.', do: { also: c => [fx.patch({ suit: c.choice }), fx.say(c.state.suit)] } } },
})

const added = extend(plain, { state: { suit: '' } })
export const twice = extend(added, { on: { start: c => [fx.patch({ suit: 'hearts' }), c.state.cards.deal()] } })   // a patch of a patch sees the added state

export const misspelt = extend(added, { on: { start: () => [fx.patch({ siut: 'x' })] } })                          // BAD: misspelt state key
export const wrongType = extend(added, { on: { start: c => [fx.say(c.state.suit.toFixed())] } })                   // BAD: suit is a string
export const noSuch = extend(added, { on: { start: c => [fx.say(c.state.nope)] } })                                // BAD: no such state
export const retype1 = extend(plain, { state: { cards: 5 } })                                                      // BAD: a number is not a deck
export const retype2 = extend(plain, { state: { cards: board(3, 3) } })                                            // BAD: a board is not a deck
export const retype3 = extend(plain, { state: { checkpoint: 5 } })                                                 // BAD: a number is not a string
export const retype4 = extend(plain, { state: { trade: 5 } })                                                      // BAD: a number is not a record
export const retype5 = extend(plain, { state: { trade: { a: 'x' } } })                                             // BAD: wrong inner type
export const unknown = extend(plain, { stat: { suit: '' } })                                                       // BAD: unknown key in a patch
export const hud = extend(plain, { hud: { gueses: false } })                                                       // BAD: no such HUD module

// The known false alarm: a rule written without its context that patches a key THIS patch adds. Write `c => …` and it passes (the line after).
export const alarm = extend(plain, { state: { suit: '' }, on: { start: () => [fx.patch({ suit: 'hearts' })] } })   // FALSE
export const noAlarm = extend(plain, { state: { suit: '' }, on: { start: c => [fx.patch({ suit: 'hearts' })] } })
