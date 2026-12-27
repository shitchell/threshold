import { existsSync, readdirSync } from 'node:fs';
import { expect, it } from 'vitest';
import { refusals } from '../commands';
import { say, wordless, type Viewer } from './index';

const viewer: Viewer = { units: 'metric' };

/** The block kinds `shared/view` holds: one file each. */
function blockKinds(): string[] {
  const folder = new URL('../view/blocks/', import.meta.url);
  return existsSync(folder) ? readdirSync(folder).flatMap((file) => (/^[^.]+\.ts$/.test(file) ? [file.slice(0, -3)] : [])) : [];
}

it('every registered piece has words', async () => {
  expect(await wordless('command', refusals)).toEqual([]);
  expect(await wordless('block', blockKinds())).toEqual([]);
});

it('a registered piece with no words turns the registry test red', async () => {
  expect(await wordless('command', [...refusals, 'never-said'])).toEqual(['command/never-said']);
  expect(await wordless('never-a-family', ['unknown'])).toEqual(['never-a-family/unknown']);
});

it('a piece says its words from its own file, found by its family and its name', async () => {
  const leave = { name: 'leave', label: 'leave', slots: [] };
  const extra = await say('command', 'extra', { kind: 'extra', command: leave, words: 'now' }, viewer);
  const missing = await say('command', 'missing', { kind: 'missing', command: { ...leave, slots: [{ slot: 'text' }] }, slot: 'text' }, viewer);
  expect(extra.join('\n')).toContain('"now"');
  expect(missing.join('\n')).toContain('leave …');
  expect(missing.join('\n')).not.toContain('"now"');
});

it('a piece with no words cannot be said: the call fails and names the piece', async () => {
  await expect(say('command', 'never-said', {}, viewer)).rejects.toThrow('command/never-said');
});

it('a name that is not a plain word is never looked up, so no name reaches a file outside the registry', async () => {
  await expect(say('command', '../found', {}, viewer)).rejects.toThrow('not the name of a piece');
  await expect(say('../words/command', 'extra', {}, viewer)).rejects.toThrow('not the name of a piece');
  await expect(say('command', 'extra.ts', {}, viewer)).rejects.toThrow('not the name of a piece');
  expect(await wordless('command', ['../command/extra'])).toEqual(['command/../command/extra']);
});
