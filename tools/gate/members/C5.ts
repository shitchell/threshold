import type { Result } from '../checks';
import { listed } from '../tree';

/** C5 reads the report of C2's run. */
export const after = ['C2'];

/** C5 proof: every Check line of the chunk's list has a test that ran and passed. Asked for alone, it makes the run that it reads. */
export default function chunkProof(ask: { id: string; alone?: true }): Promise<Result> {
  return listed([`${ask.id}.list`], ask.alone);
}
