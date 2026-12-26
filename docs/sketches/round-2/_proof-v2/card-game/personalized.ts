import { extend, fx } from 'threshold'
import plain from './plain'

const suits = ['clubs', 'diamonds', 'hearts', 'spades']

export default extend(plain, {
  turns: { lasts: '20s', onTimeout: 'draw' },        // the timer draws for you
  state: { suit: '' },                               // the suit the last eight named; '' = follow the top card
  actions: {
    play: {
      target: c => {
        const { cards, suit } = c.state
        const top = cards.top()
        return cards.hand(c.who).filter(card => card.rank === 8 || card.rank === top.rank || card.suit === (suit || top.suit))
      },
      choose: c => (c.state.cards.card(c.target).rank === 8 ? suits : []),
      do: {
        also: c => [
          fx.patch({ suit: c.choice }),
          c.state.cards.hand(c.who).length === 2 && fx.cue('last-card', c.who),
        ],
      },
    },
  },
  pieces: { card: { back: 'tartan' } },
  cues: { 'last-card': { sound: 'last-card', text: '{who}: "Last card!"' } },
})
