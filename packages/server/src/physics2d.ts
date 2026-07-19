// Reusable 2D physics + math helpers — the first shared MECHANIC module (design §17, bottom-up
// library growth). Extracted from the sidescroller and reused by any real-time 2D Game. Pure.

export const clamp = (v: number, lo: number, hi: number): number => (v < lo ? lo : v > hi ? hi : v);

// A -1 / 0 / +1 direction from held left/right buttons.
export const heldDir = (left: boolean, right: boolean): number => (right ? 1 : 0) - (left ? 1 : 0);

// One gravity step on a vertical velocity.
export const applyGravity = (vy: number, dt: number, gravity: number): number => vy - gravity * dt;

// Advance a scalar position by a velocity over dt.
export const step = (p: number, v: number, dt: number): number => p + v * dt;

// Clamp a falling body to a ground plane; reports the settled y, vy, and whether it's grounded.
export function groundClamp(y: number, vy: number, groundY: number): { y: number; vy: number; onGround: boolean } {
  if (y <= groundY) return { y: groundY, vy: 0, onGround: true };
  return { y, vy, onGround: false };
}

// Axis-aligned bounding-box overlap (centres + half-extents).
export interface Box {
  x: number;
  y: number;
  halfW: number;
  halfH: number;
}
export const overlaps = (a: Box, b: Box): boolean =>
  Math.abs(a.x - b.x) <= a.halfW + b.halfW && Math.abs(a.y - b.y) <= a.halfH + b.halfH;
