import { asPlaceId } from '@threshold/core';
import type { PlaceDef } from '../place';
import { clamp, heldDir, applyGravity, step, groundClamp, overlaps } from '../physics2d';
import type { Held } from './sidescroller';

// "Coin Rain" — a THIRD Game, built deliberately to test COMPOSITION (POC-CHARTER row 12): every
// bit of motion comes from the shared `physics2d` module + the server's tick loop; only spawning,
// catching, and scoring are bespoke to this game. Reuses: physics2d, the tick loop, the PlaceDef
// contract, and the `Held` input shape (from the sidescroller).

export const WORLD_HALF_W = 10;
export const GROUND_Y = 0;
export const SPAWN_Y = 12;
export const PLAYER_HALF = 0.6;
export const COIN_HALF = 0.4;
export const MOVE_SPEED = 10;
export const FALL_GRAVITY = 18;
export const SPAWN_EVERY = 20; // ticks between spawns
const SPAWN_XS = [-8, -4, 0, 4, 8]; // deterministic spawn lanes (testable; no RNG on the server)

interface Player {
  x: number;
  held: Held;
  score: number;
}
interface Faller {
  id: number;
  x: number;
  y: number;
  vy: number;
}

export interface CoinRainState {
  players: Record<string, Player>;
  fallers: Faller[];
  tick: number;
  seq: number;
}

const spawnPlayer = (): Player => ({ x: 0, held: { left: false, right: false, jump: false }, score: 0 });

type RealtimePlaceDef<S> = PlaceDef<S> & Required<Pick<PlaceDef<S>, 'tick' | 'tickRateHz'>>;

export const coinrain: RealtimePlaceDef<CoinRainState> = {
  manifest: {
    id: asPlaceId('coinrain'),
    type: 'game',
    name: 'Coin Rain',
    description: 'Coins fall — run left/right to catch them. (Built by composing shared parts.)',
    tags: ['action', 'real-time', 'per-player-view', 'catch'],
    minPlayers: 1,
    maxPlayers: 6,
    capabilities: ['enter', 'exit', 'resolve', 'acquire', 'eliminated:no-op', 'vitality:no-op'],
  },
  tickRateHz: 30,
  createInitialState: () => ({ players: {}, fallers: [], tick: 0, seq: 0 }),

  reduce(state, action, ctx) {
    if (action.verb !== 'input') return state;
    const p = action.payload as Partial<Held> | undefined;
    const prev = state.players[ctx.actor] ?? spawnPlayer();
    const held: Held = { left: p?.left ?? false, right: p?.right ?? false, jump: p?.jump ?? false };
    return { ...state, players: { ...state.players, [ctx.actor]: { ...prev, held } } };
  },

  // Bespoke rules; ALL motion delegates to physics2d.
  tick(state, dt, ctx) {
    // Seat every participant, then move each horizontally from held input (physics2d).
    const players: Record<string, Player> = {};
    for (const sid of ctx.participants) players[sid] = state.players[sid] ?? spawnPlayer();
    for (const [sid, p] of Object.entries(state.players)) if (!(sid in players)) players[sid] = p;
    for (const [sid, p] of Object.entries(players)) {
      const vx = heldDir(p.held.left, p.held.right) * MOVE_SPEED;
      players[sid] = { ...p, x: clamp(step(p.x, vx, dt), -WORLD_HALF_W, WORLD_HALF_W) };
    }

    // Advance fallers (gravity + integrate); catch on overlap; drop missed ones at the ground.
    const fallers: Faller[] = [];
    for (const f of state.fallers) {
      const g = groundClamp(step(f.y, applyGravity(f.vy, dt, FALL_GRAVITY), dt), applyGravity(f.vy, dt, FALL_GRAVITY), GROUND_Y);
      let caught = false;
      for (const [sid, p] of Object.entries(players)) {
        if (
          overlaps(
            { x: p.x, y: GROUND_Y, halfW: PLAYER_HALF, halfH: PLAYER_HALF },
            { x: f.x, y: g.y, halfW: COIN_HALF, halfH: COIN_HALF },
          )
        ) {
          players[sid] = { ...p, score: p.score + 1 };
          caught = true;
          break;
        }
      }
      if (caught || g.onGround) continue; // caught → scored; hit ground → missed. Either way, gone.
      fallers.push({ id: f.id, x: f.x, y: g.y, vy: g.vy });
    }

    // Spawn a new faller on a fixed cadence (deterministic lane, so tests are deterministic).
    const nextTick = state.tick + 1;
    let seq = state.seq;
    if (nextTick % SPAWN_EVERY === 0) {
      fallers.push({ id: seq, x: SPAWN_XS[seq % SPAWN_XS.length]!, y: SPAWN_Y, vy: 0 });
      seq += 1;
    }

    return { players, fallers, tick: nextTick, seq };
  },

  view: (state) => ({
    players: Object.fromEntries(Object.entries(state.players).map(([sid, p]) => [sid, { x: p.x, score: p.score }])),
    fallers: state.fallers.map((f) => ({ id: f.id, x: f.x, y: f.y })),
    world: { halfW: WORLD_HALF_W, groundY: GROUND_Y, spawnY: SPAWN_Y },
  }),
};
