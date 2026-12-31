import { called, instanceId } from '../../shared/ids';
import type { Definition } from './definition';

export { readItems, type Affordance, type Definition } from './definition';

/** One real thing: the definition it is one of, its own state, and the one container it is in. Moving it changes that container, and nothing ever copies it. */
export interface Instance {
  readonly id: string;
  /** The id of its definition. */
  readonly type: string;
  state: Record<string, unknown>;
  /** The one container it is in: a Room's world, a traveler's inventory or mailbox, or another instance. */
  in: string;
  /** Of one that lies in a world: where — the id of a place, a zone, a cell or a thing. */
  at?: string;
  /** It lies where the Room's declared data made it: taking it counts against the taker's cap. */
  stock?: true;
}

/** How many a traveler took out of one Game's stock on one day. */
export interface Taken {
  day: number;
  count: number;
}

/** The items a Room holds: every instance that is in it — what lies in its world, and what each traveler who is here holds — and what each of them has taken out of a Game's stock, by their name and then the Game's id. */
export interface Items {
  instances: Map<string, Instance>;
  taken: Map<string, Record<string, Taken>>;
}

/** A Room's world container: what lies in its world. */
export const WORLD = 'world';
/** A traveler's inventory: Realm-scoped, with the capacity `inventoryCapacity`. */
export const inventoryOf = (name: string): string => `inventory/${name}`;
/** A traveler's mailbox: Realm-scoped, with no capacity. */
export const mailboxOf = (name: string): string => `mailbox/${name}`;
/** An instance as a container, where its definition makes it one. */
export const insideOf = (id: string): string => `item/${id}`;

const holderOf = (items: Items, container: string): Instance | undefined => (container.startsWith('item/') ? items.instances.get(container.slice('item/'.length)) : undefined);

export const noItems = (): Items => ({ instances: new Map(), taken: new Map() });

/** The instances a container holds itself, in the order they came to the Room. */
export const heldIn = (items: Items, container: string): Instance[] => [...items.instances.values()].filter((each) => each.in === container);

/** The root an instance is in at last — a world, an inventory or a mailbox — through every instance that holds it. */
export function rootOf(items: Items, instance: Instance): string {
  let at = instance;
  for (let depth = 0; depth < items.instances.size; depth += 1) {
    const holder = holderOf(items, at.in);
    if (holder === undefined) break;
    at = holder;
  }
  return at.in;
}

/** An instance as a list names it: its id, the id of its definition, and its name. */
export const shown = (definitions: ReadonlyMap<string, Definition>, { id, type }: Instance) => ({ id, type, name: definitions.get(type)?.name ?? type });

/**
 * Minting: one new instance for each thing a Game placed as an `item`, into the world container of the Room that is
 * opening — once a Room, and nowhere else. Its id is counted by type across the Realm. A placed id the library does not
 * define makes nothing.
 */
export function mint(items: Items, minted: Map<string, number>, definitions: ReadonlyMap<string, Definition>, placed: Readonly<Record<string, { item?: string | undefined; at?: unknown }>>): void {
  for (const thing of Object.values(placed)) {
    const definition = thing.item === undefined ? undefined : definitions.get(thing.item);
    if (definition === undefined) continue;
    const id = instanceId(minted, definition.id);
    items.instances.set(id, { id, type: definition.id, state: structuredClone(definition.state) as Record<string, unknown>, in: WORLD, stock: true, ...(typeof thing.at === 'string' ? { at: thing.at } : {}) });
  }
}

/** A traveler goes from one Room to another: every instance their inventory and their mailbox hold goes with them, and so does the count of what they took. Nothing else moves. */
export function carry(from: Items, to: Items, name: string): void {
  const theirs = [inventoryOf(name), mailboxOf(name)];
  for (const instance of [...from.instances.values()].filter((each) => theirs.includes(rootOf(from, each)))) {
    from.instances.delete(instance.id);
    to.instances.set(instance.id, instance);
  }
  const taken = from.taken.get(name);
  if (taken === undefined) return;
  from.taken.delete(name);
  to.taken.set(name, taken);
}

/** How a move of an item ended, as an effect records it. */
export interface Moved {
  outcome: 'applied' | 'not-applicable' | 'failed';
  reason: string;
  data: Record<string, unknown>;
}

/** What moving an item goes by in one Room, now. */
export interface Rules {
  definitions: ReadonlyMap<string, Definition>;
  /** The capacity of an inventory, in litres. */
  capacity: number;
  /** How many one traveler may take out of this Game's stock in a day; 0 is no cap. */
  cap: number;
  /** Whether an item of the stock that the Room gives counts against the cap of whoever it is given to, as one they take does. */
  givesCount: boolean;
  /** The id of the Room's Game: whose stock a take counts against. */
  game: string;
  /** The day it is, counted on the server's clock. */
  day: number;
  /** Whether what is picked up here goes into the traveler's real inventory: the Game's answer to `acquire`. */
  acquires: boolean;
}

const ended = (outcome: Moved['outcome']) => (reason: string, data: Record<string, unknown>): Moved => ({ outcome, reason, data });
const applied = ended('applied');
const passed = ended('not-applicable');
const failed = ended('failed');

/**
 * The one place an item changes hands. Each move puts one instance into one other container, on the copy of the
 * Room's items that it is given; where it cannot, nothing has changed.
 */
