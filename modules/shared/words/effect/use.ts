import type { Words } from '..';
import alreadyUsed from '../refusal/already-used';
import cantUse from '../refusal/cant-use';
import notATarget from '../refusal/not-a-target';
import notHolding from '../refusal/not-holding';

const refused: Record<string, Words<never>> = { 'already-used': alreadyUsed, 'cant-use': cantUse, 'not-a-target': notATarget, 'not-holding': notHolding };

/** A use the Game had a traveler make: queued, it says nothing — the use speaks for itself. One that is refused says what the traveler's own use would have been told. */
const use: Words<{ outcome: string; reason: string }> = (told, viewer) => (told.outcome === 'failed' ? ((refused[told.reason] as Words<unknown> | undefined)?.(told, viewer) ?? ['That cannot be used here.']) : []);

export default use;
