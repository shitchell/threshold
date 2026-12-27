import type { Question } from '..';

/** `traveler`: one traveler by name — the Room they are in and how, and the values each live Room keeps for them. */
const traveler: Question = ({ name = '' }, { rooms }) => {
  const live = rooms.all();
  const here = live.flatMap((room) => [...room.present].flatMap(([each, presence]) => (each.name === name ? [{ room, presence }] : [])))[0];
  if (here === undefined) {
    return { refusal: { kind: 'no-such-traveler', word: name, known: live.flatMap((room) => [...room.present.keys()].map((each) => each.name)) } };
  }
  const scopes = live.flatMap((room) => {
    const values = room.things.get(name)?.values;
    return values === undefined ? [] : [{ code: room.code, game: room.game.id, values }];
  });
  return { data: { name, room: { code: here.room.code, game: here.room.game.id }, presence: here.presence, scopes } };
};

export default traveler;
