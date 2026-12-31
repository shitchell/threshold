import { travelerOf } from '../../shared/ids';
import { heldIn, insideOf, inventoryOf, WORLD, type Instance } from '../items';
import type { Room } from '../rooms';
import type { Row } from './table';

/** A thing as a rule reads it. */
export interface Thing {
  readonly id: string;
  readonly kind: string;
  readonly name: string;
  readonly opponent: Thing;
  readonly [metric: string]: unknown;
}

/** What an action carries: the ids of who it is about and of what was picked, a word, a number. */
export interface About {
  who?: string | undefined;
  target?: string | undefined;
  choice?: string | undefined;
  amount?: number | undefined;
  /** The id of the item that is used, where the action is a use. */
  item?: string | undefined;
}

/**
 * A value and all it holds by a key, frozen. Bytes are passed over, for bytes that hold anything cannot be frozen:
 * what a rule reads is a copy made for it, so what it writes into them changes nothing of the Room.
 */
function frozen<Value>(value: Value): Value {
  if (typeof value === 'object' && value !== null && !ArrayBuffer.isView(value) && !Object.isFrozen(value)) {
    Object.freeze(value);
    Object.values(value).forEach(frozen);
  }
  return value;
}

/** What rules read of a Room: its state, and its things in seat order — as they are now, or as they were when a tick began. */
export interface Seen {
  readonly state: unknown;
  readonly rows: readonly Row[];
}

/**
 * Everything a rule may read, frozen: the state it sees as a copy, the things it sees in seat order and then the items that lie in the world, what each traveler carries as their `contents`, and whom the
 * action is about. A thing's `opponent` is a seat and never another kind of thing: of a traveler the next traveler in
 * seat order, and after the last the first. What the action does not carry reads as the thing `nothing`, as 0 or as ''. The id of `nothing` is the empty
 * text, the one id no thing of a Room has, so that an effect on it finds nobody.
 */
export function context(room: Room, { state, rows }: Seen, about: About) {
  const lacking = Object.fromEntries([...room.sheet.entries.values()].map(({ name, kind, at }) => [name, kind.read(kind.start, at)]));
  const basics = { ...lacking, health: 0, height: 0, score: 0, contents: frozen([]), is: () => false };

  const nothing: Thing = Object.freeze({ ...basics, id: '', kind: 'nothing', name: 'nothing', get opponent() { return nothing; } });
  /** An item as a rule reads it, and nothing more of it: its instance as `id`, its definition as `kind`, its name, its tags, and what it holds. */
  const item = (instance: Instance): Thing => {
    const definition = room.library.get(instance.type);
    const tags = definition?.tags ?? [];
    const contents = Object.freeze(heldIn(room.items, insideOf(instance.id)).map(item));
    return Object.freeze({ ...basics, id: instance.id, kind: instance.type, name: definition?.name ?? instance.type, contents, is: (tag: string) => tags.includes(tag), get opponent() { return nothing; } });
  };
  const carried = new Map(rows.filter((row) => row.kind === 'traveler').map((row) => [row.id, Object.freeze(heldIn(room.items, inventoryOf(row.name)).map(item))] as const));
  const lying = heldIn(room.items, WORLD).map(item);
  const things: Thing[] = rows.map((row, at) => Object.freeze({ ...basics, ...row.values, id: row.id, kind: row.kind, name: row.name, contents: carried.get(row.id) ?? basics.contents, get opponent() { return other(at); } }));
  const seats = things.filter((each) => each.kind === 'traveler');
  /** The seat after the seat of the thing at this place: nothing, where it has no seat or its seat is the only one. */
  const other = (at: number): Thing => {
    const seat = seats.indexOf(things[at] as Thing);
    return seat < 0 || seats.length < 2 ? nothing : (seats[(seat + 1) % seats.length] as Thing);
  };
  const thing = (id: string | undefined) => [...things, ...lying, ...[...carried.values()].flat()].find((each) => each.id === id) ?? nothing;
  const flow = room.spines.now(room, travelerOf(about.who));

  return Object.freeze({
    who: thing(about.who),
    target: thing(about.target),
    item: thing(about.item),
    amount: about.amount ?? 0,
    choice: about.choice ?? '',
    state: frozen(structuredClone(state)),
    round: flow.round,
    step: flow.step,
    entry: frozen(structuredClone(flow.entry)),
    left: flow.left,
    world: Object.freeze({
      travelers: Object.freeze(things.filter((each) => each.kind === 'traveler')),
      things: (kind?: string) => (kind === undefined ? [...things, ...lying] : [...things, ...lying].filter((each) => each.id === kind || each.kind === kind)),
    }),
  });
}

export type Context = ReturnType<typeof context>;

/** The legal targets of an action or of a meaning, as the Game declares them: the things of that id or kind, or the list its function gives. A function that throws gives none. */
export function targets(declared: unknown, c: Context): { id: string; name: string }[] {
  try {
    const listed: unknown = typeof declared === 'function' ? (declared as (c: Context) => unknown)(c) : c.world.things(String(declared));
    if (!Array.isArray(listed)) return [];
    return listed.flatMap((each: unknown) => {
      const { id, name } = (each ?? {}) as { id?: unknown; name?: unknown };
      return typeof id === 'string' && id !== '' && typeof name === 'string' ? [{ id, name }] : [];
    });
  } catch {
    return [];
  }
}
