import type { Question } from '..';
import { roomTruth } from './room';

/** `rooms`: every live Room, the hub first. */
const rooms: Question = (_asked, held) => ({ data: { rooms: held.rooms.all().map((room) => roomTruth(room, held.seed)) } });

export default rooms;
