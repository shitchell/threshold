import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { once } from './boot';
import { ConfigError } from './config';

const root = fileURLToPath(new URL('../..', import.meta.url));
const hub = join(root, 'games/hub');
const trivia = join(root, 'games/trivia');

describe('the folders a start names', () => {
  it('holds each once, however often it is named, in the order each was first named', () => {
    expect(once([hub, trivia, hub, trivia, trivia])).toEqual([hub, trivia]);
  });

  it('refuses two folders of one name, saying where both are: a server has one Game of each id', () => {
    const start = () => once([hub, trivia, join(root, 'tests/fixtures/games/trivia')]);
    expect(start).toThrow(ConfigError);
    expect(start).toThrow(/games\/trivia.* tests\/fixtures\/games\/trivia/);
  });
});
