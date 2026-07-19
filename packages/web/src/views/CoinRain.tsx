import type { SessionId } from '@threshold/core';
import { OrthoWorld, type Entity } from '../engine/OrthoWorld';
import { useHeldKeys, type Held } from '../engine/useHeldKeys';

// Coin Rain — the THIRD Game, rendered ENTIRELY through the engine facade (POC-CHARTER rows 12+13).
// It touches NO Three/@react-three: it maps the server's authoritative snapshot to `entities` +
// `bounds` for <OrthoWorld> and reuses the shared `useHeldKeys` hook. Mirrors the server view():
//   { players: {sid:{x,score}}, fallers:[{id,x,y}], world:{halfW,groundY,spawnY} }
export interface CoinRainView {
  players: Record<string, { x: number; score: number }>;
  fallers: { id: number; x: number; y: number }[];
  world: { halfW: number; groundY: number; spawnY: number };
}

export function CoinRain({
  view,
  me,
  onInput,
}: {
  view: CoinRainView;
  me: SessionId;
  onInput: (held: Held) => void;
}) {
  useHeldKeys(onInput);

  const { halfW, groundY, spawnY } = view.world;
  const myScore = view.players[me]?.score ?? 0;

  // Map snapshot → flat boxes: ground strip, each player as a box on the ground ("me" tinted), and
  // each falling coin as a small gold box.
  const entities: Entity[] = [
    { key: 'ground', x: 0, y: groundY - 0.5, w: halfW * 2 + 4, h: 1, color: '#3a4a5a' },
    ...Object.entries(view.players).map(
      ([sid, p]): Entity => ({
        key: `p:${sid}`,
        x: p.x,
        y: groundY,
        w: 1.2,
        h: 1.2,
        color: sid === me ? '#4fd1c5' : '#e07a5f',
      }),
    ),
    ...view.fallers.map(
      (f): Entity => ({ key: `f:${f.id}`, x: f.x, y: f.y, w: 0.8, h: 0.8, color: '#ffcf3f' }),
    ),
  ];

  const hud = <p className="muted">Arrows / WASD to move · catch the coins · your score: {myScore}</p>;

  return (
    <OrthoWorld
      bounds={{ minX: -halfW, maxX: halfW, minY: groundY - 1, maxY: spawnY + 1 }}
      entities={entities}
      hud={hud}
    />
  );
}
