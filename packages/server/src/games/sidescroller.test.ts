import { describe, it, expect } from 'vitest';
import { asSessionId } from '@threshold/core';
import type { SessionId } from '@threshold/core';
import {
  sidescroller,
  GROUND_Y,
  JUMP_VELOCITY,
  type SidescrollerState,
  type PlayerBody,
  type Held,
} from './sidescroller';

const a = asSessionId('a');
const b = asSessionId('b');
const DT = 1 / 30; // one tick at the declared 30 Hz.

const input = (held: Partial<Held>) => ({ verb: 'input', payload: held });

// Fetch a player body, asserting it exists (satisfies noUncheckedIndexedAccess AND is a real
// test check — a missing body would throw here rather than silently read `undefined`).
function body(state: SidescrollerState, sid: SessionId): PlayerBody {
  const b = state.players[sid];
  if (!b) throw new Error(`no body for ${sid}`);
  return b;
}

// Seat `sids`, apply their held input, and advance one tick. Returns the resulting state.
function step(
  state: SidescrollerState,
  sids: SessionId[],
  heldBy: Partial<Record<string, Partial<Held>>> = {},
  dt = DT,
): SidescrollerState {
  let s = state;
  for (const sid of sids) {
    s = sidescroller.reduce(s, input(heldBy[sid] ?? {}), { actor: sid, participants: sids });
  }
  return sidescroller.tick(s, dt, { participants: sids });
}

