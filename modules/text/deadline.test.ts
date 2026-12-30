import { afterEach, describe, expect, it, vi } from 'vitest';
import { configure, settings } from '../server';
import { answerDeadline } from './deadline';

describe('the setting answerDeadline', () => {
  afterEach(() => vi.unstubAllEnvs());

  it('is declared with the other settings of threshold.config.ts, at 30s', () => {
    expect(settings.answerDeadline.default).toBe('30s');
    expect(configure(undefined).answerDeadline).toBe('30s');
  });

  it('is one that threshold.config.ts may set', () => {
    expect(configure({ settings: { answerDeadline: '5s' } }).answerDeadline).toBe('5s');
  });

  it('is 30 seconds for a call whose environment and whose folder set none', async () => {
    vi.stubEnv('THRESH_ANSWER_DEADLINE', undefined);
    expect(await answerDeadline()).toBe(30);
  });

  it('is what THRESH_ANSWER_DEADLINE says, in any unit of time', async () => {
    vi.stubEnv('THRESH_ANSWER_DEADLINE', '2min');
    expect(await answerDeadline()).toBe(120);
  });
});
