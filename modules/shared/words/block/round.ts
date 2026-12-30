import type { Words } from '..';

type Round = { round: number; of: number; step?: string; lasts?: number; late?: number; left?: number };

/** The round's header in one line: the round, the step, and its clock with what is left of it for the viewer. */
const round: Words<Round> = ({ round: nth, of, step, lasts, late, left }) => {
  const clock = lasts === undefined ? '' : ` · ${lasts}s${late === undefined ? '' : ` (+${late}s for you)`}${left === undefined ? '' : ` · ${left}s left`}`;
  return [`ROUND ${nth} of ${of}${step === undefined ? '' : ` · ${step}`}${clock}`];
};

export default round;
