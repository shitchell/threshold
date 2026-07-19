import { asPlaceId } from '@threshold/core';
import type { SessionId } from '@threshold/core';
import type { PlaceDef } from '../place';

// A tiny real-time 2D sidescroller — the second, deliberately-dissimilar POC slice: per-player-view
// + real-time (netcode tier 2, authoritative-snapshot, design §13) versus trivia's shared-screen
// turn-based. The server is the single authority: browsers send held input and render snapshots.

// --- World constants (server-space units; the client maps these onto an ortho Three camera). ---
export const GROUND_Y = 0; // floor plane; players cannot fall below this.
export const GRAVITY = 60; // downward accel (units/s²).
export const MOVE_SPEED = 8; // horizontal speed while a direction is held (units/s).
export const JUMP_VELOCITY = 20; // upward launch velocity applied on a grounded jump (units/s).
export const WORLD_MIN_X = -12; // horizontal bounds (players clamp inside).
export const WORLD_MAX_X = 12;
export const PLAYER_HALF = 0.5; // half-extent of a player's AABB (a 1×1 box).
export const COIN_HALF = 0.5; // half-extent of the coin's AABB.
export const SPAWN_X = 0; // where a joining player materializes.
export const BOOST_SPEED = 6; // extra horizontal units/s per `fortune` while a coin boost is active.
export const BOOST_TICKS = 90; // boost duration in ticks (~3s at 30 Hz).

// Held-input state, one per player. Discrete edges (a jump press) are derived from held `jump`
// transitioning false→true, so a client only ever sends its current button state.
export interface Held {
  left: boolean;
  right: boolean;
  jump: boolean;
}

const NO_INPUT: Held = { left: false, right: false, jump: false };

export interface PlayerBody {
  x: number;
  y: number;
  vx: number;
  vy: number;
  onGround: boolean;
  /** The button state as of the last `input` action; read (not mutated) by `tick`. */
  held: Held;
  /** True while `jump` is held, to require a release before another jump (no auto-bounce). */
  jumpLatched: boolean;
  /** Minimal inventory seam: coins this player has collected this Room. */
  coins: number;
  /** Crossover: extra horizontal speed while active (set by using a coin), ticking down. */
  boost?: number;
  boostTicks?: number;
}

export interface Coin {
  x: number;
  y: number;
  taken: boolean;
}

// RoomState — Game-private, strongly typed, server-authoritative (design §9c).
export interface SidescrollerState {
  players: Record<string, PlayerBody>;
  coin: Coin;
}

function spawnBody(): PlayerBody {
  return {
    x: SPAWN_X,
    y: GROUND_Y,
    vx: 0,
    vy: 0,
    onGround: true,
    held: { ...NO_INPUT },
    jumpLatched: false,
    coins: 0,
    boost: 0,
    boostTicks: 0,
  };
}

const clamp = (v: number, lo: number, hi: number): number => (v < lo ? lo : v > hi ? hi : v);

// AABB overlap between a player (centered at px,py) and the coin (centered at cx,cy).
function overlapsCoin(px: number, py: number, coin: Coin): boolean {
  return (
    Math.abs(px - coin.x) <= PLAYER_HALF + COIN_HALF &&
    Math.abs(py - coin.y) <= PLAYER_HALF + COIN_HALF
  );
}

// Advance a single body by dt. PURE: returns a fresh body; never mutates its input. `coinRef` is
// the shared coin — pickup is signalled back via the returned `pickedCoin` so the caller can flip
// the single coin atomically (a lone coin can only be taken once, by whoever reaches it first).
function stepBody(
  b: PlayerBody,
  dt: number,
  coin: Coin,
): { body: PlayerBody; pickedCoin: boolean } {
  // Coin boost ticks down; while active it adds to horizontal speed (crossover effect).
  const boostTicks = Math.max(0, (b.boostTicks ?? 0) - 1);
  const boost = boostTicks > 0 ? (b.boost ?? 0) : 0;

  // Horizontal velocity comes straight from held input (no momentum — keep it simple).
  const dir = (b.held.right ? 1 : 0) - (b.held.left ? 1 : 0);
  let vx = dir * (MOVE_SPEED + boost);
  let vy = b.vy - GRAVITY * dt;

  // Jump only fires on a fresh press (held & not already latched) AND only when grounded — the
  // load-bearing rule: a mid-air jump does nothing.
  let jumpLatched = b.held.jump;
  if (b.held.jump && !b.jumpLatched && b.onGround) {
    vy = JUMP_VELOCITY;
  }

  let x = clamp(b.x + vx * dt, WORLD_MIN_X, WORLD_MAX_X);
  let y = b.y + vy * dt;

  let onGround = false;
  if (y <= GROUND_Y) {
    y = GROUND_Y; // ground clamps the fall.
    vy = 0;
    onGround = true;
  }

  const pickedCoin = !coin.taken && overlapsCoin(x, y, coin);
  const coins = pickedCoin ? b.coins + 1 : b.coins;

  return {
    body: { x, y, vx, vy, onGround, held: b.held, jumpLatched, coins, boost, boostTicks },
    pickedCoin,
  };
}

