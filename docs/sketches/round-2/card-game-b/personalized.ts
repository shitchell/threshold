import { extend, fx } from 'threshold'
import plain from './plain'

const suits = ['clubs', 'diamonds', 'hearts', 'spades']

export default extend(plain, {
  turns: { lasts: '20s' },
  onTimeout: 'draw',
  state: { suit: '' },
  actions: {
    play: {
      target: c => {
        const top = c.state.table.top('discard')
        const suit = c.state.suit || top.suit
        return c.state.table.hand(c.who).filter(card => card.rank === 8 || card.suit === suit || card.rank === top.rank)
      },
      choose: c => (c.target.is('8') ? suits : []),
      do: {
        also: c => {
          const left = c.state.table.hand(c.who).length - 1
          return [
            fx.patch({ suit: left && c.target.is('8') ? c.choice : '' }),
            left === 1 && fx.cue('last-card', c.who),
          ]
        },
      },
    },
  },
  pieces: { card: { back: 'tartan' } },
  cues: { 'last-card': { sound: 'last-card', text: '{who}: "Last card!"' } },
})
