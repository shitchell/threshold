import { describe, expect, it } from 'vitest';
import { load, type Checked } from './load';

const games = (lines: string[], exit: number | null = 0): Checked => ({ folders: ['games/hub', 'games/trivia'], lines, exit });
const fixtures = (lines: string[], exit: number | null = 1): Checked => ({
  folders: ['tests/fixtures/refused/no-spine/bare', 'tests/fixtures/refused/not-built/uses-deck'],
  lines,
  exit,
});

const accepted = ['hub · ACCEPTED · spine hall · players 1–8 · Room kept forever · 1 warning', 'trivia · ACCEPTED · spine rounds · players 2–8 · Room kept until empty'];
const refused = ['bare · REFUSED no-spine · no spine: …', 'uses-deck · REFUSED not-built · deck(): …'];
const none: Checked = { folders: [], lines: [], exit: null };

describe('load (C4)', () => {
  it('passes when every Game is accepted and every fixture is refused with the code of its folder', () => {
    const result = load(games(accepted), fixtures(refused));
    expect(result.state).toBe('pass');
    expect(result.detail).toBe('2 of 2 accepted · 2 of 2 fixtures refused as expected');
  });

  it('fails when a Game is refused, and says how to see why', () => {
    const result = load(games([accepted[0] ?? '', 'trivia · REFUSED core-unwritten · vitality: …'], 1), fixtures(refused));
    expect(result.state).toBe('fail');
    expect(result.detail).toContain('1 of 2 accepted');
    expect(result.failures).toEqual([{ what: 'games/trivia is not accepted: trivia · REFUSED core-unwritten · vitality: …', rerun: 'threshold check games/trivia' }]);
  });

  it('fails when a fixture is accepted', () => {
    const result = load(games(accepted), fixtures(['bare · ACCEPTED · spine rounds · players 2', refused[1] ?? '']));
    expect(result.state).toBe('fail');
    expect(result.detail).toContain('1 of 2 fixtures refused as expected');
    expect(result.failures[0]?.what).toContain('tests/fixtures/refused/no-spine/bare is not refused as no-spine');
  });

  it('fails when a fixture is refused with a code that is not its folder', () => {
    const result = load(games(accepted), fixtures([refused[0] ?? '', 'uses-deck · REFUSED no-spine · no spine: …']));
    expect(result.state).toBe('fail');
    expect(result.failures[0]?.what).toContain('tests/fixtures/refused/not-built/uses-deck is not refused as not-built');
  });

  it('does not take a code that only begins with the folder name', () => {
    expect(load(games(accepted), fixtures([refused[0] ?? '', 'uses-deck · REFUSED not-built-yet · deck(): …'])).state).toBe('fail');
  });

  it('fails when no folder was checked', () => {
    const result = load(none, none);
    expect(result.state).toBe('fail');
    expect(result.failures[0]?.what).toBe('no folder was checked');
  });

  it('passes with Games and no fixture', () => {
    expect(load(games(accepted), none).state).toBe('pass');
  });

  it('fails when the call over the Games did not exit 0, whatever its lines say', () => {
    const result = load(games(accepted, 1), fixtures(refused));
    expect(result.state).toBe('fail');
    expect(result.failures[0]?.what).toContain('exited 1');
  });

  it('fails when the call over the fixtures did not exit 1', () => {
    expect(load(games(accepted), fixtures(refused, 0)).state).toBe('fail');
  });

  it('fails when a folder got no line', () => {
    const result = load(games([accepted[0] ?? '']), fixtures(refused));
    expect(result.state).toBe('fail');
    expect(result.failures.map((failure) => failure.what).join(' ')).toContain('games/trivia');
  });
});
