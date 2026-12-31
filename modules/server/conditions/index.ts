import { travelerId, travelerOf } from '../../shared/ids';
import { ofIds, type Action } from '../dispatch/action';
import type { Recorded } from '../dispatch/records';
import { players } from '../dispatch/table';
import { conferring, inUnits } from '../items/use';
import type { Room } from '../rooms';
import { carriedOf } from './carried';
import { acts, type Options } from './policy';

export { carriedOf, keyOf } from './carried';
export { acts, line, type Options } from './policy';

/**
 * One tick of a condition, as a raised action and a batch of its own (ARCHITECTURE.md 4.7), named after the condition
 * and about its holder: what the tick confers, each conferral by its meaning here as an item's is — the Game's own
 * `confers`, in its units, or else the definition's, translated — then the clock's own count, then what the Game's `on` adds.
 */
function tick(room: Room, name: string, id: string, options: Options, confers: Readonly<Record<string, number>>): Action {
  const who = travelerId(name);
  const base = ofIds(room, id, { who, target: who });
  const conferred = conferring(room, name, options.confers ?? inUnits(room, confers), (amount) => ({ who, target: who, amount }));
  return { ...base, answers: [...conferred, { label: `conditions.${id}`, effects: [{ effect: 'tick', who: name, condition: id }] }, ...base.answers] };
}

/** The end of a condition by the action its Game names: one action whose own effect ends it. */
function ending(room: Room, name: string, id: string): Action {
  return { ...ofIds(room, 'cure', { who: travelerId(name) }), answers: [{ label: `conditions.${id}.endsOn`, effects: [{ effect: 'cure', who: name, condition: id }] }] };
}

/**
 * What the conditions that act in a Room do about a batch that committed, for each traveler who plays there and
 * holds one. Where the batch ran the action its Game says ends it, about its holder, it ends. Otherwise its clock
 * runs at its pace here — the Game's, else the spine's: under `rounds` one tick as each round begins, and anywhere
 * else one tick for each act of its holder (`act`: the batch was a traveler's own act). The batch that afflicted it
 * is no tick of it. A condition that is dormant here does nothing, and nothing of it counts down.
 */
export function due(room: Room, cause: Action, done: readonly Recorded[], act: boolean): Action[] {
  const holder = travelerOf(cause.about.who);
  const fresh = new Set(done.flatMap(({ effect, data }) => (effect === 'afflict' ? [`${String(data.who)} ${String(data.id)}`] : [])));
  const began = cause.name === 'round' && cause.raised.who === undefined;
  const spine = room.game.spine?.split(' + ').includes('rounds') === true ? 'round' : 'action';
  const queued: Action[] = [];
  for (const row of players(room)) {
    if (row.out === true) continue;
    for (const { id } of carriedOf(room.carried.get(row.name))) {
      const options = acts(room.game, room.node, id);
      const definition = room.shared.conditions.get(id);
      if (options === undefined || definition === undefined) continue;
      const own = row.name === holder;
      if (own && options.endsOn === cause.name) queued.push(ending(room, row.name, id));
      else if (fresh.has(`${row.name} ${id}`)) continue;
      else if ((options.pace ?? spine) === 'round' ? began : act && own) queued.push(tick(room, row.name, id, options, definition.confers));
    }
  }
  return queued;
}
