// Family Trivia — personalized: only what differs from plain.ts.
import { extend, fx } from 'threshold'
import plain from './plain'

export default extend(plain, {
  // Three lives. The Room resolves, so health is borrowed: everyone starts at three hearts and nothing follows
  // them out. "Health reaches 0 → eliminate" comes with vitality; eliminated players watch the rest.
  core: { vitality: { ceiling: 3 }, eliminate: 'spectate' },
  hud: { health: 'hearts' },

  // Custom card look. Glass keeps its reactions (it still shatters); only the look is re-mixed.
  materials: { glass: { look: 'frosted', tint: 'amber' } },
  pieces: { card: { corners: 'round', font: 'marker' } },

  // Custom wrong-answer sound.
  cues: { wrong: 'sad-trombone' },

  // Themed refusal for anything tagged `weapon`: checked first, so no card is ever shot.
  refuse: { weapon: 'The quizmaster covers the cards: "Wits only. Holster it."' },

  // The one behaviour change: a wrong answer costs a heart (1 = one of this Game's three).
  rounds: { steps: { ask: { on: { wrong: ({ who }) => [fx.hurt(who, 1)] } } } },
})
