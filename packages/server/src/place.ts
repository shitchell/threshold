import type { PlaceManifest, SessionId } from '@threshold/core';

export interface ReduceCtx {
  actor: SessionId;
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
}

// Registries are heterogeneous over state type; `any` is intentional at the boundary.
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export type AnyPlaceDef = PlaceDef<any>;
