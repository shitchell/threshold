import type { Question } from '..';
import { LAST } from './log';

/**
 * `diagnostics`: the notices the server holds, the latest last — what the loader wrote as each Game loaded, and what a
 * unit has since shown to be a bug of its Game. `count` is all of them; those answered are the last of them, as many
 * as `last` says. Where it does not say, the last ten, and `before` counts those left out.
 */
const diagnostics: Question = ({ last }, { diagnostics: list }) => {
  const held = list.entries();
  const notices = held.slice(Math.max(0, held.length - (last ?? LAST)));
  return { data: { count: held.length, before: last === undefined ? held.length - notices.length : 0, notices } };
};

export default diagnostics;
