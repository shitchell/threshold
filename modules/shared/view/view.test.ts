import { expect, it } from 'vitest';
import { schema } from './index';

it('a block kind with no file has no schema: the call fails and names the kind', async () => {
  await expect(schema('never-a-block')).rejects.toThrow('block never-a-block');
});

it('a kind that is not a plain word is never looked up, so no kind off the wire reaches a file outside the registry', async () => {
  await expect(schema('../index')).rejects.toThrow('not the name of a piece');
  await expect(schema('header/../header')).rejects.toThrow('not the name of a piece');
});
