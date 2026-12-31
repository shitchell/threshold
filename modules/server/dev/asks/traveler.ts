import { travelerId } from '../../../shared/ids';
import type { Question } from '..';
import { read } from '../../metrics';
import { standing } from '../../rooms';

/** `traveler`: one traveler by name — the Room they are in and how, and the values each live Room keeps for them; where they are, also what they carry, as that Room's Game reads it. */
const traveler: Question = ({ name = '' }, { rooms }) => {
  const live = rooms.all();
  const here = live.flatMap((room) => [...room.present.keys()].flatMap((each) => (each.name === name ? [{ room, presence: standing(room, each) }] : [])))[0];
  if (here === undefined) {
    return { refusal: { kind: 'no-such-traveler', word: name, known: live.flatMap((room) => [...room.present.keys()].map((each) => each.name)) } };
  }
  const scopes = live.flatMap((room) => {
    const row = room.things.get(travelerId(name));
    const values = row === undefined || !room.carried.has(name) ? row?.values : read(room.sheet, room.carried, row, true).values;
    return values === undefined ? [] : [{ code: room.code, game: room.game.id, values }];
  });
  return { data: { name, room: { code: here.room.code, game: here.room.game.id }, presence: here.presence, scopes } };
};

export default traveler;
