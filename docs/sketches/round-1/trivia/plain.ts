// plain.ts — Family Trivia with every default accepted.
// IMAGINED API: everything imported from 'threshold' is invented for this sketch. Nothing here runs.
import {
  game, sharedScreen, lobby, leave, byScore, na,
  budget, flag, everyone, sign, card,
  spend, grant, clear, set, award, cue, raise, refuse,
} from 'threshold'

export const QUESTIONS = [
  { ask: 'Which planet is closest to the sun?', cards: ['Venus', 'Mercury', 'Mars', 'Earth'], right: 1 },
  { ask: 'How many legs does a spider have?', cards: ['Six', 'Eight', 'Ten', 'Twelve'], right: 1 },
  { ask: 'What do bees make?', cards: ['Honey', 'Milk', 'Silk', 'Jam'], right: 0 },
  { ask: 'Which ocean is the largest?', cards: ['Atlantic', 'Indian', 'Arctic', 'Pacific'], right: 3 },
  { ask: 'What do blue and yellow paint make?', cards: ['Purple', 'Orange', 'Green', 'Brown'], right: 2 },
]

export default game({
  name: 'Family Trivia',
  surfaces: sharedScreen(),

  // The six core things. Silence is a load error, so all six are said.
  enter: lobby({ min: 2 }),
  exit: leave,
  eliminate: na,
  acquire: na,
  vitality: na,
  resolve: byScore,

  // Per-player numbers, scoped to the Room, refilled at the start of every round.
  metrics: {
    guesses: budget({ start: 1, renew: 'round' }),
    solved: flag({ renew: 'round' }),
  },

  rounds: {
    count: QUESTIONS.length,
    scene: ({ round, phase }) => [
      sign(QUESTIONS[round].ask),
      ...QUESTIONS[round].cards.map((text, i) =>
        card({ text, material: 'glass', pick: ['answer', i], glow: phase.name === 'reveal' && i === QUESTIONS[round].right })),
    ],
    phases: {
      ask: {
        lasts: 20,
        until: everyone('guesses', 0),
        on: {
          // `spend` fails when no guess is left, which undoes the whole action and shows the default refusal.
          answer: ({ me, round }, i: number) => [spend(me, 'guesses'), raise(i === QUESTIONS[round].right ? 'right' : 'wrong', me)],
          right: ({ me, phase }) => [clear(me, 'guesses'), set(me, 'solved'), award(me, Math.ceil(phase.left)), cue('right', me)],
          wrong: ({ me }) => [cue('wrong', me)],
        },
        // The apple: anything that confers vitality is one extra guess here, whatever the amount.
        interpret: {
          vitality: ({ me }) => (me.solved ? refuse() : [grant(me, 'guesses')]),
        },
      },
      reveal: { lasts: 5 },
    },
  },
})
