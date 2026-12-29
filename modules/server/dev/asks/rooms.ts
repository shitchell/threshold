import type { Question } from '..';
import { roomTruth } from './room';

/** `rooms`: every live Room, the hub first, and then every Room that has ended. */
const rooms: Question = (_asked, held) => ({
  data: { rooms: [...held.rooms.all().map((room) => roomTruth(room, held.seed)), ...held.gone.map((room) => roomTruth(room, held.seed, true))] },
});

export default rooms;
