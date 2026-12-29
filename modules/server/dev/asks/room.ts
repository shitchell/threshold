import type { Room } from '../../rooms';
import type { Question } from '..';

/** A Room as it is held: its code and Game, its count of committed units, how it stands, and each traveler in it with the values the Room keeps for them. */
export function roomTruth(room: Room, seed: number) {
  return {
    code: room.code,
    game: room.game.id,
    rev: room.rev,
    status: 'playing',
    seed,
    travelers: [...room.present].map(([traveler, presence]) => ({ name: traveler.name, presence, values: room.things.get(traveler.name)?.values ?? {} })),
  };
}

/** `room`: one live Room, by its join code. */
const room: Question = ({ code = '' }, { rooms, seed }) => {
  const found = rooms.byCode(code);
  if (found === undefined) return { refusal: { kind: 'no-such-room', word: code, known: rooms.all().map((each) => `${each.code} ${each.game.id}`) } };
  return { data: roomTruth(found, seed) };
};

export default room;
