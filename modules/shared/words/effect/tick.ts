import type { Words } from '..';

/** A tick of a condition's clock says nothing itself — what it conferred does; its last one says that the condition is over. */
const tick: Words<{ outcome: string; reason: string; who: string; condition: string }> = ({ outcome, reason, who, condition }, viewer) =>
  outcome === 'applied' && reason === 'ended' ? [who === viewer.name ? `You are no longer ${condition}.` : `${who} is no longer ${condition}.`] : [];

export default tick;
