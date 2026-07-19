import { describe, it, expect } from 'vitest';
import { asSessionId } from '@threshold/core';
import type { SessionId } from '@threshold/core';
import { coinrain, GROUND_Y, SPAWN_EVERY, type CoinRainState } from './coinrain';

// Coin Rain reuses the shared physics2d module for ALL motion (POC-CHARTER row 12: composition).
// These assert the composed behavior — the same helpers the sidescroller relies on.

const a = asSessionId('a');
const DT = 1 / 30;
const input = (held: Record<string, boolean>) => ({ verb: 'input', payload: held });

function seat(sids: SessionId[], held: Record<string, boolean> = {}): CoinRainState {
  let s = coinrain.createInitialState();
  for (const sid of sids) s = coinrain.reduce(s, input(held), { actor: sid, participants: sids });
  return coinrain.tick(s, DT, { participants: sids });
}

describe('coinrain (composed from physics2d)', () => {
  it('moving right increases the player x (reused physics2d.heldDir/step/clamp)', () => {
    const start = seat([a]);
    const x0 = start.players[a]!.x;
    const moved = coinrain.reduce(start, input({ right: true }), { actor: a, participants: [a] });
    const stepped = coinrain.tick(moved, DT, { participants: [a] });
    expect(stepped.players[a]!.x).toBeGreaterThan(x0);
  });

  it('a faller falls over ticks (reused physics2d.applyGravity/step)', () => {
    let s: CoinRainState = { ...seat([a]), fallers: [{ id: 1, x: 5, y: 10, vy: 0 }] };
    const y0 = s.fallers[0]!.y;
    for (let i = 0; i < 5; i++) s = coinrain.tick(s, DT, { participants: [a] });
    expect(s.fallers[0]!.y).toBeLessThan(y0);
  });

  it('catching a faller scores +1 and removes it (reused physics2d.overlaps)', () => {
    // Player at x=5; a faller just above them, near the ground → caught next tick.
    const base = seat([a]);
    const withPlayerAt5: CoinRainState = { ...base, players: { [a]: { x: 5, held: { left: false, right: false, jump: false }, score: 0 } }, fallers: [{ id: 7, x: 5, y: 0.5, vy: 0 }] };
    const next = coinrain.tick(withPlayerAt5, DT, { participants: [a] });
    expect(next.players[a]!.score).toBe(1);
    expect(next.fallers.find((f) => f.id === 7)).toBeUndefined();
  });

  it('NEGATIVE: a faller far from every player is NOT caught (falls off at the ground)', () => {
    const base = seat([a]);
    // Faller near the ground with downward velocity → it reaches the ground THIS tick, far from the
    // player at x=-9, so it's missed (removed), not caught.
    const away: CoinRainState = { ...base, players: { [a]: { x: -9, held: { left: false, right: false, jump: false }, score: 0 } }, fallers: [{ id: 8, x: 9, y: 0.1, vy: -8 }] };
    const next = coinrain.tick(away, DT, { participants: [a] });
    expect(next.players[a]!.score).toBe(0);
    expect(next.fallers.find((f) => f.id === 8)).toBeUndefined(); // reached ground → missed, removed
  });

  it('spawns a faller on the fixed cadence', () => {
    let s = coinrain.createInitialState();
    for (let i = 0; i < SPAWN_EVERY; i++) s = coinrain.tick(s, DT, { participants: [a] });
    expect(s.fallers.length).toBeGreaterThanOrEqual(1);
    expect(s.fallers[0]!.y).toBeGreaterThan(GROUND_Y); // freshly spawned up top
  });
});
