import type { Words } from '..';
import { summary, type RoomTruth } from './room';

/** Every live Room, a line each. */
const rooms: Words<{ rooms: RoomTruth[] }> = (told) => told.rooms.map(summary);

export default rooms;
