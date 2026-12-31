import type { Words } from '..';

/** Someone is out: told to them as what becomes of them, and to anybody else by their name. A thing that is put out is gone. */
const eliminate: Words<{ outcome: string; reason: string; who: string }> = ({ outcome, reason, who }, viewer) => {
  if (outcome !== 'applied') return [];
  if (reason === 'gone') return [`${who} is gone.`];
  if (who !== viewer.name) return [`${who} is out.`];
  return [reason === 'leaves' ? 'You are out, and go back to the hub.' : 'You are out, and watch from here.'];
};

export default eliminate;
