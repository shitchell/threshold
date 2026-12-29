import type { Words } from '..';

/** No traveler has the name that was asked about. */
const noSuchTraveler: Words<{ word: string; known: string[] }> = ({ word, known }) => [`No traveler "${word}" on this server · travelers: ${known.join(' · ') || 'none yet'}`];

export default noSuchTraveler;
