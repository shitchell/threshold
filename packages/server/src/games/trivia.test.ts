import { describe, it, expect } from 'vitest';
import { asSessionId } from '@threshold/core';
import { trivia } from './trivia';

const a = asSessionId('a');
const b = asSessionId('b');
const answer = (option: number) => ({ verb: 'answer', payload: { option } });
// In the POC question set, the correct option is index 1 for every question.

describe('trivia reducer', () => {
  it('starts at question 0 with no scores', () => {
    const s = trivia.createInitialState();
    expect(s.phase).toBe('question');
    expect(s.qIndex).toBe(0);
    expect(s.scores).toEqual({});
  });

  it('a correct answer scores +1 and advances (solo)', () => {
    const s1 = trivia.reduce(trivia.createInitialState(), answer(1), { actor: a, participants: [a] });
    expect(s1.scores[a]).toBe(1);
    expect(s1.qIndex).toBe(1);
    expect(s1.answers).toEqual({}); // cleared on advance
  });

  it('a WRONG answer scores nothing (negative case) but still advances', () => {
    const s1 = trivia.reduce(trivia.createInitialState(), answer(0), { actor: a, participants: [a] });
    expect(s1.scores[a]).toBeUndefined();
    expect(s1.qIndex).toBe(1);
  });

  it('ignores a double answer and only advances once all participants have answered', () => {
    const s0 = trivia.createInitialState();
    const s1 = trivia.reduce(s0, answer(1), { actor: a, participants: [a, b] });
    expect(s1.qIndex).toBe(0); // b hasn't answered → no advance
    expect(s1.scores[a]).toBe(1);

    const s2 = trivia.reduce(s1, answer(0), { actor: a, participants: [a, b] });
    expect(s2).toEqual(s1); // a's second answer is ignored

    const s3 = trivia.reduce(s2, answer(1), { actor: b, participants: [a, b] });
    expect(s3.qIndex).toBe(1); // everyone answered → advance
    expect(s3.scores[b]).toBe(1);
  });

  it('reaches phase "done" (resolve) after the last question', () => {
    let s = trivia.createInitialState();
    s = trivia.reduce(s, answer(1), { actor: a, participants: [a] });
    s = trivia.reduce(s, answer(1), { actor: a, participants: [a] });
    s = trivia.reduce(s, answer(1), { actor: a, participants: [a] });
    expect(s.phase).toBe('done');
    expect(s.scores[a]).toBe(3);
  });

  it('does not mutate the input state (purity)', () => {
    const s0 = trivia.createInitialState();
    const snapshot = structuredClone(s0);
    trivia.reduce(s0, answer(1), { actor: a, participants: [a] });
    expect(s0).toEqual(snapshot);
  });
});
