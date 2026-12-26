import { extend, fx } from 'threshold'
import plain from './plain'

export default extend(plain, {
  turns: { lasts: '20s' },                           // plain's `idle: 'draw'` already says what a run-out turn does
  state: { suit: '' },                               // the suit the last eight named; '' = follow the top card
  pieces: { card: { back: 'tidepool' } },
  cues: { 'last-card': { sound: 'last-card', text: '{who} calls: last card!' } },
  actions: {
    play: {
      target: c => {
        const { cards, suit } = c.state
        const top = cards.top()
        return cards.hand(c.who).filter(card => card.rank === '8' || card.rank === top.rank || card.suit === (suit || top.suit))
      },
      choose: c => (c.target.rank === '8' && c.state.cards.hand(c.who).length > 1 ? ['hearts', 'diamonds', 'clubs', 'spades'] : []),
      do: {
        also: c => [
          fx.patch({ suit: c.choice }),
          c.choice && fx.say(`{who} plays an eight and names ${c.choice}.`),
          c.state.cards.hand(c.who).length === 2 && fx.cue('last-card', c.who),
        ],
      },
    },
  },
})
