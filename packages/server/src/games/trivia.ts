import { asPlaceId } from '@threshold/core';
import type { PlaceDef } from '../place';

interface Q {
  q: string;
  options: string[];
  correct: number;
}

const QUESTIONS: Q[] = [
  { q: 'Which planet is known as the Red Planet?', options: ['Venus', 'Mars', 'Jupiter', 'Saturn'], correct: 1 },
  { q: 'What is 7 × 8?', options: ['54', '56', '48', '64'], correct: 1 },
  { q: 'A group of crows is called a…?', options: ['Pack', 'Murder', 'Flock', 'Herd'], correct: 1 },
];

// RoomState — Game-private, strongly typed, server-authoritative (design §9c).
export interface TriviaState {
  phase: 'question' | 'done';
  qIndex: number;
  answers: Record<string, number>; // sessionId -> chosen option (current question)
  scores: Record<string, number>; // sessionId -> total score
  bonusGuesses: Record<string, number>; // crossover: extra guesses granted by using a coin here
}

export const trivia: PlaceDef<TriviaState> = {
  manifest: {
    id: asPlaceId('trivia'),
    type: 'game',
    name: 'Trivia Night',
    description: 'A tiny shared-screen quiz. Answer to score.',
    tags: ['party', 'quiz', 'shared-screen'],
    minPlayers: 1,
    maxPlayers: 8,
    capabilities: ['enter', 'exit', 'resolve', 'vitality'],
  },

  createInitialState: () => ({ phase: 'question', qIndex: 0, answers: {}, scores: {}, bonusGuesses: {} }),

  reduce(state, action, ctx) {
    // Crossover: apply an effect emitted by an item interpreter (design §10).
    if (action.verb === 'applyEffect') {
      const eff = action.payload as { kind?: string; target?: string; n?: number } | undefined;
      if (eff?.kind === 'trivia:grantGuess' && eff.target) {
        const prev = state.bonusGuesses[eff.target] ?? 0;
        return { ...state, bonusGuesses: { ...state.bonusGuesses, [eff.target]: prev + (eff.n ?? 0) } };
      }
      return state;
    }

    if (state.phase !== 'question' || action.verb !== 'answer') return state;

    const payload = action.payload as { option?: number } | undefined;
    const option = payload?.option;
    const q = QUESTIONS[state.qIndex];
    if (q === undefined || option === undefined) return state;
    if (state.answers[ctx.actor] !== undefined) return state; // already answered this question

    const answers = { ...state.answers, [ctx.actor]: option };
    const scores = { ...state.scores };
    if (option === q.correct) scores[ctx.actor] = (scores[ctx.actor] ?? 0) + 1;

    // Advance once everyone currently in the Room has answered (solo → advances immediately).
    const everyoneAnswered = ctx.participants.every((p) => answers[p] !== undefined);
    if (!everyoneAnswered) return { ...state, answers, scores };

    const nextIndex = state.qIndex + 1;
    if (nextIndex >= QUESTIONS.length) {
      return { phase: 'done', qIndex: state.qIndex, answers, scores, bonusGuesses: state.bonusGuesses }; // `resolve`
    }
    return { phase: 'question', qIndex: nextIndex, answers: {}, scores, bonusGuesses: state.bonusGuesses };
  },

  // Crossover interpreter: the coin's abstract `fortune` becomes a Trivia "extra guess" (design D7).
  interpretItem({ item, actor }) {
    const fortune = item.getAffordance('use')?.confers?.fortune ?? 0;
    if (fortune <= 0) return []; // decline → tolerant-reader degradation (item inert here)
    return [{ kind: 'trivia:grantGuess', target: actor, n: fortune }];
  },

  view: (state) => {
    const q = QUESTIONS[state.qIndex];
    return {
      phase: state.phase,
      qIndex: state.qIndex,
      total: QUESTIONS.length,
      question: q?.q ?? null,
      options: q?.options ?? [],
      answeredBy: Object.keys(state.answers),
      scores: state.scores,
      bonusGuesses: state.bonusGuesses,
    };
  },
};