describe('sidescroller physics', () => {
  it('seats a joining participant at spawn on the ground', () => {
    const s = sidescroller.tick(sidescroller.createInitialState(), DT, { participants: [a] });
    expect(s.players[a]).toBeDefined();
    expect(body(s, a).onGround).toBe(true);
    expect(body(s, a).y).toBe(GROUND_Y);
  });

  it('gravity: an airborne player falls (y decreases over ticks)', () => {
    // Lift the player off the ground first via a jump, then let gravity act.
    let s = step(sidescroller.createInitialState(), [a], { [a]: { jump: true } });
    const yAfterJump = body(s, a).y;
    expect(yAfterJump).toBeGreaterThan(GROUND_Y); // launched upward

    // Release jump; step several ticks and confirm gravity pulls y back down from the apex.
    let prevY = body(s, a).y;
    let sawDescent = false;
    for (let i = 0; i < 30; i++) {
      s = step(s, [a], { [a]: { jump: false } });
      if (body(s, a).y < prevY) sawDescent = true;
      prevY = body(s, a).y;
    }
    expect(sawDescent).toBe(true);
  });

  it('ground stops the fall: y clamps to GROUND_Y and onGround becomes true', () => {
    // Start a body already below ground with downward velocity — the clamp must catch it.
    const s0 = sidescroller.createInitialState();
    const withFaller: SidescrollerState = {
      ...s0,
      players: {
        [a]: { x: 0, y: 3, vx: 0, vy: -50, onGround: false, held: { left: false, right: false, jump: false }, jumpLatched: false, coins: 0 },
      },
    };
    let s = sidescroller.tick(withFaller, DT, { participants: [a] });
    // Keep ticking until it settles.
    for (let i = 0; i < 30; i++) s = sidescroller.tick(s, DT, { participants: [a] });
    expect(body(s, a).y).toBe(GROUND_Y);
    expect(body(s, a).onGround).toBe(true);
    expect(body(s, a).vy).toBe(0);
  });

  it('moving right increases x; the opposite direction is symmetric', () => {
    const start = sidescroller.tick(sidescroller.createInitialState(), DT, { participants: [a] });
    const x0 = body(start, a).x;
    const right = step(start, [a], { [a]: { right: true } });
    expect(body(right, a).x).toBeGreaterThan(x0);

    const left = step(start, [a], { [a]: { left: true } });
    expect(body(left, a).x).toBeLessThan(x0);
  });

  it('jump adds upward velocity ONLY when grounded', () => {
    const start = sidescroller.tick(sidescroller.createInitialState(), DT, { participants: [a] });
    expect(body(start, a).onGround).toBe(true);
    const jumped = step(start, [a], { [a]: { jump: true } });
    expect(body(jumped, a).vy).toBeGreaterThan(0);
    expect(body(jumped, a).y).toBeGreaterThan(GROUND_Y);
  });

  it('NEGATIVE: a FRESH jump press mid-air does nothing (no double-jump)', () => {
    // Launch off the ground.
    let s = step(sidescroller.createInitialState(), [a], { [a]: { jump: true } });
    expect(body(s, a).vy).toBeGreaterThan(0);

    // RELEASE jump while airborne (clears the latch) so the next press is a genuine fresh press —
    // this isolates the onGround rule from the anti-autobounce latch.
    s = step(s, [a], { [a]: { jump: false } });
    expect(body(s, a).onGround).toBe(false);
    const vyBeforeRepress = body(s, a).vy;

    // Fresh press while still airborne: must NOT re-launch. vy keeps falling under gravity only,
    // never re-kicked back up toward JUMP_VELOCITY.
    s = step(s, [a], { [a]: { jump: true } });
    expect(body(s, a).onGround).toBe(false);
    expect(body(s, a).vy).toBeLessThan(vyBeforeRepress); // strictly decreasing (pure gravity)
    expect(body(s, a).vy).toBeLessThan(JUMP_VELOCITY);
  });

  it('coin pickup: overlapping the coin increments that player’s count and marks it taken', () => {
    const s0 = sidescroller.createInitialState();
    const coinX = s0.coin.x;
    // Place the player exactly on the coin, grounded, no input.
    const onCoin: SidescrollerState = {
      ...s0,
      players: {
        [a]: { x: coinX, y: GROUND_Y, vx: 0, vy: 0, onGround: true, held: { left: false, right: false, jump: false }, jumpLatched: false, coins: 0 },
      },
    };
    const s = sidescroller.tick(onCoin, DT, { participants: [a] });
    expect(body(s, a).coins).toBe(1);
    expect(s.coin.taken).toBe(true);
  });

  it('NEGATIVE: a player far from the coin does NOT pick it up', () => {
    const s0 = sidescroller.createInitialState();
    const away: SidescrollerState = {
      ...s0,
      players: {
        [a]: { x: s0.coin.x - 6, y: GROUND_Y, vx: 0, vy: 0, onGround: true, held: { left: false, right: false, jump: false }, jumpLatched: false, coins: 0 },
      },
    };
    const s = sidescroller.tick(away, DT, { participants: [a] });
    expect(body(s, a).coins).toBe(0);
    expect(s.coin.taken).toBe(false);
  });

  it('NEGATIVE: an already-taken coin cannot be picked up again', () => {
    const s0 = sidescroller.createInitialState();
    const coinX = s0.coin.x;
    const takenState: SidescrollerState = {
      ...s0,
      coin: { ...s0.coin, taken: true },
      players: {
        [a]: { x: coinX, y: GROUND_Y, vx: 0, vy: 0, onGround: true, held: { left: false, right: false, jump: false }, jumpLatched: false, coins: 0 },
      },
    };
    const s = sidescroller.tick(takenState, DT, { participants: [a] });
    expect(body(s, a).coins).toBe(0); // no increment on an already-taken coin
  });

  it('a lone coin is awarded to exactly one of two overlapping players', () => {
    const s0 = sidescroller.createInitialState();
    const coinX = s0.coin.x;
    const both: SidescrollerState = {
      ...s0,
      players: {
        [a]: { x: coinX, y: GROUND_Y, vx: 0, vy: 0, onGround: true, held: { left: false, right: false, jump: false }, jumpLatched: false, coins: 0 },
        [b]: { x: coinX, y: GROUND_Y, vx: 0, vy: 0, onGround: true, held: { left: false, right: false, jump: false }, jumpLatched: false, coins: 0 },
      },
    };
    const s = sidescroller.tick(both, DT, { participants: [a, b] });
    expect(s.coin.taken).toBe(true);
    expect(body(s, a).coins + body(s, b).coins).toBe(1); // never double-awarded
  });

  it('does not mutate its input state (purity of reduce and tick)', () => {
    const s0 = sidescroller.tick(sidescroller.createInitialState(), DT, { participants: [a] });
    const snapshot = structuredClone(s0);

    const reduced = sidescroller.reduce(s0, input({ right: true }), { actor: a, participants: [a] });
    expect(s0).toEqual(snapshot); // reduce didn't touch s0
    expect(reduced).not.toBe(s0);

    sidescroller.tick(s0, DT, { participants: [a] });
    expect(s0).toEqual(snapshot); // tick didn't touch s0 either
  });
});
