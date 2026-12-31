import { travelerId } from '../../../shared/ids';
import { heldIn, shown, WORLD } from '../../items';
import { read } from '../../metrics';
import { standing, status, type Room } from '../../rooms';
import type { Question } from '..';

/**
 * A Room as it is held: its code and Game, its count of committed units, how it stands and, once it has resolved, its
 * outcome; and each traveler in it with what the Room keeps for them — their values, where they are, their marks — and
 * the values they carry that its Game uses, as the Game reads them; the items that lie in its world; and what a blow broke of it, as long as that is known. Of a Room that has ended: everyone who had a seat in it.
 */
export function roomTruth(room: Room, seed: number, ended = false) {
  const kept = (id: string) => {
    const row = room.things.get(id);
    const values = row === undefined ? {} : read(room.sheet, room.carried, row, true).values;
    return { values, ...(row?.at === undefined ? {} : { at: row.at }), ...(row?.marks === undefined ? {} : { marks: row.marks.map(({ visual }) => visual) }) };
  };
  const here = [...room.present.keys()].map((traveler) => ({ name: traveler.name, presence: standing(room, traveler) as string, ...kept(travelerId(traveler.name)) }));
  const gone = [...room.things.values()].filter((row) => row.kind === 'traveler').map((row) => ({ name: row.name, presence: 'gone', ...kept(row.id) }));
  return {
    code: room.code,
    game: room.game.id,
    rev: room.rev,
    status: status(room),
    seed,
    travelers: ended ? gone : here,
    world: heldIn(room.items, WORLD).map((each) => shown(room.library, each)),
    broken: [...room.broken.values()].map(({ id, name }) => ({ id, name })),
    ...(room.outcome === undefined ? {} : { outcome: room.outcome }),
    ...(ended ? { ended: true } : {}),
  };
}

/** `room`: one Room, by its join code: the live one — with every item instance of the Realm and the one container each is in — or else the latest that ended with that code. */
const room: Question = ({ code = '' }, { rooms, seed, gone }) => {
  const live = rooms.byCode(code);
  if (live !== undefined) {
    const realmItems = rooms.all().flatMap((each) => [...each.items.instances.values()].map((instance) => ({ ...shown(each.library, instance), in: instance.in, room: each.code })));
    return { data: { ...roomTruth(live, seed), realmItems } };
  }
  const ended = [...gone].reverse().find((each) => each.code === code.toUpperCase());
  if (ended !== undefined) return { data: roomTruth(ended, seed, true) };
  return { refusal: { kind: 'no-such-room', word: code, known: rooms.all().map((each) => `${each.code} ${each.game.id}`) } };
};

export default room;
