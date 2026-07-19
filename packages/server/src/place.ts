import type { PlaceManifest, SessionId, InterpretCtx, Effect } from '@threshold/core';

export interface ReduceCtx {
  actor: SessionId;
  participants: SessionId[];
}

// Context handed to the real-time tick (design §13 tier 2). Same shape a reducer sees,
// minus a single `actor` (a tick has no originating input source).
export interface TickCtx {
  participants: SessionId[];
}

// A Place definition = its Manifest + an authoritative reducer (design §9c/§10).
// POC uses a direct reducer; the effects-as-data interpreter pipeline is the next increment.
export interface PlaceDef<S = unknown> {
  manifest: PlaceManifest;
  createInitialState(): S;
  /** Pure: returns the next authoritative state. Only the server ever calls this. */
  reduce(state: S, action: { verb: string; payload?: unknown }, ctx: ReduceCtx): S;
  /** What clients see (POC: a projection of the whole state). */
  view(state: S): unknown;

  // --- Crossover (design §10/§11; DECISIONS D7). ---
  // Interpret a backpack item's affordance INTO this Game's effects. PURE `ctx => Effect[]`; the
  // item is read only via the opaque ItemHandle. Return [] to decline (tolerant-reader degradation:
  // the item stays inert + unconsumed here). The returned effects are applied by re-entering
  // `reduce` with `{ verb: 'applyEffect', payload: effect }`.
  interpretItem?(ctx: InterpretCtx): Effect[];

  // --- Optional real-time hook (netcode tier 2: authoritative-snapshot, design §13). ---
  // A Place that declares a `tickRateHz` gets stepped `tickRateHz` times/second by the server's
  // per-Room tick loop; each step broadcasts the resulting snapshot. Turn-based Places (e.g.
  // trivia) declare neither and are untouched by the loop — they still broadcast on change.
  /** Ticks per second. Omit for a purely turn-based Place. */
  tickRateHz?: number;
  /** Pure: advance the world by `dtSeconds`. Only the server ever calls this. */
  tick?(state: S, dtSeconds: number, ctx: TickCtx): S;
}

// Registries are heterogeneous over state type; `any` is intentional at the boundary.
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export type AnyPlaceDef = PlaceDef<any>;
