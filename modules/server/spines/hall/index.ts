import { setting } from '../../config';
import type { Presence, Room } from '../../rooms';
import answers from '../answers/hall';
import type { Spine } from '../index';

const named = (room: Room, presence: Presence) => [...room.present].filter(([, each]) => each === presence).map(([{ name }]) => ({ name }));

/** The `hall` kind with no space: everybody in the Room is in reach, and the only thing to do of its own is to look. */
const hall: Spine = {
  answers,
  validate: () => [],
  start: () => {},
  inputs: () => ['look'],
  handle: () => [],
  own: () => [],
  after: () => [],
  view: (room) => [
    { kind: 'hall', realm: setting(room.node, 'realmName'), game: room.game.id, code: room.code, here: named(room, 'playing'), watching: named(room, 'watching') },
  ],
  commands: () => [{ name: 'look', label: 'look', slots: [] }],
};

export default hall;