// This Place is real-time, so `tick`/`tickRateHz` are always present — expose that to callers
// (tests, the tick loop) as a non-optional type without weakening the shared `PlaceDef` contract.
type RealtimePlaceDef<S> = PlaceDef<S> & Required<Pick<PlaceDef<S>, 'tick' | 'tickRateHz'>>;

export const sidescroller: RealtimePlaceDef<SidescrollerState> = {
  manifest: {
    id: asPlaceId('sidescroller'),
    type: 'game',
    name: 'Coin Dash',
    description: 'A tiny real-time platformer. Run, jump, grab the coin.',
    tags: ['platformer', 'real-time', 'per-player-view', 'action'],
    minPlayers: 1,
    maxPlayers: 4,
    // Core capabilities (design §11). `acquire` = coin pickup (the inventory seam). We opt out of
    // `eliminated` (no death) and `vitality` (no vitals in this slice); `resolve` fires when the
    // coin is taken. `enter`/`exit` are handled by the server's join/leave.
    capabilities: ['enter', 'exit', 'acquire', 'resolve', 'eliminated:no-op', 'vitality:no-op'],
  },

  // Real-time tier: 30 Hz authoritative snapshot loop (design §13 tier 2).
  tickRateHz: 30,

  createInitialState: () => ({
    players: {},
    // One collectible sitting on the ground to the right of spawn.
    coin: { x: 5, y: GROUND_Y, taken: false },
  }),

  reduce(state, action, ctx) {
    // Crossover: apply an effect emitted by an item interpreter (design §10).
    if (action.verb === 'applyEffect') {
      const eff = action.payload as { kind?: string; target?: string; amount?: number } | undefined;
      if (eff?.kind === 'sidescroller:boost' && eff.target) {
        const p = state.players[eff.target] ?? spawnBody();
        return {
          ...state,
          players: { ...state.players, [eff.target]: { ...p, boost: eff.amount ?? 0, boostTicks: BOOST_TICKS } },
        };
      }
      return state;
    }

    // The only input is the held-button state; `move`/`jump` collapse into one `input` verb.
    if (action.verb !== 'input') return state;
    const payload = action.payload as Partial<Held> | undefined;
    const prev = state.players[ctx.actor] ?? spawnBody();
    const held: Held = {
      left: payload?.left ?? false,
      right: payload?.right ?? false,
      jump: payload?.jump ?? false,
    };
    return {
      ...state,
      players: { ...state.players, [ctx.actor]: { ...prev, held } },
    };
  },

  // PURE physics step (design §13 fixed-tick). Ensures every current participant has a body, then
  // advances each and resolves the (single) coin pickup deterministically in participant order.
  tick(state, dtSeconds, ctx) {
    const players: Record<string, PlayerBody> = {};
    // Seat every participant so a just-joined player is simulated even before their first input.
    for (const sid of ctx.participants) {
      players[sid] = state.players[sid] ?? spawnBody();
    }
    // Carry any body whose participant list hasn't caught up yet (defensive; keeps state stable).
    for (const [sid, b] of Object.entries(state.players)) {
      if (!(sid in players)) players[sid] = b;
    }

    let coin = state.coin;
    for (const [sid, before] of Object.entries(players)) {
      const { body, pickedCoin } = stepBody(before, dtSeconds, coin);
      players[sid] = body;
      if (pickedCoin) coin = { ...coin, taken: true }; // atomic: first stepped taker wins.
    }

    return { players, coin };
  },

  // Crossover interpreter: the coin's abstract `fortune` becomes a Coin-Dash speed boost (design D7).
  interpretItem({ item, actor }) {
    const fortune = item.getAffordance('use')?.confers?.fortune ?? 0;
    if (fortune <= 0) return []; // decline → tolerant-reader degradation (item inert here)
    return [{ kind: 'sidescroller:boost', target: actor, amount: fortune * BOOST_SPEED }];
  },

  view: (state) => ({
    players: Object.fromEntries(
      Object.entries(state.players).map(([sid, b]) => [
        sid,
        { x: b.x, y: b.y, vx: b.vx, vy: b.vy, onGround: b.onGround, coins: b.coins, boostTicks: b.boostTicks ?? 0 },
      ]),
    ),
    coin: state.coin,
    world: { minX: WORLD_MIN_X, maxX: WORLD_MAX_X, groundY: GROUND_Y },
  }),
};

// Re-export the plain session type name for tests that construct actor ids.
export type { SessionId };
