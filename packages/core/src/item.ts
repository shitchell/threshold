import type { InstanceId } from './ids';

// --- Items: the cross-Place, open / tolerant-reader model (design §9a). ---
// Included as the durable skeleton; not yet wired into the POC trivia Game.

export interface Affordance {
  verb: string; // e.g. 'consume', 'equip', 'fire'
  confers?: Record<string, number>; // abstract stat vocabulary, e.g. { vitality: 20 } — NOT 'health'
  params?: Record<string, unknown>;
}

export interface Representations {
  mesh3d?: string;
  sprite2d?: string;
  glyph?: string;
  emoji?: string;
}

// Canonical archetype — one source of truth, extended only additively + namespaced,
// never per-Place value-patched. `props` is an open bag (unknown keys preserved).
export interface ItemType {
  id: string;
  tags: string[];
  affordances: Affordance[];
  representations: Representations;
  props?: Record<string, unknown>;
}

// A concrete item with a unique id + mutable per-instance state (ammo, quantity, dye…).
export interface ItemInstance {
  instanceId: InstanceId;
  typeId: string;
  state: Record<string, unknown>;
}

// The opaque accessor is the ONLY surface game code should touch: pull-based, so a Game
// can never see a field it didn't query (tolerant reader by construction).
export interface ItemHandle {
  hasTag(tag: string): boolean;
  getAffordance(verb: string): Affordance | undefined;
  getProp<T>(key: string): T | undefined;
}

// --- Effects-as-data (design §10): interpreters return these; systems apply them. ---
export interface Effect {
  kind: string; // 'heal' | 'damage' | namespaced game-specific e.g. 'trivia:grantGuess'
  target?: string; // subject/target ref
  [k: string]: unknown;
}

// A player's backpack (design §9: Inventory is Realm-scoped and travels between Games).
export type Backpack = ItemInstance[];

// The interpreter context (design §10; DECISIONS D18). PURE: `ctx => Effect[]`, no mutation.
// The item is read only through the opaque ItemHandle; `matchState` is the Game's own typed
// RoomState (opaque here — each Game narrows it). Effects name their target (widened-ctx, D18).
export interface InterpretCtx {
  item: ItemHandle;
  actor: string; // SessionId of the acting player
  participants: string[];
  matchState: unknown;
}

export type InterpretFn = (ctx: InterpretCtx) => Effect[];

// Build the opaque ItemHandle over a definition + instance. Game code only ever gets this — never
// the raw records — so it can't choke on unexpected fields (tolerant reader by construction).
// `getProp` reads per-instance state first, then the ItemType's open `props` bag; missing → undefined.
export function makeItemHandle(type: ItemType, instance: ItemInstance): ItemHandle {
  return {
    hasTag: (tag) => type.tags.includes(tag),
    getAffordance: (verb) => type.affordances.find((a) => a.verb === verb),
    getProp: <T>(key: string): T | undefined => {
      const fromInstance = instance.state[key];
      if (fromInstance !== undefined) return fromInstance as T;
      return type.props?.[key] as T | undefined;
    },
  };
}
