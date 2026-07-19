import type { SessionId } from '@threshold/core';
import { OrthoWorld, type Entity } from '../engine/OrthoWorld';
import { useHeldKeys, type Held } from '../engine/useHeldKeys';

// The client narrows the opaque RoomState by placeId (design §9c). This mirrors the server's
// sidescroller `view()` projection — a Game-private shape used with full types on both ends.
interface PlayerView {
  x: number;
  y: number;
  vx: number;
  vy: number;
  onGround: boolean;
  coins: number;
}

export interface SidescrollerView {
  players: Record<string, PlayerView>;
  coin: { x: number; y: number; taken: boolean };
  world: { minX: number; maxX: number; groundY: number };
}

// 2D via the engine facade (design §8, §17): this game maps its authoritative snapshot to plain
// `entities` + `bounds` and renders through <OrthoWorld>. It imports NO Three/@react-three — all
// rendering boilerplate lives in the facade. Input is the shared `useHeldKeys` hook.
export function Sidescroller({
  view,
  me,
  onInput,
}: {
  view: SidescrollerView;
  me: SessionId;
  onInput: (held: Held) => void;
}) {
  useHeldKeys(onInput);

  const { minX, maxX, groundY } = view.world;
  const myCoins = view.players[me]?.coins ?? 0;

  // Map snapshot → flat boxes. Ground plane, the (untaken) coin, then every player ("me" tinted).
  const entities: Entity[] = [
    { key: 'ground', x: 0, y: groundY - 0.5, w: maxX - minX + 4, h: 1, color: '#3a4a5a' },
    ...(!view.coin.taken
      ? [{ key: 'coin', x: view.coin.x, y: view.coin.y, w: 0.7, h: 0.7, color: '#ffcf3f' } as Entity]
      : []),
    ...Object.entries(view.players).map(
      ([sid, p]): Entity => ({
        key: sid,
        x: p.x,
        y: p.y,
        w: 1,
        h: 1,
        color: sid === me ? '#4fd1c5' : '#e07a5f',
      }),
    ),
  ];

  const hud = (
    <p className="muted">
      Arrows / WASD to move · Space / ↑ to jump · your coins: {myCoins}
      {view.coin.taken && ' · coin gone!'}
    </p>
  );

  return (
    <OrthoWorld
      bounds={{ minX, maxX, minY: groundY - 1, maxY: groundY + 6 }}
      entities={entities}
      hud={hud}
    />
  );
}
