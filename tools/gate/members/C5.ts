import type { Result } from '../checks';
import { listed } from '../tree';

/** C5 proof: every Check line of the chunk's list has a test that ran and passed. */
export default function chunkProof(ask: { id: string }): Result {
  return listed(`${ask.id}.list`);
}
