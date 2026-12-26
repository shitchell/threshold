// personalized.ts — Family Trivia, saying only what differs from plain.ts.
// IMAGINED API: everything imported from 'threshold' is invented for this sketch. Nothing here runs.
import { extend, also, hurt, spectate } from 'threshold'
import plain from './plain'

export default extend(plain, {
  // Three lives on the shared health metric. The built-in "health reaches 0 -> eliminate" trigger
  // is assumed to switch on by itself once vitality is applicable, so it is not written here.
  vitality: { ceiling: 3 },
  eliminate: spectate,
  hud: { health: 'hearts' },

  // Custom card look: glass keeps its reactions (it still shatters), only the look is re-mixed.
  look: { card: { material: { glass: { tint: 'amber', frosted: true } }, corners: 'round', font: 'marker' } },

  // Custom wrong-answer sound. Dropping `cues/wrong.ogg` into the game folder would do this with no line at all.
  cues: { wrong: { sound: 'sad-trombone' } },

  // Themed refusal for anything tagged `weapon`. Refused before the world reacts, so no card shatters.
  refuse: { weapon: 'The quizmaster covers the cards: "Wits only. Holster it."' },

  // The one behaviour change: a wrong answer also costs a heart (1 = one of this game's 3 hearts).
  rounds: { phases: { ask: { on: { wrong: also(({ me }) => [hurt(me, 1)]) } } } },
})