export function mover({ definitions, capacity, cap, givesCount, game, day, acquires }: Rules) {
  const definition = (instance: Instance) => definitions.get(instance.type);
  const volume = (instance: Instance) => definition(instance)?.volume ?? 0;
  const named = (instance: Instance) => ({ item: instance.id, name: definition(instance)?.name ?? instance.type });

  /** What a container takes: of a world and of a mailbox, anything; of an inventory, what fits its capacity; of an instance, what its definition says. Nothing where it is no container. */
  const limits = (items: Items, container: string): { accepts?: readonly string[]; capacity?: number } | undefined => {
    if (container === WORLD || container.startsWith('mailbox/')) return {};
    if (container.startsWith('inventory/')) return { capacity };
    const holder = holderOf(items, container);
    return holder === undefined ? undefined : definition(holder)?.container;
  };

  /** Why a container does not take an instance; nothing where it does. Capacity is by volume, of what the container holds itself. */
  const refusal = (items: Items, container: string, instance: Instance): string | undefined => {
    const takes = limits(items, container);
    if (takes === undefined) return 'not-a-container';
    if (takes.accepts !== undefined && !takes.accepts.some((tag) => definition(instance)?.tags.includes(tag))) return 'not-accepted';
    const used = heldIn(items, container).reduce((sum, each) => sum + (each === instance ? 0 : volume(each)), 0);
    return takes.capacity !== undefined && used + volume(instance) > takes.capacity + 1e-9 ? 'does-not-fit' : undefined;
  };

  /** How many a traveler has had out of this Game's stock today. */
  const had = (items: Items, who: string): number => {
    const before = items.taken.get(who)?.[game];
    return before?.day === day ? before.count : 0;
  };
  const atCap = (items: Items, who: string): boolean => cap > 0 && had(items, who) >= cap;
  const count = (items: Items, who: string): void => {
    items.taken.set(who, { ...items.taken.get(who), [game]: { day, count: had(items, who) + 1 } });
  };

  const put = (instance: Instance, container: string, at?: string): void => {
    instance.in = container;
    delete instance.stock;
    if (at === undefined) delete instance.at;
    else instance.at = at;
  };

  return {
    /** What a container holds itself, as a list names each. */
    listed: (items: Items, container: string) => heldIn(items, container).map((each) => shown(definitions, each)),

    /** A traveler picks up what lies in the world, or in a container that lies there. At the cap the item stays; with no room it stays. */
    take(items: Items, who: string, id: string): Moved {
      const instance = items.instances.get(id);
      if (instance === undefined || rootOf(items, instance) !== WORLD) return passed('not-lying-here', { who, item: called(id) });
      if (!acquires) return passed('acquire-na', { who, ...named(instance) });
      if (instance.stock === true && atCap(items, who)) return failed('mint-cap', { who, ...named(instance), cap });
      const why = refusal(items, inventoryOf(who), instance);
      if (why !== undefined) return failed(why, { who, ...named(instance) });
      if (instance.stock === true) count(items, who);
      put(instance, inventoryOf(who));
      return applied('taken', { who, ...named(instance) });
    },

    /** The one real item goes to a traveler: into their inventory, or where it does not fit into their mailbox, where it waits. One that another traveler holds is not the Room's to give; and where a give counts, one of the stock stays when they are at the cap. */
    give(items: Items, to: string, id: string): Moved {
      const instance = items.instances.get(id);
      if (instance === undefined) return passed('no-such-item', { to, item: called(id) });
      const root = rootOf(items, instance);
      if (root === inventoryOf(to) || root === mailboxOf(to)) return passed('already-theirs', { to, ...named(instance) });
      if (root !== WORLD) return failed('held-by-another', { to, ...named(instance) });
      const counted = givesCount && instance.stock === true;
      if (counted && atCap(items, to)) return failed('mint-cap', { to, ...named(instance), cap });
      const fits = refusal(items, inventoryOf(to), instance) === undefined;
      if (counted) count(items, to);
      put(instance, fits ? inventoryOf(to) : mailboxOf(to));
      return applied(fits ? 'given' : 'mailed', { to, ...named(instance) });
    },

    /** An item goes from the container that holds it into another that has room for it. */
    move(items: Items, id: string, from: string | undefined, to: string | undefined): Moved {
      const instance = items.instances.get(id);
      if (instance === undefined) return passed('no-such-item', { item: called(id) });
      if (from === undefined || instance.in !== from) return failed('not-held', named(instance));
      for (let through = to; through !== undefined; through = holderOf(items, through)?.in) {
        if (through === insideOf(id)) return failed('into-itself', named(instance));
      }
      const why = to === undefined ? 'not-a-container' : refusal(items, to, instance);
      if (to === undefined || why !== undefined) return failed(why ?? 'not-a-container', named(instance));
      put(instance, to);
      return applied('moved', named(instance));
    },

    /** A traveler leaves in the world what they carry: one item, or with none named all of it, where they stand. */
    drop(items: Items, who: string, id: string | undefined, at: string | undefined): Moved {
      const carried = heldIn(items, inventoryOf(who));
      const dropped = id === undefined ? carried : carried.filter((each) => each.id === id);
      if (dropped.length === 0) return id === undefined ? passed('nothing-carried', { who }) : passed('not-carried', { who, item: called(id) });
      for (const each of dropped) put(each, WORLD, at);
      return applied('dropped', { who, items: dropped.map((each) => shown(definitions, each)) });
    },

    /** A traveler takes out of their mailbox what waits there, once their inventory has room for it. */
    claim(items: Items, who: string, id: string): Moved {
      const instance = items.instances.get(id);
      if (instance === undefined || instance.in !== mailboxOf(who)) return failed('not-in-mailbox', { who, item: called(id) });
      const why = refusal(items, inventoryOf(who), instance);
      if (why !== undefined) return failed(why, { who, ...named(instance) });
      put(instance, inventoryOf(who));
      return applied('claimed', { who, ...named(instance) });
    },
  };
}

export type Mover = ReturnType<typeof mover>;
