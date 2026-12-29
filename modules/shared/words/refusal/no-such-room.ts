import type { Words } from '..';

/** No live Room has the join code that was asked about. */
const noSuchRoom: Words<{ word: string; known: string[] }> = ({ word, known }) => [`No live Room "${word}" on this server · live Rooms: ${known.join(' · ')}`];

export default noSuchRoom;
